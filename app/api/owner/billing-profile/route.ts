import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { DEFAULT_OWNER_BILLING_LEGAL, OWNER_BILLING_LEGAL_KEY, type OwnerBillingLegalSettings } from "@/lib/owner/billing-legal-settings";

const profileSchema = z.object({
  legalName: z.string().max(200).optional(),
  accountHolder: z.string().max(200).optional(),
  address: z.string().max(300).optional(),
  postalCode: z.string().max(20).optional(),
  city: z.string().max(120).optional(),
  country: z.string().length(2).default("FR"),
  iban: z.string().max(80).optional(),
  bic: z.string().max(40).optional(),
  bankName: z.string().max(160).optional(),
  invoiceEmail: z.string().email().max(254).optional().or(z.literal("")),
  paymentInstructions: z.string().max(2000).optional(),
  currency: z.string().length(3).default("EUR"),
});

const legalSchema = z.object({
  legalName: z.string().min(1).max(200),
  legalForm: z.enum(["ENTREPRENEUR_INDIVIDUEL", "EURL", "SASU", "SARL", "SAS", "AUTRE"]),
  professionalStatus: z.enum(["MICRO_ENTREPRENEUR", "ENTREPRENEUR_INDIVIDUEL", "COMPANY"]).default("MICRO_ENTREPRENEUR"),
  commercialName: z.string().max(200),
  siren: z.string().regex(/^\d{9}$/),
  siret: z.string().regex(/^\d{14}$/),
  apeCode: z.string().max(10),
  vatRegime: z.enum(["FRANCHISE_BASE", "VAT_REGISTERED"]),
  vatRate: z.union([z.literal(0), z.literal(2.1), z.literal(5.5), z.literal(10), z.literal(20)]).default(20),
  vatMention: z.string().max(240),
  vatNumber: z.string().max(32).optional().default(""),
  vatServiceThreshold: z.number().positive().max(1000000),
  vatServiceMajorThreshold: z.number().positive().max(1000000),
  companyTransitionReviewRevenue: z.number().positive().max(10000000).nullable(),
  companyTransitionReviewProfit: z.number().positive().max(10000000).nullable(),
  annualRevenueOutsidePlatform: z.number().min(0).max(10000000),
  annualNetProfitEstimate: z.number().min(-10000000).max(10000000),
}).superRefine((legal, context) => {
  if (legal.vatRegime === "VAT_REGISTERED" && legal.vatRate === 0) {
    context.addIssue({ code: "custom", path: ["vatRate"], message: "Le régime TVA enregistré exige un taux positif configuré." });
  }
});

const BANK_ACCOUNTS_KEY = "owner.billing.bank-accounts";
const bankAccountSchema = z.object({
  key: z.enum(["FR", "BE"]), label: z.string().min(1).max(80), country: z.enum(["FR", "BE"]),
  accountHolder: z.string().max(200), bankName: z.string().max(160), iban: z.string().max(80), bic: z.string().max(40),
  currency: z.string().length(3), paymentInstructions: z.string().max(2000),
});
const defaultBankAccounts = [
  { key: "FR", label: "Compte français", country: "FR", accountHolder: "", bankName: "", iban: "", bic: "", currency: "EUR", paymentInstructions: "" },
  { key: "BE", label: "Compte belge", country: "BE", accountHolder: "", bankName: "", iban: "", bic: "", currency: "EUR", paymentInstructions: "" },
];

async function owner() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") return null;
  return session;
}

async function getBillingSnapshot() {
  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);
  const [profile, setting, invoices, bankSetting] = await Promise.all([
    prisma.ownerBillingProfile.findFirst(),
    prisma.systemSetting.findUnique({ where: { key: OWNER_BILLING_LEGAL_KEY } }),
    prisma.recruitmentInvoice.findMany({
      where: { issuedAt: { gte: yearStart }, status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } },
      select: { amountHt: true },
    }),
    prisma.systemSetting.findUnique({ where: { key: BANK_ACCOUNTS_KEY } }),
  ]);
  const legal = { ...DEFAULT_OWNER_BILLING_LEGAL, ...(setting?.value as Partial<OwnerBillingLegalSettings> | undefined) };
  const platformTurnoverHt = invoices.reduce((sum, invoice) => sum + invoice.amountHt, 0);
  const annualTurnoverHt = platformTurnoverHt + legal.annualRevenueOutsidePlatform;
  const vatAlert = legal.vatRegime === "FRANCHISE_BASE"
    ? annualTurnoverHt >= legal.vatServiceMajorThreshold
      ? "MAJOR_THRESHOLD_REACHED"
      : annualTurnoverHt >= legal.vatServiceThreshold
        ? "BASE_THRESHOLD_REACHED"
        : annualTurnoverHt >= legal.vatServiceThreshold * 0.8
          ? "APPROACHING_THRESHOLD"
          : "OK"
    : "VAT_REGISTERED";
  const companyReviewAlerts = [
    legal.companyTransitionReviewRevenue !== null && annualTurnoverHt >= legal.companyTransitionReviewRevenue ? "REVENUE_THRESHOLD_REACHED" : null,
    legal.companyTransitionReviewProfit !== null && legal.annualNetProfitEstimate >= legal.companyTransitionReviewProfit ? "PROFIT_THRESHOLD_REACHED" : null,
  ].filter(Boolean);
  const savedBankAccounts = Array.isArray(bankSetting?.value) ? bankSetting.value : defaultBankAccounts.map(account => account.key === "FR" && profile ? { ...account, accountHolder: profile.accountHolder ?? "", bankName: profile.bankName ?? "", iban: profile.iban ?? "", bic: profile.bic ?? "", currency: profile.currency ?? "EUR", paymentInstructions: profile.paymentInstructions ?? "" } : account);
  return {
    profile,
    bankAccounts: savedBankAccounts,
    legal,
    monitoring: { year, platformTurnoverHt, annualTurnoverHt, vatAlert, companyReviewAlerts },
  };
}

export async function GET() {
  if (!(await owner())) return NextResponse.json({ error: "Accès réservé à l'OWNER." }, { status: 403 });
  return NextResponse.json(await getBillingSnapshot());
}

export async function PUT(request: Request) {
  const session = await owner();
  if (!session?.user?.id) return NextResponse.json({ error: "Accès réservé à l'OWNER." }, { status: 403 });
  const actorUserId = session.user.id;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "JSON invalide." }, { status: 400 }); }
  const input = z.object({
    profile: profileSchema,
    legal: legalSchema,
    bankAccounts: z.array(bankAccountSchema).length(2).refine(
      accounts => accounts.some(account => account.key === "FR" && account.country === "FR") && accounts.some(account => account.key === "BE" && account.country === "BE"),
    ).optional(),
  }).safeParse(body);
  if (!input.success) return NextResponse.json({ error: "Données de facturation ou informations légales invalides." }, { status: 400 });

  const existing = await prisma.ownerBillingProfile.findFirst();
  await prisma.$transaction([
    existing
      ? prisma.ownerBillingProfile.update({ where: { id: existing.id }, data: input.data.profile })
      : prisma.ownerBillingProfile.create({ data: input.data.profile }),
    ...(input.data.bankAccounts ? [prisma.systemSetting.upsert({
      where: { key: BANK_ACCOUNTS_KEY },
      create: { key: BANK_ACCOUNTS_KEY, value: input.data.bankAccounts },
      update: { value: input.data.bankAccounts },
    })] : []),
    prisma.systemSetting.upsert({
      where: { key: OWNER_BILLING_LEGAL_KEY },
      create: { key: OWNER_BILLING_LEGAL_KEY, value: input.data.legal },
      update: { value: input.data.legal },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId,
        actorRole: "OWNER",
        action: "UPDATE_OWNER_BILLING_PROFILE",
        targetType: "OWNER_BILLING_PROFILE",
        targetId: existing?.id ?? "OWNER",
        details: { legalForm: input.data.legal.legalForm, vatRegime: input.data.legal.vatRegime, bankDetailsUpdated: !!input.data.bankAccounts },
      },
    }),
  ]);
  return NextResponse.json(await getBillingSnapshot());
}

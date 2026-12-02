import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnerBillingLegalSettings } from "@/lib/owner/billing-legal-settings";
import { calculateBillingTotals, calculatePercentageAmount, type BillingLineInput } from "@/lib/owner/billing-calculation";
import { archiveBillingDocumentPdf } from "@/lib/owner/archive-billing-document";
import { z } from "zod";

async function requireBillingAccess() {
  const activeSession = getActiveSessionContext();
  const session = activeSession || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : undefined;
  const role = typeof session?.user?.role === "string" ? session.user.role : undefined;
  if (!userId || role !== "OWNER") return null;
  if (!(await hasPermission(userId, role, "FACTURATION"))) return null;
  return { id: userId, role: role || "", email: typeof session?.user?.email === "string" ? session.user.email : "" };
}

function invoiceForActor<T extends { bankAccountSnapshot: unknown }>(invoice: T, role: string) {
  if (role === "OWNER") return invoice;
  const { bankAccountSnapshot: _privateBankAccountSnapshot, ...safeInvoice } = invoice;
  return safeInvoice;
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function invoiceNumber(prefix = "FAC") {
  const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `RP-${prefix}-${stamp}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

const lineItemsSchema = z.array(z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(10000),
  unitAmount: z.union([z.string(), z.number()]),
  discountPercent: z.number().int().min(0).max(100).default(0),
})).min(1).max(50);

async function documentSnapshots(companyId: string, bankAccountKey: "FR" | "BE") {
  const [company, profile, legalSettings, bankSetting] = await Promise.all([
    prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, siren: true, siret: true, legalForm: true, address: true, country: true, contactEmail: true },
    }),
    prisma.ownerBillingProfile.findFirst(),
    getOwnerBillingLegalSettings(),
    prisma.systemSetting.findUnique({ where: { key: "owner.billing.bank-accounts" } }),
  ]);
  if (!company) throw new Error("Entreprise introuvable.");
  if (legalSettings.vatRegime === "VAT_REGISTERED" && (!legalSettings.vatRateConfigured || legalSettings.vatRate <= 0)) {
    throw new Error("Le taux de TVA doit être explicitement configuré par l’OWNER.");
  }
  const accounts = Array.isArray(bankSetting?.value) ? bankSetting.value as Array<Record<string, unknown>> : [];
  const account = accounts.find((item) => item.key === bankAccountKey);
  if (!account || typeof account.iban !== "string" || !account.iban.trim()) {
    throw new Error(bankAccountKey === "FR"
      ? "Le compte bancaire français n’est pas encore configuré dans l’espace OWNER."
      : "Le compte bancaire belge n’est pas encore configuré dans l’espace OWNER.");
  }
  const bankAccountSnapshot = {
    key: bankAccountKey,
    label: String(account.label || (bankAccountKey === "FR" ? "Compte français" : "Compte belge")),
    country: String(account.country || bankAccountKey),
    accountHolder: String(account.accountHolder || ""),
    bankName: String(account.bankName || ""),
    iban: String(account.iban),
    bic: String(account.bic || ""),
    currency: String(account.currency || "EUR"),
    paymentInstructions: String(account.paymentInstructions || ""),
  };
  const issuerSnapshot = {
    legalName: legalSettings.legalName,
    legalForm: legalSettings.legalForm,
    professionalStatus: legalSettings.professionalStatus,
    commercialName: legalSettings.commercialName,
    siren: legalSettings.siren,
    siret: legalSettings.siret,
    apeCode: legalSettings.apeCode,
    vatRegime: legalSettings.vatRegime,
    vatNumber: legalSettings.vatNumber,
    vatRate: legalSettings.vatRegime === "FRANCHISE_BASE" ? 0 : legalSettings.vatRate,
    vatMention: legalSettings.vatRegime === "FRANCHISE_BASE" ? legalSettings.vatMention : "",
    address: profile?.address ?? "",
    postalCode: profile?.postalCode ?? "",
    city: profile?.city ?? "",
    country: profile?.country ?? "FR",
    invoiceEmail: profile?.invoiceEmail ?? "",
  };
  return { company, issuerSnapshot, clientSnapshot: company, bankAccountSnapshot, issuerVatRate: issuerSnapshot.vatRate };
}

export async function GET() {
  const actor = await requireBillingAccess();
  if (!actor) return NextResponse.json({ error: "Permission FACTURATION non accordée par l’Owner." }, { status: 403 });

  const [invoices, companies, jobs, presentations] = await Promise.all([
    prisma.recruitmentInvoice.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        company: { select: { id: true, name: true, country: true } },
        job: { select: { id: true, title: true } },
        presentation: { select: { id: true, presentedAt: true, candidate: { select: { id: true, headline: true, user: { select: { name: true, email: true } } } } } },
        payments: { orderBy: { paidAt: "desc" }, select: { id: true, amount: true, status: true, paidAt: true, receivedAt: true, confirmedAt: true, reconciledAt: true, method: true, reference: true } },
        archivedDocuments: { orderBy: { documentRevision: "desc" }, select: { id: true, name: true, documentRevision: true, createdAt: true } },
      },
    }),
    prisma.company.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { id: true, name: true, country: true, address: true, contactEmail: true, siren: true, siret: true } }),
    prisma.job.findMany({ where: { status: { in: ["OPEN", "PAUSED", "CLOSED"] } }, orderBy: { updatedAt: "desc" }, take: 200, select: { id: true, title: true, companyId: true, missionType: true, financialCondition: true } }),
    prisma.missionPresentation.findMany({
      where: { state: { not: "MISSION_TERMINEE" } },
      orderBy: { presentedAt: "desc" },
      take: 200,
      select: { id: true, missionId: true, companyId: true, candidateId: true, presentedAt: true, state: true, financialConditionStatus: true,
        mission: { select: { title: true } },
        company: { select: { name: true } },
        candidate: { select: { headline: true, user: { select: { name: true, email: true } } } },
      },
    }),
  ]);

  return NextResponse.json({ invoices: invoices.map(invoice => invoiceForActor(invoice, actor.role)), companies, jobs, presentations });
}

export async function POST(request: Request) {
  const actor = await requireBillingAccess();
  if (!actor) return NextResponse.json({ error: "Permission FACTURATION non accordée par l’Owner." }, { status: 403 });

  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "JSON invalide." }, { status: 400 }); }

  try {
    if (body.action === "CREATE_DOCUMENT") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La création des devis et factures est réservée à l’OWNER." }, { status: 403 });
      const input = z.object({
        documentType: z.enum(["QUOTE", "INVOICE"]),
        companyId: z.string().min(1),
        jobId: z.string().nullable().optional(),
        bankAccountKey: z.enum(["FR", "BE"]),
        description: z.string().trim().min(1).max(500),
        lineItems: lineItemsSchema,
        paymentDays: z.number().int().min(0).max(365).default(30),
        validityDays: z.number().int().min(1).max(365).default(30),
        depositPercent: z.number().int().min(0).max(100).default(0),
        paymentTerms: z.string().max(2000).optional().default(""),
      }).safeParse(body);
      if (!input.success) return NextResponse.json({ error: "Informations du document invalides." }, { status: 400 });

      const snapshots = await documentSnapshots(input.data.companyId, input.data.bankAccountKey);
      if (input.data.jobId) {
        const job = await prisma.job.findUnique({ where: { id: input.data.jobId }, select: { companyId: true } });
        if (!job || job.companyId !== input.data.companyId) return NextResponse.json({ error: "La mission ne correspond pas à cette entreprise." }, { status: 400 });
      }
      const totals = calculateBillingTotals(input.data.lineItems as BillingLineInput[], snapshots.issuerVatRate);
      const now = new Date();
      const dueAt = new Date(now);
      dueAt.setDate(dueAt.getDate() + input.data.paymentDays);
      const validUntilAt = input.data.documentType === "QUOTE" ? new Date(now) : null;
      if (validUntilAt) validUntilAt.setDate(validUntilAt.getDate() + input.data.validityDays);
      const vatMention = snapshots.issuerSnapshot.vatRegime === "FRANCHISE_BASE"
        ? snapshots.issuerSnapshot.vatMention
        : "";
      if (snapshots.issuerSnapshot.vatRegime === "FRANCHISE_BASE" && !vatMention.trim()) {
        return NextResponse.json({ error: "La mention de franchise en base doit être configurée avant de créer le document." }, { status: 400 });
      }
      const invoice = await prisma.$transaction(async (tx) => {
        const created = await tx.recruitmentInvoice.create({
          data: {
            documentType: input.data.documentType,
            invoiceNumber: invoiceNumber(input.data.documentType === "QUOTE" ? "DEV" : "FAC"),
            companyId: input.data.companyId,
            jobId: input.data.jobId || null,
            description: input.data.description,
            status: "DRAFT",
            amountHt: totals.amountHt,
            vatRate: snapshots.issuerVatRate,
            amountTva: totals.amountTva,
            amountTtc: totals.amountTtc,
            currency: "EUR",
            dueAt,
            validUntilAt,
            paymentDays: input.data.paymentDays,
            depositAmount: calculatePercentageAmount(totals.amountTtc, input.data.depositPercent),
            paymentTerms: input.data.paymentTerms || null,
            bankAccountKey: input.data.bankAccountKey,
            bankAccountSnapshot: snapshots.bankAccountSnapshot,
            issuerSnapshot: snapshots.issuerSnapshot,
            clientSnapshot: snapshots.clientSnapshot,
            lineItems: totals.lines,
            notes: vatMention || null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: actor.id,
            actorRole: actor.role,
            action: input.data.documentType === "QUOTE" ? "CREATE_RECRUITMENT_QUOTE" : "CREATE_RECRUITMENT_INVOICE",
            targetType: "RECRUITMENT_INVOICE",
            targetId: created.id,
            details: { documentType: input.data.documentType, companyId: input.data.companyId, amountHt: totals.amountHt, amountTtc: totals.amountTtc, bankAccountKey: input.data.bankAccountKey },
          },
        });
        return created;
      });
      return NextResponse.json({ invoice: invoiceForActor(invoice, actor.role) }, { status: 201 });
    }

    if (body.action === "RECORD_QUOTE_DECISION") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La validation des devis est réservée à l’OWNER." }, { status: 403 });
      const input = z.object({
        quoteId: z.string().min(1),
        decision: z.enum(["ACCEPTED", "REJECTED"]),
        acceptanceReference: z.string().trim().min(3).max(500),
      }).safeParse(body);
      if (!input.success) return NextResponse.json({ error: "La décision et sa référence de traçabilité sont obligatoires." }, { status: 400 });
      const transitioned = await prisma.$transaction(async (tx) => {
        const transition = await tx.recruitmentInvoice.updateMany({
          where: {
            id: input.data.quoteId,
            documentType: "QUOTE",
            status: "DRAFT",
            ...(input.data.decision === "ACCEPTED" ? { OR: [{ validUntilAt: null }, { validUntilAt: { gte: new Date() } }] } : {}),
          },
          data: {
            status: input.data.decision,
            acceptedAt: input.data.decision === "ACCEPTED" ? new Date() : null,
            acceptanceReference: input.data.acceptanceReference,
            revision: { increment: 1 },
          },
        });
        if (transition.count !== 1) return false;
        await tx.auditLog.create({
          data: { actorUserId: actor.id, actorRole: actor.role, action: `RECORD_QUOTE_${input.data.decision}`, targetType: "RECRUITMENT_INVOICE", targetId: input.data.quoteId, details: { acceptanceReference: input.data.acceptanceReference } },
        });
        return true;
      });
      if (!transitioned) return NextResponse.json({ error: "Seul un devis brouillon encore valide peut recevoir cette décision." }, { status: 409 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "CONVERT_ACCEPTED_QUOTE") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La conversion d’un devis accepté est réservée à l’OWNER." }, { status: 403 });
      const quoteId = typeof body.quoteId === "string" ? body.quoteId : "";
      if (!quoteId) return NextResponse.json({ error: "Devis obligatoire." }, { status: 400 });
      const invoice = await prisma.$transaction(async (tx) => {
        const quote = await tx.recruitmentInvoice.findFirst({
          where: { id: quoteId, documentType: "QUOTE", status: "ACCEPTED" },
        });
        if (!quote) throw new Error("QUOTE_NOT_ACCEPTED");
        const converted = await tx.recruitmentInvoice.updateMany({
          where: { id: quote.id, documentType: "QUOTE", status: "ACCEPTED" },
          data: { status: "CONVERTED", revision: { increment: 1 } },
        });
        if (converted.count !== 1) throw new Error("QUOTE_ALREADY_CONVERTED");
        const created = await tx.recruitmentInvoice.create({
          data: {
            documentType: "INVOICE",
            invoiceNumber: invoiceNumber("FAC"),
            companyId: quote.companyId,
            jobId: quote.jobId,
            billingRuleId: quote.billingRuleId,
            description: quote.description,
            status: "DRAFT",
            amountHt: quote.amountHt,
            vatRate: quote.vatRate,
            amountTva: quote.amountTva,
            amountTtc: quote.amountTtc,
            currency: quote.currency,
            dueAt: quote.dueAt,
            paymentDays: quote.paymentDays,
            depositAmount: quote.depositAmount,
            paymentTerms: quote.paymentTerms,
            bankAccountKey: quote.bankAccountKey,
            bankAccountSnapshot: quote.bankAccountSnapshot ?? undefined,
            issuerSnapshot: quote.issuerSnapshot ?? undefined,
            clientSnapshot: quote.clientSnapshot ?? undefined,
            lineItems: quote.lineItems ?? undefined,
            notes: quote.notes,
            sourceQuoteId: quote.id,
          },
        });
        await tx.auditLog.create({
          data: { actorUserId: actor.id, actorRole: actor.role, action: "CONVERT_ACCEPTED_QUOTE_TO_INVOICE", targetType: "RECRUITMENT_INVOICE", targetId: created.id, details: { quoteId: quote.id, quoteNumber: quote.invoiceNumber, invoiceNumber: created.invoiceNumber } },
        });
        return created;
      }).catch((error: unknown) => {
        if (error instanceof Error && error.message === "QUOTE_NOT_ACCEPTED") return null;
        if (error instanceof Error && error.message === "QUOTE_ALREADY_CONVERTED") return null;
        throw error;
      });
      if (!invoice) return NextResponse.json({ error: "Seul un devis accepté non encore converti peut être converti en facture." }, { status: 409 });
      return NextResponse.json({ invoice }, { status: 201 });
    }

    if (body.action === "UPDATE_DRAFT_DOCUMENT") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La modification des brouillons est réservée à l’OWNER." }, { status: 403 });
      const input = z.object({
        documentId: z.string().min(1),
        documentType: z.enum(["QUOTE", "INVOICE"]),
        companyId: z.string().min(1),
        jobId: z.string().nullable().optional(),
        bankAccountKey: z.enum(["FR", "BE"]),
        description: z.string().trim().min(1).max(500),
        lineItems: lineItemsSchema,
        paymentDays: z.number().int().min(0).max(365),
        validityDays: z.number().int().min(1).max(365),
        depositPercent: z.number().int().min(0).max(100),
        paymentTerms: z.string().max(2000).optional().default(""),
      }).safeParse(body);
      if (!input.success) return NextResponse.json({ error: "Informations du document invalides." }, { status: 400 });
      const snapshots = await documentSnapshots(input.data.companyId, input.data.bankAccountKey);
      if (input.data.jobId) {
        const job = await prisma.job.findUnique({ where: { id: input.data.jobId }, select: { companyId: true } });
        if (!job || job.companyId !== input.data.companyId) return NextResponse.json({ error: "La mission ne correspond pas à cette entreprise." }, { status: 400 });
      }
      const totals = calculateBillingTotals(input.data.lineItems as BillingLineInput[], snapshots.issuerVatRate);
      if (snapshots.issuerSnapshot.vatRegime === "FRANCHISE_BASE" && !snapshots.issuerSnapshot.vatMention.trim()) {
        return NextResponse.json({ error: "La mention de franchise en base doit être configurée avant d’enregistrer le document." }, { status: 400 });
      }
      const now = new Date();
      const dueAt = new Date(now);
      dueAt.setDate(dueAt.getDate() + input.data.paymentDays);
      const validUntilAt = input.data.documentType === "QUOTE" ? new Date(now) : null;
      if (validUntilAt) validUntilAt.setDate(validUntilAt.getDate() + input.data.validityDays);
      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.recruitmentInvoice.updateMany({
          where: { id: input.data.documentId, documentType: input.data.documentType, status: "DRAFT", issuedAt: null, sourceQuoteId: null },
          data: {
          companyId: input.data.companyId,
          jobId: input.data.jobId || null,
          description: input.data.description,
          amountHt: totals.amountHt,
          vatRate: snapshots.issuerVatRate,
          amountTva: totals.amountTva,
          amountTtc: totals.amountTtc,
          dueAt,
          paymentDays: input.data.paymentDays,
          depositAmount: calculatePercentageAmount(totals.amountTtc, input.data.depositPercent),
          paymentTerms: input.data.paymentTerms || null,
          validUntilAt,
          bankAccountKey: input.data.bankAccountKey,
          bankAccountSnapshot: snapshots.bankAccountSnapshot,
          issuerSnapshot: snapshots.issuerSnapshot,
          clientSnapshot: snapshots.clientSnapshot,
          lineItems: totals.lines,
          revision: { increment: 1 },
          },
        });
        if (result.count !== 1) return null;
        await tx.auditLog.create({
          data: { actorUserId: actor.id, actorRole: actor.role, action: "UPDATE_RECRUITMENT_BILLING_DRAFT", targetType: "RECRUITMENT_INVOICE", targetId: input.data.documentId, details: { documentType: input.data.documentType, companyId: input.data.companyId, amountHt: totals.amountHt } },
        });
        return tx.recruitmentInvoice.findUnique({ where: { id: input.data.documentId } });
      });
      if (!updated) return NextResponse.json({ error: "Seul un brouillon non émis et non issu d’un devis accepté peut être modifié." }, { status: 409 });
      const invoice = updated;
      return NextResponse.json({ invoice: invoice && invoiceForActor(invoice, actor.role) });
    }

    if (body.action === "CREATE_RULE") {
      // A billing rule changes the commercial reference price/terms: FACTURATION
      // alone is insufficient. Only the OWNER may create or change this rule.
      if (actor.role !== "OWNER") {
        return NextResponse.json({ error: "La création ou modification des règles tarifaires est strictement réservée à l’OWNER." }, { status: 403 });
      }
      const jobId = String(body.jobId || "");
      if (!jobId) return NextResponse.json({ error: "Mission obligatoire." }, { status: 400 });
      const billingType = String(body.billingType || "PERCENTAGE_SALARY");
      const fixedAmountHt = body.fixedAmountHt == null ? null : Number(body.fixedAmountHt);
      const percentage = body.percentage == null ? null : Number(body.percentage);
      if (fixedAmountHt !== null && (!Number.isFinite(fixedAmountHt) || fixedAmountHt < 0)) return NextResponse.json({ error: "Forfait HT invalide." }, { status: 400 });
      if (percentage !== null && (!Number.isFinite(percentage) || percentage < 0)) return NextResponse.json({ error: "Pourcentage invalide." }, { status: 400 });
      const legalSettings = await getOwnerBillingLegalSettings();
      if (legalSettings.vatRegime === "VAT_REGISTERED" && (!legalSettings.vatRateConfigured || legalSettings.vatRate <= 0)) return NextResponse.json({ error: "Configure le taux de TVA avant de créer une règle." }, { status: 400 });
      const configuredVatRate = legalSettings.vatRegime === "FRANCHISE_BASE" ? 0 : legalSettings.vatRate;
      if (!Number.isFinite(configuredVatRate) || configuredVatRate < 0 || configuredVatRate > 100) return NextResponse.json({ error: "TVA invalide." }, { status: 400 });
      const rule = await prisma.recruitmentBillingRule.create({
        data: { jobId, billingType, fixedAmountHt, percentage, vatRate: configuredVatRate, currency: String(body.currency || "EUR"), paymentTerms: body.paymentTerms || null },
      });
      await prisma.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "CREATE_BILLING_RULE", targetType: "RECRUITMENT_BILLING_RULE", targetId: rule.id, details: { jobId, billingType } } });
      return NextResponse.json({ rule }, { status: 201 });
    }

    if (body.action === "RECORD_PAYMENT") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La déclaration des paiements est réservée à l’OWNER." }, { status: 403 });
      const invoiceId = String(body.invoiceId || "");
      const amount = Number(body.amount);
      if (!invoiceId || !/^(?:0|[1-9]\d{0,8})(?:\.\d{1,2})?$/.test(String(body.amount)) || !Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Facture et montant positif à deux décimales maximum obligatoires." }, { status: 400 });
      const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 8 && body.idempotencyKey.length <= 120 ? body.idempotencyKey : null;
      if (!idempotencyKey) return NextResponse.json({ error: "Une clé d’idempotence valide est obligatoire pour enregistrer un paiement." }, { status: 400 });
      if (idempotencyKey) {
        const existingPayment = await prisma.recruitmentInvoicePayment.findUnique({ where: { idempotencyKey } });
        if (existingPayment) {
          if (existingPayment.invoiceId !== invoiceId || existingPayment.amount !== amount) return NextResponse.json({ error: "Cette clé d’idempotence correspond à un autre paiement." }, { status: 409 });
          return NextResponse.json({ payment: existingPayment });
        }
      }
      try {
        const payment = await prisma.$transaction(async (tx) => {
          const invoice = await tx.recruitmentInvoice.findUnique({ where: { id: invoiceId }, include: { payments: true } });
          if (!invoice || invoice.documentType !== "INVOICE" || !["ISSUED", "PARTIALLY_PAID"].includes(invoice.status)) throw new Error("INVOICE_NOT_PAYABLE");
          const reserved = invoice.payments.reduce((sum, item) => sum + item.amount, 0);
          if (round2(reserved + amount) > round2(invoice.amountTtc)) throw new Error("PAYMENT_EXCEEDS_BALANCE");
          const created = await tx.recruitmentInvoicePayment.create({
            data: {
              invoiceId,
              amount: round2(amount),
              status: "DECLARED",
              idempotencyKey,
              method: String(body.method || "VIREMENT"),
              reference: body.reference ? String(body.reference) : null,
              notes: body.notes ? String(body.notes) : null,
            },
          });
          await tx.auditLog.create({
            data: { actorUserId: actor.id, actorRole: actor.role, action: "DECLARE_RECRUITMENT_PAYMENT", targetType: "RECRUITMENT_INVOICE_PAYMENT", targetId: created.id, details: { invoiceId, amount: round2(amount), method: created.method } },
          });
          return created;
        }, { isolationLevel: "Serializable" });
        return NextResponse.json({ payment }, { status: 201 });
      } catch (error) {
        if (error instanceof Error && error.message === "INVOICE_NOT_PAYABLE") return NextResponse.json({ error: "La facture n’est pas émise ou n’accepte plus de paiement." }, { status: 409 });
        if (error instanceof Error && error.message === "PAYMENT_EXCEEDS_BALANCE") return NextResponse.json({ error: "Le règlement déclaré dépasse le solde restant, règlements en attente inclus." }, { status: 400 });
        if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002" && idempotencyKey) {
          const existingPayment = await prisma.recruitmentInvoicePayment.findUnique({ where: { idempotencyKey } });
          if (existingPayment?.invoiceId === invoiceId && existingPayment.amount === amount) return NextResponse.json({ payment: existingPayment });
          return NextResponse.json({ error: "Cette clé d’idempotence correspond à un autre paiement." }, { status: 409 });
        }
        if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") return NextResponse.json({ error: "Le paiement a été modifié simultanément. Réessayez avec la même clé." }, { status: 409 });
        throw error;
      }
    }

    if (body.action === "MARK_PAYMENT_RECEIVED") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La vérification des paiements est réservée à l’OWNER." }, { status: 403 });
      const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
      if (!paymentId) return NextResponse.json({ error: "Règlement obligatoire." }, { status: 400 });
      const received = await prisma.$transaction(async (tx) => {
        const result = await tx.recruitmentInvoicePayment.updateMany({ where: { id: paymentId, status: "DECLARED" }, data: { status: "RECEIVED_TO_VERIFY", receivedAt: new Date() } });
        if (result.count !== 1) return false;
        await tx.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "MARK_RECRUITMENT_PAYMENT_RECEIVED", targetType: "RECRUITMENT_INVOICE_PAYMENT", targetId: paymentId, details: {} } });
        return true;
      });
      if (!received) return NextResponse.json({ error: "Seul un paiement déclaré peut passer en vérification." }, { status: 409 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "CONFIRM_PAYMENT") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "La confirmation des paiements est réservée à l’OWNER." }, { status: 403 });
      const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
      if (!paymentId) return NextResponse.json({ error: "Règlement obligatoire." }, { status: 400 });
      const result = await prisma.$transaction(async (tx) => {
        const payment = await tx.recruitmentInvoicePayment.findFirst({ where: { id: paymentId, status: "RECEIVED_TO_VERIFY" }, include: { invoice: { include: { payments: true } } } });
        if (!payment || payment.invoice.documentType !== "INVOICE") return false;
        const changed = await tx.recruitmentInvoicePayment.updateMany({ where: { id: paymentId, status: "RECEIVED_TO_VERIFY" }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
        if (changed.count !== 1) return false;
        const confirmedTotal = payment.invoice.payments
          .filter((item) => item.status === "CONFIRMED" || item.status === "RECONCILED")
          .reduce((sum, item) => sum + item.amount, 0) + payment.amount;
        const total = round2(confirmedTotal);
        const paid = total >= round2(payment.invoice.amountTtc);
        await tx.recruitmentInvoice.update({ where: { id: payment.invoiceId }, data: { status: paid ? "PAID" : "PARTIALLY_PAID", paidAt: paid ? new Date() : null } });
        await tx.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "CONFIRM_RECRUITMENT_PAYMENT", targetType: "RECRUITMENT_INVOICE_PAYMENT", targetId: payment.id, details: { invoiceId: payment.invoiceId, amount: payment.amount } } });
        return true;
      }, { isolationLevel: "Serializable" });
      if (!result) return NextResponse.json({ error: "Le règlement doit être reçu et vérifiable avant confirmation." }, { status: 409 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "RECONCILE_PAYMENT") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "Le rapprochement est réservé à l’OWNER." }, { status: 403 });
      const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
      if (!paymentId) return NextResponse.json({ error: "Règlement obligatoire." }, { status: 400 });
      const reconciled = await prisma.$transaction(async (tx) => {
        const changed = await tx.recruitmentInvoicePayment.updateMany({ where: { id: paymentId, status: "CONFIRMED" }, data: { status: "RECONCILED", reconciledAt: new Date() } });
        if (changed.count !== 1) return false;
        await tx.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "RECONCILE_RECRUITMENT_PAYMENT", targetType: "RECRUITMENT_INVOICE_PAYMENT", targetId: paymentId, details: {} } });
        return true;
      });
      if (!reconciled) return NextResponse.json({ error: "Seul un paiement confirmé peut être rapproché." }, { status: 409 });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "ISSUE_INVOICE") {
      if (actor.role !== "OWNER") return NextResponse.json({ error: "L’émission des factures est réservée à l’OWNER." }, { status: 403 });
      const invoiceId = String(body.invoiceId || "");
      if (!invoiceId) return NextResponse.json({ error: "Facture obligatoire." }, { status: 400 });
      // Issuance is a one-way transition. Never rewrite an issued/paid invoice:
      // corrections must use a credit note or another legally appropriate document.
      const draft = await prisma.recruitmentInvoice.findFirst({
        where: { id: invoiceId, documentType: "INVOICE", status: "DRAFT", issuedAt: null },
      });
      if (!draft) return NextResponse.json({ error: "Seule une facture brouillon peut être émise. Une facture déjà émise ne peut pas être modifiée ici." }, { status: 409 });
      const issuerSnapshot = draft.issuerSnapshot as { legalName?: string; vatRegime?: string; vatNumber?: string; vatMention?: string } | null;
      const bankSnapshot = draft.bankAccountSnapshot as { iban?: string } | null;
      if (!draft.clientSnapshot || !draft.lineItems || !Array.isArray(draft.lineItems) || !issuerSnapshot?.legalName || !bankSnapshot?.iban) {
        return NextResponse.json({ error: "Complète les instantanés émetteur, client, lignes et compte bancaire avant émission." }, { status: 400 });
      }
      if (!["VAT_REGISTERED", "FRANCHISE_BASE"].includes(issuerSnapshot.vatRegime || "") || (issuerSnapshot.vatRegime === "VAT_REGISTERED" && draft.vatRate <= 0) || (issuerSnapshot.vatRegime === "FRANCHISE_BASE" && draft.vatRate !== 0)) {
        return NextResponse.json({ error: "Le régime et le taux de TVA de la facture doivent être configurés et cohérents." }, { status: 400 });
      }
      if (issuerSnapshot?.vatRegime === "VAT_REGISTERED" && !issuerSnapshot.vatNumber?.trim()) {
        return NextResponse.json({ error: "Configure le numéro de TVA avant d’émettre cette facture." }, { status: 400 });
      }
      if (issuerSnapshot?.vatRegime === "FRANCHISE_BASE" && !issuerSnapshot.vatMention?.trim()) {
        return NextResponse.json({ error: "Configure la mention de franchise en base avant d’émettre cette facture." }, { status: 400 });
      }
      const issuedAt = new Date();
      const dueAt = new Date(issuedAt);
      dueAt.setDate(dueAt.getDate() + draft.paymentDays);
      const invoice = await prisma.$transaction(async (tx) => {
        const transition = await tx.recruitmentInvoice.updateMany({
          where: { id: invoiceId, documentType: "INVOICE", status: "DRAFT", issuedAt: null, updatedAt: draft.updatedAt },
          data: { status: "ISSUED", issuedAt, dueAt, revision: { increment: 1 } },
        });
        if (transition.count !== 1) return null;
        await tx.auditLog.create({
          data: { actorUserId: actor.id, actorRole: actor.role, action: "ISSUE_RECRUITMENT_INVOICE", targetType: "RECRUITMENT_INVOICE", targetId: invoiceId, details: { invoiceNumber: draft.invoiceNumber } },
        });
        const issuedInvoice = await tx.recruitmentInvoice.findUnique({ where: { id: invoiceId } });
        if (!issuedInvoice) return null;
        if (!actor.email) throw new Error("Adresse OWNER indisponible pour l’archivage du document.");
        await archiveBillingDocumentPdf(tx, issuedInvoice, { id: actor.id, email: actor.email });
        return issuedInvoice;
      });
      if (!invoice) {
        return NextResponse.json({ error: "Seule une facture brouillon peut être émise. Une facture déjà émise ne peut pas être modifiée ici." }, { status: 409 });
      }
      return NextResponse.json({ invoice: invoiceForActor(invoice, actor.role) });
    }

    if (body.action !== "CREATE_INVOICE") return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
    if (actor.role !== "OWNER") return NextResponse.json({ error: "La création des factures est réservée à l’OWNER." }, { status: 403 });

    const companyId = String(body.companyId || "");
    const bankAccountKey = body.bankAccountKey === "BE" ? "BE" : "FR";
    const jobId = body.jobId ? String(body.jobId) : null;
    const presentationId = body.presentationId ? String(body.presentationId) : null;
    const amountHt = Number(body.amountHt);
    const legalSettings = await getOwnerBillingLegalSettings();
    const vatRate = legalSettings.vatRegime === "FRANCHISE_BASE" ? 0 : legalSettings.vatRate;
    if (!companyId || !Number.isFinite(amountHt) || amountHt <= 0) return NextResponse.json({ error: "Entreprise et montant HT obligatoires." }, { status: 400 });
    const snapshots = await documentSnapshots(companyId, bankAccountKey);
    if (!Number.isFinite(vatRate) || ![0, 2.1, 5.5, 10, 20].includes(vatRate)) return NextResponse.json({ error: "Taux de TVA fiscalement configuré invalide." }, { status: 400 });
    if (body.issueNow && ((legalSettings.vatRegime === "VAT_REGISTERED" && !legalSettings.vatNumber.trim()) || (legalSettings.vatRegime === "FRANCHISE_BASE" && !legalSettings.vatMention.trim()))) {
      return NextResponse.json({ error: "Complète les informations fiscales obligatoires avant émission." }, { status: 400 });
    }
    if (jobId) {
      const job = await prisma.job.findUnique({ where: { id: jobId }, select: { companyId: true } });
      if (!job || job.companyId !== companyId) return NextResponse.json({ error: "La mission ne correspond pas à cette entreprise." }, { status: 400 });
    }
    const totals = calculateBillingTotals([{ description: String(body.description || "Honoraires de recrutement").slice(0, 300), quantity: 1, unitAmount: amountHt }], vatRate);
    const paymentDays = Number(body.paymentDays ?? 30);
    if (!Number.isInteger(paymentDays) || paymentDays < 0 || paymentDays > 365) return NextResponse.json({ error: "Le délai de règlement doit être compris entre 0 et 365 jours." }, { status: 400 });
    const dueAt = new Date();
    dueAt.setDate(dueAt.getDate() + paymentDays);
    const invoice = await prisma.$transaction(async (tx) => {
      let created = await tx.recruitmentInvoice.create({
        data: {
          documentType: "INVOICE",
          bankAccountKey,
          bankAccountSnapshot: snapshots.bankAccountSnapshot,
          issuerSnapshot: snapshots.issuerSnapshot,
          clientSnapshot: snapshots.clientSnapshot,
          invoiceNumber: invoiceNumber(),
          companyId,
          jobId,
          presentationId,
          billingRuleId: body.billingRuleId ? String(body.billingRuleId) : null,
          description: String(body.description || "Honoraires de recrutement").slice(0, 500),
          status: "DRAFT",
          amountHt: totals.amountHt,
          vatRate,
          amountTva: totals.amountTva,
          amountTtc: totals.amountTtc,
          currency: "EUR",
          dueAt,
          paymentDays,
          lineItems: totals.lines,
          notes: [body.notes ? String(body.notes).slice(0, 2000) : null, legalSettings.vatRegime === "FRANCHISE_BASE" ? legalSettings.vatMention : null].filter(Boolean).join("\n") || null,
        },
      });
      await tx.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "CREATE_RECRUITMENT_INVOICE", targetType: "RECRUITMENT_INVOICE", targetId: created.id, details: { invoiceNumber: created.invoiceNumber, companyId, jobId, presentationId, amountHt: created.amountHt, amountTtc: created.amountTtc } } });
      if (body.issueNow) {
        if (!actor.email) throw new Error("Adresse OWNER indisponible pour l’archivage du document.");
        created = await tx.recruitmentInvoice.update({
          where: { id: created.id },
          data: { status: "ISSUED", issuedAt: new Date(), revision: { increment: 1 } },
        });
        await tx.auditLog.create({ data: { actorUserId: actor.id, actorRole: actor.role, action: "ISSUE_RECRUITMENT_INVOICE", targetType: "RECRUITMENT_INVOICE", targetId: created.id, details: { invoiceNumber: created.invoiceNumber } } });
        await archiveBillingDocumentPdf(tx, created, { id: actor.id, email: actor.email });
      }
      return created;
    });
    return NextResponse.json({ invoice: invoiceForActor(invoice, actor.role) }, { status: 201 });
  } catch (error) {
    console.error("[billing] error", error);
    return NextResponse.json({ error: "Erreur lors de l’opération de facturation." }, { status: 500 });
  }
}

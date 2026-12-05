import { prisma } from "@/lib/prisma";

export const OWNER_BILLING_LEGAL_KEY = "owner.billing.legal";

export type OwnerBillingLegalSettings = {
  legalName: string;
  legalForm: string;
  professionalStatus: "MICRO_ENTREPRENEUR" | "ENTREPRENEUR_INDIVIDUEL" | "COMPANY";
  commercialName: string;
  siren: string;
  siret: string;
  apeCode: string;
  vatRegime: "FRANCHISE_BASE" | "VAT_REGISTERED";
  vatRate: 0 | 2.1 | 5.5 | 10 | 20;
  vatMention: string;
  vatNumber: string;
  vatServiceThreshold: number;
  vatServiceMajorThreshold: number;
  companyTransitionReviewRevenue: number | null;
  companyTransitionReviewProfit: number | null;
  annualRevenueOutsidePlatform: number;
  annualNetProfitEstimate: number;
};

export const DEFAULT_OWNER_BILLING_LEGAL: OwnerBillingLegalSettings = {
  legalName: "WA KALAMBA WAFWANA",
  legalForm: "ENTREPRENEUR_INDIVIDUEL",
  professionalStatus: "MICRO_ENTREPRENEUR",
  commercialName: "Recrutement Privé",
  siren: "521880005",
  siret: "52188000500033",
  apeCode: "8230Z",
  vatRegime: "FRANCHISE_BASE",
  vatRate: 20,
  vatMention: "TVA non applicable, article 293 B du CGI",
  vatNumber: "",
  vatServiceThreshold: 37500,
  vatServiceMajorThreshold: 41250,
  companyTransitionReviewRevenue: null,
  companyTransitionReviewProfit: null,
  annualRevenueOutsidePlatform: 0,
  annualNetProfitEstimate: 0,
};

export async function getOwnerBillingLegalSettings(): Promise<OwnerBillingLegalSettings & { vatRateConfigured: boolean }> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: OWNER_BILLING_LEGAL_KEY } });
  const saved = setting?.value as Partial<OwnerBillingLegalSettings> | undefined;
  return { ...DEFAULT_OWNER_BILLING_LEGAL, ...saved, vatRateConfigured: typeof saved?.vatRate === "number" };
}

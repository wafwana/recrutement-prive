import { prisma } from "@/lib/prisma";

export const OWNER_BILLING_LEGAL_KEY = "owner.billing.legal";

export type OwnerBillingLegalSettings = {
  legalName: string;
  legalForm: string;
  commercialName: string;
  siren: string;
  siret: string;
  apeCode: string;
  vatRegime: "FRANCHISE_BASE" | "VAT_REGISTERED";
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
  commercialName: "Recrutement Privé",
  siren: "521880005",
  siret: "52188000500033",
  apeCode: "8230Z",
  vatRegime: "FRANCHISE_BASE",
  vatMention: "TVA non applicable, article 293 B du CGI",
  vatNumber: "",
  vatServiceThreshold: 37500,
  vatServiceMajorThreshold: 41250,
  companyTransitionReviewRevenue: null,
  companyTransitionReviewProfit: null,
  annualRevenueOutsidePlatform: 0,
  annualNetProfitEstimate: 0,
};

export async function getOwnerBillingLegalSettings(): Promise<OwnerBillingLegalSettings> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: OWNER_BILLING_LEGAL_KEY } });
  return { ...DEFAULT_OWNER_BILLING_LEGAL, ...(setting?.value as Partial<OwnerBillingLegalSettings> | undefined) };
}

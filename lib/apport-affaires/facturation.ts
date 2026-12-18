// Facturation Pôle 4 par passerelle Pôle 1 : mêmes calculs, mêmes mentions
// légales et mêmes comptes bancaires que le Pôle 1, adaptée à l'apporteur
// d'affaires (bénéficiaire, commission/honoraires, échéance). Aucun taux
// par défaut : proportionnelle = taux + assiette + contrat exigés.
import { calculateBillingTotals } from "../owner/billing-calculation";
import type { OwnerBillingLegalSettings } from "../owner/billing-legal-settings";
import { bankAccountKeyForCountry, type Pole4BankAccountKey } from "./comptabilite";

export type Pole4InvoiceInput = {
  kind: "HONORAIRES" | "COMMISSION";
  beneficiaryKind: "OWNER" | "APPORTEUR" | "PARTENAIRE" | "CONSEIL";
  beneficiaryLabel: string;
  opportunityReference: string;
  domain: string;
  country: string | null;
  description: string;
  amountHt?: number | null;
  ratePercent?: number | null;
  baseAmount?: number | null;
  baseDescription?: string | null;
  contractRef?: string | null;
  trigger: string;
  dueAt: Date;
  currency?: string;
};

export function buildPole4Invoice(input: Pole4InvoiceInput, legal: OwnerBillingLegalSettings) {
  if (!input.beneficiaryLabel.trim() || !input.description.trim() || !input.trigger.trim()) {
    throw new Error("Bénéficiaire, description et déclencheur requis.");
  }
  let amountHt = input.amountHt ?? null;
  let commissionMention: string | null = null;
  if (input.ratePercent != null) {
    if (!input.baseAmount || !input.baseDescription?.trim() || !input.contractRef?.trim()) {
      throw new Error("Commission proportionnelle : taux, assiette et contrat requis, aucun taux par défaut.");
    }
    amountHt = Math.round(input.baseAmount * input.ratePercent) / 100;
    commissionMention = `Commission ${input.ratePercent} % sur ${input.baseDescription} (contrat ${input.contractRef})`;
  }
  if (!amountHt || amountHt <= 0) throw new Error("Montant HT contractualisé requis.");
  const vatRate = legal.vatRegime === "FRANCHISE_BASE" ? 0 : legal.vatRate;
  const totals = calculateBillingTotals(
    [{ description: input.description.trim().slice(0, 300), quantity: 1, unitAmount: amountHt.toFixed(2) }],
    vatRate,
  );
  const bankAccountKey: Pole4BankAccountKey = bankAccountKeyForCountry(input.country);
  return {
    pole: 4 as const,
    kind: input.kind,
    beneficiaryKind: input.beneficiaryKind,
    beneficiaryLabel: input.beneficiaryLabel.trim().slice(0, 200),
    opportunityReference: input.opportunityReference,
    domain: input.domain,
    amountHt: totals.amountHt,
    amountTva: totals.amountTva,
    amountTtc: totals.amountTtc,
    currency: input.currency ?? "EUR",
    dueAt: input.dueAt,
    bankAccountKey,
    mentions: [
      `Pôle 4 · Apport d’affaires · domaine ${input.domain} · dossier ${input.opportunityReference}`,
      input.beneficiaryKind === "APPORTEUR"
        ? `Bénéficiaire apporteur d’affaires : ${input.beneficiaryLabel.trim()}`
        : `Bénéficiaire : ${input.beneficiaryLabel.trim()}`,
      ...(commissionMention ? [commissionMention] : []),
      `Événement déclencheur : ${input.trigger.trim()}`,
      `Échéance : ${input.dueAt.toISOString().slice(0, 10)}`,
      legal.vatRegime === "FRANCHISE_BASE" ? legal.vatMention : `TVA ${vatRate} %${legal.vatNumber ? ` · ${legal.vatNumber}` : ""}`,
      `${legal.legalName} · SIRET ${legal.siret} · ${legal.commercialName}`,
      `Règlement sur le compte ${bankAccountKey === "BE" ? "belge" : "français"} du cabinet (même compte que le Pôle 1)`,
    ],
  };
}

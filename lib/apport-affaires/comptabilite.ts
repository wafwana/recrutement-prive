// Passerelle comptabilité et banque Pôle 4 → Pôle 1 (directive OWNER
// 17/12/2026) : mêmes comptes bancaires que le Pôle 1 (configuration
// existante owner.billing.bank-accounts, clés FR/BE), même comptabilité,
// écritures Pôle 4 distinguées par pôle et domaine. Aucun nouveau compte,
// aucune coordonnée inventée, IBAN jamais exposé en clair (masqué).

export const POLE1_BANK_ACCOUNTS_KEY = "owner.billing.bank-accounts";
export const POLE4_BANK_ACCOUNT_KEYS = ["FR", "BE"] as const;
export type Pole4BankAccountKey = (typeof POLE4_BANK_ACCOUNT_KEYS)[number];

export type MaskedBankAccount = {
  key: Pole4BankAccountKey; label: string; country: string;
  currency: string; configured: boolean; ibanMasked: string | null;
};

export function maskBankAccounts(value: unknown): MaskedBankAccount[] {
  const rows = Array.isArray(value) ? value : [];
  return POLE4_BANK_ACCOUNT_KEYS.map((key) => {
    const row = rows.find((r) => r && typeof r === "object" && (r as { key?: unknown }).key === key) as
      Record<string, unknown> | undefined;
    const iban = typeof row?.iban === "string" ? row.iban.replace(/\s+/g, "") : "";
    return {
      key,
      label: typeof row?.label === "string" && row.label ? row.label : key === "FR" ? "Compte français" : "Compte belge",
      country: typeof row?.country === "string" ? row.country : key,
      currency: typeof row?.currency === "string" ? row.currency : "EUR",
      configured: iban.length >= 8,
      ibanMasked: iban.length >= 8 ? `•••• ${iban.slice(-4)}` : null,
    };
  });
}

export type AccountingEntry = {
  pole: 4; domain: string; date: string; kind: "FACTURE" | "ENCAISSEMENT" | "REVERSEMENT" | "COMMISSION";
  reference: string; label: string; amount: number; currency: string;
  status: string; bankAccountKey: Pole4BankAccountKey;
};

type InvoiceRow = { reference: string; kind: string; amountHt: number; amountTtc: number | null; currency: string; status: string; issuedAt: Date | null; createdAt: Date; opportunity: { domain: string; country: string | null } };
type PaymentRow = { direction: string; amount: number; currency: string; status: string; reference: string | null; paidAt: Date | null; createdAt: Date; opportunity: { domain: string; country: string | null } };
type CommissionRow = { beneficiaryKind: string; amount: number | null; currency: string; status: string; createdAt: Date; opportunity: { domain: string; country: string | null; reference: string } };

// Compte de rattachement : BE si l'affaire est belge, FR sinon — mêmes
// comptes que le Pôle 1, aucun compte Pôle 4 séparé.
export function bankAccountKeyForCountry(country: string | null | undefined): Pole4BankAccountKey {
  return (country ?? "").trim().toUpperCase().startsWith("BE") || /belg/i.test(country ?? "") ? "BE" : "FR";
}

export function pole4AccountingEntries(input: {
  invoices: InvoiceRow[]; payments: PaymentRow[]; commissions: CommissionRow[];
}): AccountingEntry[] {
  const entries: AccountingEntry[] = [];
  for (const i of input.invoices) {
    if (i.status === "BROUILLON" || i.status === "ANNULEE") continue;
    entries.push({ pole: 4, domain: i.opportunity.domain, date: (i.issuedAt ?? i.createdAt).toISOString(),
      kind: "FACTURE", reference: i.reference, label: `Facture ${i.kind.toLowerCase()} Pôle 4`,
      amount: i.amountTtc ?? i.amountHt, currency: i.currency, status: i.status,
      bankAccountKey: bankAccountKeyForCountry(i.opportunity.country) });
  }
  for (const p of input.payments) {
    if (p.status !== "ENCAISSE" && p.status !== "REVERSE") continue;
    entries.push({ pole: 4, domain: p.opportunity.domain, date: (p.paidAt ?? p.createdAt).toISOString(),
      kind: p.direction === "REVERSEMENT" ? "REVERSEMENT" : "ENCAISSEMENT",
      reference: p.reference ?? "—", label: p.direction === "REVERSEMENT" ? "Reversement Pôle 4" : "Encaissement Pôle 4",
      amount: p.direction === "REVERSEMENT" ? -Math.abs(p.amount) : Math.abs(p.amount),
      currency: p.currency, status: p.status, bankAccountKey: bankAccountKeyForCountry(p.opportunity.country) });
  }
  for (const c of input.commissions) {
    if (c.amount == null || c.status === "ANNULEE" || c.status === "PREVUE") continue;
    entries.push({ pole: 4, domain: c.opportunity.domain, date: c.createdAt.toISOString(),
      kind: "COMMISSION", reference: c.opportunity.reference,
      label: `Commission ${c.beneficiaryKind.toLowerCase()} Pôle 4`,
      amount: c.beneficiaryKind === "OWNER" ? Math.abs(c.amount) : -Math.abs(c.amount),
      currency: c.currency, status: c.status, bankAccountKey: bankAccountKeyForCountry(c.opportunity.country) });
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function accountingTotalsByDomain(entries: AccountingEntry[]) {
  const totals = new Map<string, { domain: string; invoiced: number; collected: number; reversed: number; commissions: number }>();
  for (const e of entries) {
    const t = totals.get(e.domain) ?? { domain: e.domain, invoiced: 0, collected: 0, reversed: 0, commissions: 0 };
    if (e.kind === "FACTURE") t.invoiced += e.amount;
    if (e.kind === "ENCAISSEMENT") t.collected += e.amount;
    if (e.kind === "REVERSEMENT") t.reversed += Math.abs(e.amount);
    if (e.kind === "COMMISSION") t.commissions += e.amount;
    totals.set(e.domain, t);
  }
  return [...totals.values()].sort((a, b) => a.domain.localeCompare(b.domain));
}

export function accountingCsv(entries: AccountingEntry[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = ["pole;domaine;date;type;reference;libelle;montant;devise;statut;compte"];
  for (const e of entries) {
    lines.push([e.pole, e.domain, e.date.slice(0, 10), e.kind, esc(e.reference), esc(e.label),
      e.amount.toFixed(2).replace(".", ","), e.currency, e.status, e.bankAccountKey].join(";"));
  }
  return lines.join("\n");
}

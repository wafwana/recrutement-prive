import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  accountingCsv, accountingTotalsByDomain, bankAccountKeyForCountry,
  maskBankAccounts, pole4AccountingEntries,
} from "../lib/apport-affaires/comptabilite";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const d = new Date("2026-12-17T10:00:00Z");

test("banque : mêmes comptes Pôle 1 FR/BE, IBAN masqué, aucun nouveau compte", () => {
  const masked = maskBankAccounts([
    { key: "FR", label: "Compte français", country: "FR", currency: "EUR", iban: "FR76 1234 5678 9012 3456 7890 123" },
    { key: "BE", label: "Compte belge", country: "BE", currency: "EUR", iban: "" },
  ]);
  assert.equal(masked.length, 2);
  assert.equal(masked[0].configured, true);
  assert.equal(masked[0].ibanMasked, "•••• 0123");
  assert.doesNotMatch(JSON.stringify(masked), /FR76|1234 5678/);
  assert.equal(masked[1].configured, false);
  assert.equal(bankAccountKeyForCountry("Belgique"), "BE");
  assert.equal(bankAccountKeyForCountry("France"), "FR");
  assert.equal(bankAccountKeyForCountry(null), "FR");
});

test("comptabilité passerelle : écritures pôle 4 par domaine, totaux, CSV", () => {
  const entries = pole4AccountingEntries({
    invoices: [
      { reference: "F1", kind: "HONORAIRES", amountHt: 1000, amountTtc: 1200, currency: "EUR", status: "EMISE", issuedAt: d, createdAt: d, opportunity: { domain: "B", country: "France" } },
      { reference: "F2", kind: "HONORAIRES", amountHt: 500, amountTtc: null, currency: "EUR", status: "BROUILLON", issuedAt: null, createdAt: d, opportunity: { domain: "B", country: "France" } },
    ],
    payments: [
      { direction: "ENCAISSEMENT", amount: 1200, currency: "EUR", status: "ENCAISSE", reference: "VIR1", paidAt: d, createdAt: d, opportunity: { domain: "B", country: "France" } },
      { direction: "REVERSEMENT", amount: 300, currency: "EUR", status: "REVERSE", reference: "VIR2", paidAt: d, createdAt: d, opportunity: { domain: "C", country: "Belgique" } },
      { direction: "ENCAISSEMENT", amount: 9, currency: "EUR", status: "PREVU", reference: null, paidAt: null, createdAt: d, opportunity: { domain: "B", country: "France" } },
    ],
    commissions: [
      { beneficiaryKind: "APPORTEUR", amount: 300, currency: "EUR", status: "VALIDEE", createdAt: d, opportunity: { domain: "C", country: "Belgique", reference: "P4-AAAA" } },
    ],
  });
  assert.equal(entries.length, 4);
  assert.ok(entries.every((e) => e.pole === 4));
  assert.equal(entries.find((e) => e.kind === "REVERSEMENT")?.bankAccountKey, "BE");
  const totals = accountingTotalsByDomain(entries);
  assert.deepEqual(totals.map((t) => t.domain), ["B", "C"]);
  assert.equal(totals[0].invoiced, 1200);
  assert.equal(totals[0].collected, 1200);
  assert.equal(totals[1].reversed, 300);
  assert.match(accountingCsv(entries), /^pole;domaine;date;type/m);
  assert.match(accountingCsv(entries), /4;B;2026-12-17;FACTURE/);
});

test("route comptabilité OWNER, configuration Pôle 1 réutilisée sans secret", () => {
  const route = read("app/api/owner/apport/comptabilite/route.ts");
  assert.match(route, /requireOwnerActor/);
  assert.match(route, /POLE1_BANK_ACCOUNTS_KEY/);
  assert.match(route, /maskBankAccounts/);
  assert.doesNotMatch(route, /\.iban/);
});

import { buildPole4Invoice } from "../lib/apport-affaires/facturation";
import { DEFAULT_OWNER_BILLING_LEGAL } from "../lib/owner/billing-legal-settings";

test("facturation passerelle Pôle 1 adaptée apporteur, aucun taux par défaut", () => {
  const invoice = buildPole4Invoice({
    kind: "COMMISSION", beneficiaryKind: "APPORTEUR", beneficiaryLabel: "Apporteur APPORTEUR-AB12",
    opportunityReference: "P4-AAAA", domain: "C", country: "Belgique",
    description: "Commission apport d’affaires", ratePercent: 5, baseAmount: 20000,
    baseDescription: "montant du contrat signé", contractRef: "CONV-1",
    trigger: "Signature du contrat", dueAt: new Date("2027-01-15T00:00:00Z"),
  }, DEFAULT_OWNER_BILLING_LEGAL);
  assert.equal(invoice.amountHt, 1000);
  assert.equal(invoice.amountTtc, 1000);
  assert.equal(invoice.bankAccountKey, "BE");
  assert.match(invoice.mentions.join("\n"), /Bénéficiaire apporteur d’affaires/);
  assert.match(invoice.mentions.join("\n"), /Commission 5 %/);
  assert.match(invoice.mentions.join("\n"), /Échéance : 2027-01-15/);
  assert.match(invoice.mentions.join("\n"), /TVA non applicable/);
  assert.throws(() => buildPole4Invoice({
    kind: "COMMISSION", beneficiaryKind: "APPORTEUR", beneficiaryLabel: "X",
    opportunityReference: "P4-B", domain: "C", country: "France", description: "Commission",
    ratePercent: 5, trigger: "Signature", dueAt: new Date(),
  }, DEFAULT_OWNER_BILLING_LEGAL), /aucun taux par défaut/);
});

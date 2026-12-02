import test from "node:test";
import assert from "node:assert/strict";
import { PDFParse } from "pdf-parse";
import { renderBillingDocumentPdf } from "../lib/owner/billing-document-pdf";

test("billing PDF is parseable and contains required invoice and accounting details", async () => {
  const pdf = await renderBillingDocumentPdf({
    documentType: "INVOICE",
    number: "RP-FAC-TEST",
    status: "ISSUED",
    revision: 2,
    createdAt: new Date("2026-12-02T00:00:00Z"),
    issuedAt: new Date("2026-12-02T00:00:00Z"),
    dueAt: new Date("2027-01-01T00:00:00Z"),
    validUntilAt: null,
    description: "Mission de recrutement",
    currency: "EUR",
    amountHt: 100,
    vatRate: 20,
    amountTva: 20,
    amountTtc: 120,
    depositAmount: 30,
    paymentDays: 30,
    paymentTerms: "Acompte à la commande",
    notes: "Document de test",
    issuer: { legalName: "Émetteur Test", legalForm: "Entreprise individuelle", siren: "123456789", vatRegime: "VAT_REGISTERED", vatNumber: "FR12345678901" },
    client: { name: "Client Test", address: "Rue Exemple", country: "FR", contactEmail: "client@example.test" },
    bank: { label: "Circuit France", bankName: "Banque Test", accountHolder: "Émetteur Test", iban: "FRTEST", bic: "TEST" },
    lines: [{ description: "Recrutement · prestation", quantity: 1, unitAmount: 100, discountPercent: 0, totalHt: 100 }],
  });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  const parser = new PDFParse({ data: pdf });
  try {
    const parsed = await parser.getText();
    assert.match(parsed.text, /FACTURE/);
    assert.match(parsed.text, /RP-FAC-TEST/);
    assert.match(parsed.text, /FRTEST/);
    assert.match(parsed.text, /120,00/);
  } finally {
    await parser.destroy();
  }
});

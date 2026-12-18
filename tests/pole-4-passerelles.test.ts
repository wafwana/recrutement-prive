import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  businessPaymentReference, invoicePayable, isBusinessPaymentMethod,
  pole1CompanyToNetworkCompany, registryToNetworkCompany,
  scoreBusinessMatchTaxonomy, validateBusinessDocument,
} from "../lib/apport-affaires/passerelles";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("sourcing registre public : provenance conservée, e-mail jamais importé", () => {
  const draft = registryToNetworkCompany({
    name: "Exemple Industrie SAS", siren: "123456789", siret: "12345678900010",
    apeCode: "25.62B", city: "Lille", country: "France",
    website: "https://exemple.fr", contactEmail: "secret@exemple.fr",
    sourceType: "API_RECHERCHE_ENTREPRISES",
    sourceUrl: "https://recherche-entreprises.api.gouv.fr/search?q=123456789",
    collectedAt: "2026-12-17T10:00:00.000Z",
  }, "FOURNISSEUR");
  assert.equal(draft?.kind, "FOURNISSEUR");
  assert.equal(draft?.sourceType, "PUBLIC");
  assert.equal(draft?.verificationStatus, "DECLARE");
  assert.equal(JSON.stringify(draft).includes("secret@exemple.fr"), false);
  assert.equal(registryToNetworkCompany({
    sourceType: "API_RECHERCHE_ENTREPRISES", sourceUrl: "x", collectedAt: "2026-12-17",
  }), null);
});

test("sourcing entreprise Pôle 1 : coordonnées jamais reprises", () => {
  const draft = pole1CompanyToNetworkCompany({
    name: "Client Recrutement", siren: "987654321", country: "France",
    sourceUrl: null, sourceCollectedAt: null,
  }, "INVESTISSEUR");
  assert.equal(draft?.sourceType, "RESEAU_OWNER");
  assert.equal(draft?.kind, "INVESTISSEUR");
  assert.equal("contactEmail" in (draft || {}), false);
  assert.equal("phone" in (draft || {}), false);
});

test("matching taxonomie commune : sous-catégorie rapprochée du secteur", () => {
  const besoin = {
    id: "b", kind: "BESOIN", domain: "B", sector: "Industrie",
    country: "France", partnershipType: "FOURNITURE", keywords: ["acier"],
  };
  const offre = { ...besoin, id: "o", kind: "OFFRE" };
  const scored = scoreBusinessMatchTaxonomy(besoin, offre);
  assert.equal(scored.eligible, true);
  assert.deepEqual(scored.taxonomyCodes, ["INDUSTRIE"]);
  assert.ok(scored.reasons.some((r) => r.includes("Taxonomie commune")));
});

test("documents : signature invalide refusée, antivirus absent fail-closed", async () => {
  const fake = new File(["pas un pdf"], "contrat.pdf", { type: "application/pdf" });
  const refused = await validateBusinessDocument(fake);
  assert.equal(refused.ok, false);
  const previous = process.env.CLAMAV_HOST;
  delete process.env.CLAMAV_HOST;
  try {
    const pdf = new File(["%PDF-1.7 contenu"], "contrat.pdf", { type: "application/pdf" });
    const unavailable = await validateBusinessDocument(pdf);
    assert.equal(unavailable.ok, false);
    if (!unavailable.ok) assert.equal(unavailable.status, 503);
  } finally {
    if (previous !== undefined) process.env.CLAMAV_HOST = previous;
  }
});

test("paiements passerelle : moyens Pôle 1, facture payable, référence tracée", () => {
  assert.equal(isBusinessPaymentMethod("CARD"), true);
  assert.equal(isBusinessPaymentMethod("SEPA_DEBIT"), true);
  assert.equal(isBusinessPaymentMethod("CRYPTO"), false);
  assert.equal(invoicePayable("EMISE"), true);
  assert.equal(invoicePayable("PAYEE"), false);
  assert.equal(invoicePayable("BROUILLON"), false);
  assert.match(businessPaymentReference("FAC-2026-01", "abcdef123456"), /^FAC-2026-01-/);
});

test("routes passerelles : OWNER strict, audit, aucun outreach", () => {
  for (const path of [
    "app/api/owner/apport/sourcing/route.ts",
    "app/api/owner/apport/documents/route.ts",
    "app/api/owner/apport/paiements/route.ts",
    "app/api/owner/apport/matches/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /requireOwnerActor/, path);
    assert.match(source, /auditPole4/, path);
  }
  const sourcing = read("app/api/owner/apport/sourcing/route.ts");
  assert.match(sourcing, /searchPublicCompaniesByQuery/);
  assert.match(sourcing, /import-pole1/);
  assert.equal(sourcing.includes("contactEmail"), false);
  assert.match(read("lib/company/public-registry.ts"), /searchPublicCompaniesByQuery/);
});

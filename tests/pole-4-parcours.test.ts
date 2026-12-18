import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ACTOR_KINDS, DOMAIN_QUALIFICATION, canTransitionFinance,
  computeProfitability, parseQualifiedRequest, proposalView,
} from "../lib/apport-affaires/parcours";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("demande qualifiée : 7 domaines, acteurs, qualification guidée, domaine D réglementé", () => {
  assert.deepEqual(Object.keys(DOMAIN_QUALIFICATION), ["A", "B", "C", "D", "E", "F", "G"]);
  for (const actorKind of ACTOR_KINDS) {
    const parsed = parseQualifiedRequest({
      actorKind, domain: "B", title: "Fournisseur recherché", description: "Besoin précis",
      qualificationAnswers: ["Produit X", "10 000 unités", "France"],
    });
    assert.ok(parsed, actorKind);
    assert.match(parsed.description, /Qualification B/);
  }
  const regulated = parseQualifiedRequest({
    actorKind: "INVESTISSEUR", domain: "D", title: "Reprise", description: "Projet",
  });
  assert.match(regulated!.description, /professionnels habilités/);
  assert.equal(parseQualifiedRequest({ actorKind: "INCONNU", domain: "A", title: "x", description: "y" }), null);
  assert.equal(parseQualifiedRequest({
    actorKind: "ENTREPRISE", domain: "A", title: "x", description: "y",
    qualificationAnswers: ["a", "b", "c", "d"],
  }), null);
});

test("proposition : uniquement validée OWNER, contrepartie anonymisée sans coordonnée", () => {
  const match = {
    id: "m1", status: "PROPOSE", score: 80, reasons: ["Même domaine"], gaps: [],
    sourceOpportunityId: "o1", targetOpportunityId: "o2",
    sourceOpportunity: { id: "o1", reference: "P4-AAAA", domain: "B", sector: "Agro", country: "France", partnershipType: "DISTRIBUTION", title: "Secret", companyNameSnapshot: "Acme" },
    targetOpportunity: { id: "o2", reference: "P4-BBBB", domain: "B", sector: "Agro", country: "France", partnershipType: "DISTRIBUTION", title: "Secret2", companyNameSnapshot: "Beta" },
  };
  assert.equal(proposalView(match, "o1"), null);
  const view = proposalView({ ...match, status: "VALIDE_OWNER" }, "o1");
  assert.ok(view);
  assert.equal(view.myReference, "P4-AAAA");
  assert.doesNotMatch(JSON.stringify(view), /Secret|Acme|Beta|P4-BBBB|@/);
  assert.equal(proposalView({ ...match, status: "VALIDE_OWNER" }, "autre"), null);
});

test("finance : transitions fermées contrats/factures/paiements, litiges", () => {
  assert.equal(canTransitionFinance("contract", "BROUILLON", "SIGNE"), false);
  assert.equal(canTransitionFinance("contract", "EN_NEGOCIATION", "SIGNE"), true);
  assert.equal(canTransitionFinance("contract", "EN_COURS", "LITIGIEUX"), true);
  assert.equal(canTransitionFinance("invoice", "BROUILLON", "PAYEE"), false);
  assert.equal(canTransitionFinance("invoice", "EN_RETARD", "LITIGIEUSE"), true);
  assert.equal(canTransitionFinance("invoice", "LITIGIEUSE", "PAYEE"), true);
  assert.equal(canTransitionFinance("payment", "ENCAISSE", "ANNULE"), false);
  assert.equal(canTransitionFinance("payment", "PREVU", "ENCAISSE"), true);
});

test("rentabilité : domaine/pays, montants séparés, retards et litiges", () => {
  const result = computeProfitability({
    opportunities: [
      { id: "o1", domain: "B", country: "France", qualification: "QUALIFIE", outcome: "EN_COURS", status: "NEGOCIATION" },
      { id: "o2", domain: "B", country: "France", qualification: "QUALIFIE", outcome: "CONCLUE", status: "CLOTURE" },
    ],
    commissions: [
      { opportunityId: "o1", type: "FORFAITAIRE", amount: 1000, status: "PREVUE" },
      { opportunityId: "o2", type: "PROPORTIONNELLE", ratePercent: 5, baseAmount: 20000, status: "VALIDEE" },
      { opportunityId: "o2", type: "FORFAITAIRE", amount: 500, status: "LITIGIEUSE" },
    ],
    contracts: [{ opportunityId: "o2", amount: 20000, status: "SIGNE" }],
    invoices: [{ opportunityId: "o2", amountHt: 1000, status: "EN_RETARD", dueAt: "2026-01-01" }],
    payments: [
      { opportunityId: "o2", amount: 800, direction: "ENCAISSEMENT", status: "ENCAISSE" },
      { opportunityId: "o2", amount: 300, direction: "REVERSEMENT", status: "REVERSE" },
    ],
  }, new Date("2026-12-17"));
  const b = result.byDomain.find((r) => r.key === "B")!;
  assert.deepEqual([b.opportunities, b.negotiations, b.forecast, b.contractual, b.invoiced, b.net, b.overdueInvoices, b.disputes, b.conversionRate],
    [2, 1, 1000, 21000, 1000, 500, 1, 1, 50]);
  assert.equal(result.byCountry[0].key, "France");
});

test("API parcours : cloisonnement, validation OWNER, audit, aucune coordonnée", () => {
  const route = read("app/api/apport/parcours/route.ts");
  assert.match(route, /ownerUserId: actor\.userId/);
  assert.match(route, /status: "VALIDE_OWNER"/);
  assert.match(route, /POLE4_QUALIFIED_REQUEST_CREATED/);
  assert.match(route, /POLE4_PROPOSAL_ANSWERED/);
  assert.doesNotMatch(route, /contactId|fullName|phone/);
  const finance = read("app/api/owner/apport/finance/route.ts");
  assert.match(finance, /canTransitionFinance/);
  assert.match(finance, /requireOwnerActor/);
  assert.match(read("app/espace/entreprise/CompanyDashboard.tsx"), /apport-affaires/);
  assert.match(read("app/espace/owner/apport-affaires/OwnerApportCockpit.tsx"), /Rentabilité par domaine/);
});

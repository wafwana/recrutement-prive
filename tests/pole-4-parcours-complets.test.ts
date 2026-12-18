import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  OPPORTUNITY_STATUSES, canTransition, canChangeOutcome,
  canTransitionCommission, commissionAmount, computeBusinessIndicators,
  scoreBusinessMatch, findCompanyDuplicates,
} from "../lib/apport-affaires/business";
import { POLE4_GUIDES, POLE4_VALIDATION_CRITERIA } from "../lib/apport-affaires/guides";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("parcours complet : cycle 13 étapes sans saut, clôture terminale", () => {
  assert.equal(OPPORTUNITY_STATUSES.length, 13);
  let status: string = OPPORTUNITY_STATUSES[0];
  for (const next of OPPORTUNITY_STATUSES.slice(1)) {
    assert.ok(canTransition(status, next), `${status} -> ${next}`);
    status = next;
  }
  assert.equal(status, "CLOTURE");
  assert.equal(canTransition("DECLARATION", "PAIEMENT"), false);
  assert.equal(canTransition("CLOTURE", "RECHERCHE"), false);
  assert.equal(canChangeOutcome("EN_COURS", "CONCLUE"), true);
  assert.equal(canChangeOutcome("CONCLUE", "EN_COURS"), false);
  assert.equal(canChangeOutcome("EN_COURS", "LITIGIEUSE"), true);
});

test("parcours finance : commission sans taux par défaut, transitions fermées", () => {
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", baseAmount: 100000 }), null);
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", ratePercent: 5 }), null);
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", ratePercent: 5, baseAmount: 100000 }), 5000);
  assert.equal(commissionAmount({ type: "FORFAITAIRE" }), null);
  assert.ok(canTransitionCommission("PREVUE", "A_VALIDER"));
  assert.ok(canTransitionCommission("A_VALIDER", "VALIDEE"));
  assert.ok(canTransitionCommission("VALIDEE", "FACTUREE"));
  assert.ok(canTransitionCommission("FACTUREE", "ENCAISSEE"));
  assert.ok(canTransitionCommission("ENCAISSEE", "REVERSEE"));
  assert.equal(canTransitionCommission("PREVUE", "ENCAISSEE"), false);
  assert.equal(canTransitionCommission("ANNULEE", "PREVUE"), false);
});

test("indicateurs : prévisionnel, contractuel, facturé, encaissé séparés", () => {
  const indicators: any = computeBusinessIndicators({
    opportunities: [{ status: "NEGOCIATION", outcome: "EN_COURS", potentialAmount: 50000, potentialCurrency: "EUR", ownerKind: "OWNER" }],
    commissions: [
      { status: "PREVUE", type: "FORFAITAIRE", amount: 1000, currency: "EUR" },
      { status: "VALIDEE", type: "FORFAITAIRE", amount: 2000, currency: "EUR" },
    ],
    contracts: [{ status: "SIGNE", amount: 80000, currency: "EUR" }],
    invoices: [{ status: "EMISE", amountHt: 3000, currency: "EUR" }],
    payments: [
      { status: "ENCAISSE", direction: "ENCAISSEMENT", amount: 3000, currency: "EUR" },
      { status: "REVERSE", direction: "REVERSEMENT", amount: 500, currency: "EUR" },
    ],
  } as any);
  assert.equal(indicators.forecastCommissions.EUR, 1000);
  assert.equal(indicators.contractual.EUR, 82000);
  assert.equal(indicators.invoiced.EUR, 3000);
  assert.equal(indicators.collected.EUR, 3000);
  assert.equal(indicators.paidOut.EUR, 500);
  assert.equal(indicators.netCollected.EUR, 2500);
  assert.equal(indicators.counts.personal, 1);
});

test("matching expliqué et anti-doublons réseau", () => {
  const besoin = { id: "1", kind: "BESOIN", domain: "B", sector: "Agroalimentaire", country: "France", partnershipType: "DISTRIBUTION", keywords: ["huile"] };
  const offre = { id: "2", kind: "OFFRE", domain: "B", sector: "Agroalimentaire", country: "France", partnershipType: "DISTRIBUTION", keywords: ["huile"] };
  const score = scoreBusinessMatch(besoin as any, offre as any);
  assert.ok(score.eligible && score.score > 0 && score.reasons.length > 0);
  const same = scoreBusinessMatch(besoin as any, { ...besoin, id: "3" } as any);
  assert.equal(same.eligible, false);
  const duplicates = findCompanyDuplicates(
    { name: "Acme SAS", siren: "123456789" },
    [{ id: "c1", name: "ACME", siren: null }, { id: "c2", name: "Autre", siren: "123456789" }],
  );
  assert.equal(duplicates.length, 2);
});

test("cloisonnement : cockpit OWNER strict, apporteur et entreprise isolés", () => {
  const owner = read("app/espace/owner/apport-affaires/page.tsx");
  assert.match(owner, /user\.role !== "OWNER"/);
  const apporteur = read("app/espace/apporteur/page.tsx");
  assert.match(apporteur, /ownerUserId: user\.id, ownerKind: "EXTERNE"/);
  assert.match(apporteur, /user\.role === "ADMIN"/);
  const entreprise = read("app/espace/entreprise/apport-affaires/page.tsx");
  assert.match(entreprise, /OWNER.*ADMIN|ADMIN.*OWNER/);
});

test("guides utilisateur : 3 audiences raccordées, aucun tarif ni taux promis", () => {
  for (const audience of ["OWNER", "APPORTEUR", "ENTREPRISE"] as const) {
    const guide = POLE4_GUIDES[audience];
    assert.ok(guide.steps.length >= 5, audience);
    assert.ok(guide.guardrails.length >= 3, audience);
    assert.doesNotMatch(JSON.stringify(guide), /\d+\s?%|tarif de|prix de/i);
  }
  assert.match(read("app/espace/owner/apport-affaires/page.tsx"), /Pole4Guide audience="OWNER"/);
  assert.match(read("app/espace/apporteur/page.tsx"), /Pole4Guide audience="APPORTEUR"/);
  assert.match(read("app/espace/entreprise/apport-affaires/page.tsx"), /Pole4Guide audience="ENTREPRISE"/);
  for (const doc of ["docs/guide-pole4-owner.md", "docs/guide-pole4-apporteur.md", "docs/guide-pole4-entreprise.md"]) {
    assert.match(read(doc), /Garde-fous/, doc);
  }
});

test("critères de validation §16 : tous couverts, production OWNER explicite", () => {
  assert.equal(POLE4_VALIDATION_CRITERIA.length, 13);
  const last = POLE4_VALIDATION_CRITERIA[POLE4_VALIDATION_CRITERIA.length - 1];
  assert.match(last.criterion, /production/);
  assert.match(last.proof, /OWNER/);
  assert.match(read("docs/pole4-criteres-validation.md"), /migration production/);
});

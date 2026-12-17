import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { parseTechQualification, techStatusLabel } from "../lib/tech/client-request";

test("qualification absente : valeurs neutres, aucun engagement inventé", () => {
  assert.deepEqual(parseTechQualification(undefined), {
    budgetBand: "NON_DEFINI", timeline: "NON_DEFINI", audience: "NON_DEFINI",
    keyFeatures: null, existingTools: null,
  });
});

test("qualification valide en listes fermées, textes bornés", () => {
  const q = parseTechQualification({ budgetBand: "10K_30K", timeline: "1_3_MOIS", audience: "CLIENTS", keyFeatures: " Réservation ", existingTools: "CRM" });
  assert.equal(q?.budgetBand, "10K_30K");
  assert.equal(q?.keyFeatures, "Réservation");
});

test("qualification invalide rejetée fail-closed", () => {
  assert.equal(parseTechQualification({ budgetBand: "GRATUIT" }), null);
  assert.equal(parseTechQualification({ timeline: 42 }), null);
  assert.equal(parseTechQualification({ keyFeatures: "x".repeat(1001) }), null);
  assert.equal(parseTechQualification("texte"), null);
});

test("statuts client en français", () => {
  assert.equal(techStatusLabel("CDC_RECU"), "Besoin reçu, en analyse");
  assert.equal(techStatusLabel("DEVELOPPEMENT"), "Développement");
});

test("route demande : accès entreprise, notification OWNER, audit, aucune estimation exposée", () => {
  const route = fs.readFileSync("app/api/tech/client-requests/route.ts", "utf8");
  assert.match(route, /requireCompanyAccess/);
  assert.match(route, /parseTechQualification/);
  assert.match(route, /ownerNotification\.create/);
  assert.match(route, /TECH_CLIENT_REQUEST_SUBMITTED/);
  assert.doesNotMatch(route, /estimatedBudget|setupPrice/);
});

test("page entreprise : seules les propositions approuvées, sans chiffrage interne", () => {
  const page = fs.readFileSync("app/espace/entreprise/solutions-tech/page.tsx", "utf8");
  assert.match(page, /status: "APPROUVEE"/);
  assert.match(page, /sourceCompanyId/);
  assert.doesNotMatch(page, /estimate|conditions|decisionNote/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { statutOffreFr, prochaineActionDossier, propositionsPrepareesFromMatches } from "../lib/owner/dossier-processus";

const read = (p: string) => readFileSync(p, "utf8");

test("statuts offre en français, jamais le code brut", () => {
  assert.match(statutOffreFr("INTEGRATED_DRAFT"), /dossier créé/);
  assert.doesNotMatch(statutOffreFr("INTEGRATED_DRAFT"), /INTEGRATED_DRAFT/);
});

test("propositions préparées anonymisées : trois maximum, sans identité", () => {
  const props = propositionsPrepareesFromMatches([
    { candidateId: "c1", score: 80, matchedSkills: ["vente"], missingSkills: [] },
    { candidateId: "c2", score: 70, matchedSkills: [], missingSkills: ["anglais"] },
    { candidateId: "c3", score: 60, matchedSkills: [], missingSkills: [] },
    { candidateId: "c4", score: 50, matchedSkills: [], missingSkills: [] },
  ]);
  assert.equal(props.length, 3);
  assert.match(props[0].alias, /anonymisé/);
  assert.equal(props[0].etat, "A_VALIDER_OWNER");
});

test("zéro candidat : prochaine action = rebond recherche, pas valider un candidat absent", () => {
  const action = prochaineActionDossier({ presentations: 0, propositionsPreparees: 0, candidatsRapproches: 0 });
  assert.match(action, /relancer la recherche/);
  assert.doesNotMatch(action, /^Valider un candidat/);
  assert.match(prochaineActionDossier({ presentations: 0, propositionsPreparees: 2, candidatsRapproches: 2 }), /Valider une des 2/);
});

test("acceptation lance le rematching et le dossier est complet", () => {
  const integrate = read("app/api/owner/offres-vivier/[id]/integrate/route.ts");
  assert.match(integrate, /runDossierRematching/);
  const rematching = read("lib/owner/dossier-rematching.ts");
  assert.match(rematching, /matchCandidateToJob/);
  assert.match(rematching, /propositionsPreparees/);
  assert.match(rematching, /consentStatus: "AUTHORIZED"/);
  const dossier = read("app/espace/owner/offres-vivier/[id]/dossier/page.tsx");
  assert.match(dossier, /Que faire maintenant/);
  assert.match(dossier, /statutOffreFr/);
  assert.doesNotMatch(dossier, /statut offre \{offer\.status\}/);
  assert.match(dossier, /Propositions anonymisées préparées/);
  assert.match(dossier, /Offre et entreprise/);
  assert.match(dossier, /Relancer la recherche/);
});

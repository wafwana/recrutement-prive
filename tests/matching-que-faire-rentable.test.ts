import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync("app/espace/owner/matching/page.tsx", "utf8");
test("matching offre : que faire maintenant rentable, pas de cul-de-sac", () => {
  assert.match(page, /Que faire maintenant, concrètement et rentable/);
  assert.match(page, /Envoyer le candidat anonymisé/);
  assert.match(page, /Chercher des candidats adaptés \(rematching \+ sourcing élargi\)/);
  assert.match(page, /Préparer contrat et prix/);
  assert.match(page, /TrouvailleDecisionButtons/);
  assert.match(page, /best >= 50/);
});

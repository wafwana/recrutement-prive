import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("détail offre vivier : bandeau Que faire maintenant, actions directes, jamais impasse", () => {
  const page = read("app/espace/owner/offres-vivier/[id]/page.tsx");
  assert.match(page, /Que faire maintenant/);
  assert.match(page, /TrouvailleDecisionButtons kind="OFFER"/);
  assert.match(page, /Voir les propositions/);
  assert.match(page, /Suivre le dossier/);
  assert.match(page, /Retour au vivier/);
  assert.match(page, /id="propositions"/);
  assert.match(page, /EnvoyerCandidatAnonymise/);
  assert.match(page, /\{score\}\/100/);
  assert.match(page, /Aucun contact automatique/);
});

test("détail offre vivier : description nettoyée des entités HTML", () => {
  const page = read("app/espace/owner/offres-vivier/[id]/page.tsx");
  assert.match(page, /function cleanText/);
  assert.match(page, /cleanText\(offer\.description\)/);
  assert.match(page, /&amp;/);
  assert.match(page, /&nbsp;/);
});

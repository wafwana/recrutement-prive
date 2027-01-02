import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

test("pipeline offres : chaque compteur chiffré est un onglet vers ses fiches filtrées", () => {
  const s = read("app/espace/owner/offres-vivier/page.tsx");
  for (const status of ["DETECTED,A_QUALIFIER,QUALIFYING,INTEGRATING", "QUALIFIED", "MATCHING", "REJECTED", "INTEGRATED_DRAFT"]) {
    assert.match(s, new RegExp(status.replace(/,/g, ",")), status);
  }
  assert.match(s, /aria-label="Onglets des fiches offres"/);
  assert.match(s, /Voir les fiches →/);
  assert.match(s, /Onglet affiché ci-dessous/);
  assert.match(s, /id="fiches"/);
  assert.match(s, /fiche\(s\) affichée\(s\)/);
  assert.match(s, /statusFilters\.includes\(offer\.status\)/);
  // plus aucun compteur en simple div non cliquable
  assert.doesNotMatch(s, /<div key=\{String\(label\)\} className="bg-\[#111\] p-5">/);
});

test("sourcing offres : compteurs cliquables vers les fiches et les sources", () => {
  const s = read("app/espace/owner/sourcing/offres/page.tsx");
  assert.match(s, /href="#fiches-offres"/);
  assert.match(s, /id="fiches-offres"/);
  assert.match(s, /Voir les sources →/);
});

test("chaque ligne d'offre : Matcher, Proposer, Dossier, statuts français", () => {
  const s = read("app/espace/owner/offres-vivier/page.tsx");
  assert.match(s, /🎯 Matcher des candidats/);
  assert.match(s, /📨 Proposer un candidat/);
  assert.match(s, /📂 Dossier de l'offre/);
  assert.match(s, /Rentrée par Emery \(OWNER\)/);
  const lib = read("lib/offers/matching-status.ts");
  assert.match(lib, /Dossier créé — brouillon interne/);
  assert.doesNotMatch(lib, /label: status,/);
});

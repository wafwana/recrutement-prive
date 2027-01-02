import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lotPrioritaire, propositionAutoPrete, resumeObjectif, trierFilePrioritaire } from "../lib/owner/file-quotidienne";

const read = (p: string) => readFileSync(p, "utf8");
const now = new Date("2027-01-02T20:00:00+01:00");

test("file prioritaire : matchés d'abord, attente longue ensuite, lot de 10", () => {
  const items = [
    { id: "a", matchCount: 0, updatedAt: "2026-12-20T00:00:00Z" },
    { id: "b", matchCount: 3, updatedAt: "2027-01-02T00:00:00Z" },
    { id: "c", matchCount: 3, updatedAt: "2026-12-28T00:00:00Z" },
  ];
  assert.deepEqual(trierFilePrioritaire(items, now).map((i) => i.id), ["c", "b", "a"]);
  assert.equal(lotPrioritaire(items).length, 3);
  assert.equal(propositionAutoPrete(items[2], now), true);
  assert.equal(propositionAutoPrete(items[0], now), false);
  assert.match(resumeObjectif(3, 5).message, /10 contrats\/jour/);
  assert.match(resumeObjectif(10, 0).message, /atteint/);
});

test("page trouvailles : lot, cases, objectif, aperçu avant envoi", () => {
  const s = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(s, /File prioritaire du jour — objectif 10 contrats\/jour/);
  assert.match(s, /FileQuotidienneLot/);
  assert.match(s, /name="lot-offre"/);
  assert.match(s, /name="lot-profil"/);
  assert.match(s, /Priorité du jour #/);
  assert.match(s, /proposition automatiquement/);
  assert.match(s, /valider l'envoi/);
  const lot = read("components/owner/FileQuotidienneLot.tsx");
  assert.match(lot, /Accepter le lot prioritaire — 10 offres/);
  assert.match(lot, /Accepter les offres cochées/);
  assert.match(lot, /Aucun envoi automatique/);
});

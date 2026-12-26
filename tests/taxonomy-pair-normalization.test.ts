import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { normalizeTaxonomyPair } from "../lib/taxonomy/normalize-pair";

const rows = [
  { id: "services", code: "SERVICES", parentId: null },
  { id: "operations", code: "OPERATIONS", parentId: "services" },
  { id: "logistique", code: "LOGISTIQUE", parentId: null },
  { id: "supply", code: "SUPPLY_CHAIN", parentId: "logistique" },
  { id: "it", code: "IT", parentId: null },
  { id: "data", code: "DATA_IA", parentId: "it" },
];

test("capture OWNER : OPERATIONS + SUPPLY_CHAIN devient LOGISTIQUE / SUPPLY_CHAIN", () => {
  const pair = normalizeTaxonomyPair(rows, "OPERATIONS", "SUPPLY_CHAIN");
  assert.equal(pair.categoryCode, "LOGISTIQUE");
  assert.equal(pair.subCategoryCode, "SUPPLY_CHAIN");
  assert.equal(pair.categoryId, "logistique");
  assert.equal(pair.subCategoryId, "supply");
  assert.equal(pair.corrected, true);
});

test("paire déjà cohérente inchangée, catégorie seule promue, codes inconnus rejetés", () => {
  assert.deepEqual(normalizeTaxonomyPair(rows, "IT", "DATA_IA"), {
    categoryCode: "IT", subCategoryCode: "DATA_IA",
    categoryId: "it", subCategoryId: "data", corrected: false,
  });
  const promoted = normalizeTaxonomyPair(rows, "OPERATIONS", null);
  assert.equal(promoted.categoryCode, "SERVICES");
  assert.equal(promoted.subCategoryCode, "OPERATIONS");
  assert.equal(normalizeTaxonomyPair(rows, "INCONNU", "AUSSI_INCONNU").categoryCode, null);
  assert.equal(normalizeTaxonomyPair(rows, "IT", "INCONNU").subCategoryCode, null);
});

test("qualification et acceptation utilisent la même normalisation (anti-régression)", () => {
  const pipeline = readFileSync("lib/jobs/offer-pipeline.ts", "utf8");
  assert.match(pipeline, /normalizeTaxonomyPair\(taxonomy, categoryCode, subCategoryCode\)/);
  const integrate = readFileSync("app/api/owner/offres-vivier/[id]/integrate/route.ts", "utf8");
  assert.match(integrate, /normalizeTaxonomyPair/);
  assert.doesNotMatch(integrate, /La sous-catégorie ne correspond pas/);
  assert.match(integrate, /categoryCode: pair\.categoryCode/);
  // Deuxième capture : qualification non confirmée ne bloque plus l'OWNER.
  assert.doesNotMatch(integrate, /La qualification métier doit être confirmée/);
  assert.match(integrate, /metierAPreciser/);
  assert.match(integrate, /métier à préciser/);
  const buttons = readFileSync("components/owner/TrouvailleDecisionButtons.tsx", "utf8");
  assert.match(buttons, /En cours…/);
  assert.match(buttons, /role="alert"/);
  assert.match(buttons, /Ouvrir le dossier/);
});

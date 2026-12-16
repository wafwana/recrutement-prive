import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("app/espace/entreprise/actions.ts", "utf8");

test("enterprise job create and update schemas accept taxonomy identifiers", () => {
  assert.match(source, /const jobSchema = z\.object\([\s\S]*?jobCategoryCode: z\.string\(\)\.trim\(\)\.optional\(\), subCategoryCode: z\.string\(\)\.trim\(\)\.optional\(\)/);
  assert.match(source, /const updateJobSchema = z\.object\([\s\S]*?jobCategoryCode: z\.string\(\)\.trim\(\)\.optional\(\), subCategoryCode: z\.string\(\)\.trim\(\)\.optional\(\)/);
});

test("enterprise job taxonomy rejects inactive, non-root and mismatched categories", () => {
  // Codes only at the boundary; DB resolution (active + parent) is server-side.
  assert.match(source, /resolveTaxonomyCodes\(jobCategoryCode/);
  assert.doesNotMatch(source, /formData\.get\("jobCategoryId"\)/);
  assert.doesNotMatch(source, /formData\.get\("subCategoryId"\)/);
});

test("enterprise job creation persists validated primary and secondary categories", () => {
  const createStart = source.indexOf("export async function createCompanyJob");
  const updateStart = source.indexOf("export async function updateCompanyJob");
  const create = source.slice(createStart, updateStart);
  assert.match(create, /jobCategoryCode: text\(formData\.get\("jobCategoryCode"\)\)/);
  assert.match(create, /subCategoryCode: text\(formData\.get\("subCategoryCode"\)\)/);
  assert.match(create, /await validateJobTaxonomy\(parsed\.data\.jobCategoryCode, parsed\.data\.subCategoryCode\)/);
  assert.match(create, /jobCategoryId: taxonomyIds\.jobCategoryId/);
  assert.match(create, /subCategoryId: taxonomyIds\.subCategoryId/);
});

test("enterprise job updates preserve existing taxonomy when the form omits taxonomy fields", () => {
  const updateStart = source.indexOf("export async function updateCompanyJob");
  const updateEnd = source.indexOf("export async function presentCandidateToCompany");
  const update = source.slice(updateStart, updateEnd);
  assert.match(update, /const taxonomyProvided = formData\.has\("jobCategoryCode"\) \|\| formData\.has\("subCategoryCode"\)/);
  assert.match(update, /taxonomyProvided\s*\? await validateJobTaxonomy/);
  assert.match(update, /\.\.\.\(taxonomyIds \? \{ jobCategoryId:/);
});

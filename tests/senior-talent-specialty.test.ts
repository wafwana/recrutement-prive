import test from "node:test";
import assert from "node:assert/strict";
import { RP_TAXONOMY } from "../lib/taxonomy/rp-taxonomy";
import {
  buildSeniorTalentSearchTerms,
  getSeniorTalentSpecialtiesForProfession,
  SENIOR_TALENT_SPECIALTIES,
  SENIOR_TALENT_TRACKS,
} from "../lib/taxonomy/senior-talent-specialty";

test("senior talent is a cross-cutting specialty, not a duplicate sector taxonomy", () => {
  const sectors = new Set(RP_TAXONOMY.map((sector) => sector.code));
  const professions = new Set(RP_TAXONOMY.flatMap((sector) => sector.subcategories.map((item) => item.code)));
  for (const specialty of SENIOR_TALENT_SPECIALTIES) {
    assert.ok(specialty.sectorCodes.length > 0, specialty.code);
    assert.ok(specialty.professionCodes.length > 0, specialty.code);
    for (const code of specialty.sectorCodes) assert.ok(sectors.has(code), `Unknown sector ${code}`);
    for (const code of specialty.professionCodes) assert.ok(professions.has(code), `Unknown profession ${code}`);
  }
});

test("both selected tracks produce a combined search vocabulary", () => {
  const terms = buildSeniorTalentSearchTerms({ specialtyCodes: ["MENTORING_TRANSMISSION"], track: "BOTH" });
  assert.ok(terms.includes("mentor"));
  assert.ok(terms.includes("retraité actif"));
  assert.ok(terms.includes("professionnel expérimenté"));
});

test("track targeting is explicit and never inferred from age", () => {
  assert.deepEqual(SENIOR_TALENT_TRACKS.map((item) => item.code), ["EXPERIENCED_ACTIVE", "RETIRED_ACTIVE"]);
  assert.ok(!JSON.stringify(SENIOR_TALENT_SPECIALTIES).match(/age\s*[:=]|birth|dateOfBirth|yearOfBirth/i));
});

test("existing professions can receive cross-cutting senior specialty labels", () => {
  assert.ok(getSeniorTalentSpecialtiesForProfession("DIRECTION_GENERALE").some((item) => item.code === "EXECUTIVE_LEADERSHIP"));
  assert.ok(getSeniorTalentSpecialtiesForProfession("FORMATEUR_TECHNIQUE").some((item) => item.code === "MENTORING_TRANSMISSION"));
});

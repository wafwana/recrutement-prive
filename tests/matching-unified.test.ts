import test from "node:test";
import assert from "node:assert/strict";
import { matchCandidateToJob, MATCHING_DISPLAY_THRESHOLD, MATCHING_WEIGHTS } from "../lib/matching/candidate-job";
import { matchCandidateToJob as consultantMatch } from "../lib/matching";
import { estimateTravel, findCity } from "../lib/matching/geo-distance";
import { resolveSubCategoryCodes } from "../lib/matching/taxonomy-codes";
import { parseCandidateGeographyPreferences } from "../lib/matching/candidate-geography";

test("les pondérations documentées totalisent 100", () => {
  assert.equal(Object.values(MATCHING_WEIGHTS).reduce((sum, value) => sum + value, 0), 100);
});

test("une offre sans critères ne reçoit aucun point gratuit", () => {
  const result = matchCandidateToJob(
    { skills: ["Excel", "Management"], experienceYears: 10, headline: "Directeur", location: "Lille", country: "FR" },
    { title: null, description: null, requiredSkills: [], requiredExperienceYears: null, location: null, country: null },
  );
  assert.ok(result.score < MATCHING_DISPLAY_THRESHOLD, `score ${result.score} doit rester sous le seuil`);
  assert.equal(result.skillScore, 0);
  assert.equal(result.experienceScore, 0);
  assert.equal(result.categoryScore, 0);
  assert.ok(result.absentCriteria.length >= 4);
  assert.ok(result.reasons.join(" ").includes("ne rapporte aucun point"));
  assert.equal(result.criteriaCoverage, 0);
});

test("une offre avec seulement un intitulé reste sous le seuil par défaut", () => {
  const result = matchCandidateToJob(
    { skills: ["Excel"], experienceYears: 10, headline: "Directeur commercial", bio: "Directeur commercial expérimenté" },
    { title: "Directeur commercial", requiredSkills: [], requiredExperienceYears: null },
  );
  assert.ok(result.score < MATCHING_DISPLAY_THRESHOLD, `score ${result.score}`);
  assert.ok(result.criteriaCoverage <= MATCHING_WEIGHTS.context);
});

test("Java ne correspond jamais à JavaScript (fin des faux positifs par sous-chaîne)", () => {
  const result = matchCandidateToJob(
    { skills: ["JavaScript", "TypeScript"], experienceYears: 5 },
    { title: "Développeur", requiredSkills: ["Java"], requiredExperienceYears: 3 },
  );
  assert.equal(result.matchedSkills.length, 0);
  assert.deepEqual(result.missingSkills, ["Java"]);
  const exact = matchCandidateToJob(
    { skills: ["Java"], experienceYears: 5 },
    { title: "Développeur", requiredSkills: ["Java"], requiredExperienceYears: 3 },
  );
  assert.equal(exact.matchedSkills.length, 1);
});

test("synonymes métier et libellés multi-mots par tokens", () => {
  const result = matchCandidateToJob(
    { skills: ["Project management", "RH", "Gestion des jeux de casino"], experienceYears: 6 },
    { title: "Manager", requiredSkills: ["Gestion de projet", "Ressources humaines", "Gestion des jeux"], requiredExperienceYears: 4 },
  );
  assert.equal(result.matchedSkills.length, 3);
  assert.equal(result.missingSkills.length, 0);
});

test("niveau de compétence inférieur : crédit partiel expliqué", () => {
  const full = matchCandidateToJob(
    { skills: [{ name: "Excel", level: "expert" }], experienceYears: 5 },
    { title: "Analyste", requiredSkills: [{ name: "Excel", level: "expert" }], requiredExperienceYears: 2 },
  );
  const partial = matchCandidateToJob(
    { skills: [{ name: "Excel", level: "débutant" }], experienceYears: 5 },
    { title: "Analyste", requiredSkills: [{ name: "Excel", level: "expert" }], requiredExperienceYears: 2 },
  );
  assert.ok(partial.skillScore < full.skillScore);
  assert.equal(partial.criteriaDetails.find((c) => c.kind === "SKILL")?.status, "PARTIALLY_SATISFIED");
});

test("formation, langues, disponibilité et salaire sont intégrés quand les données existent", () => {
  const result = matchCandidateToJob(
    {
      skills: ["Excel"], experienceYears: 5,
      education: ["Master finance"], languages: ["Anglais courant", "Français natif"],
      availability: "immédiate", expectedSalaryMin: 45000, expectedSalaryMax: 55000,
    },
    {
      title: "Analyste", requiredSkills: ["Excel"], requiredExperienceYears: 3,
      requiredEducation: ["Master finance"], requiredLanguages: ["English"],
      startDate: "2027-01-01", salaryMin: 48000, salaryMax: 60000,
    },
  );
  assert.equal(result.breakdown.education, MATCHING_WEIGHTS.education);
  assert.equal(result.breakdown.languages, MATCHING_WEIGHTS.languages);
  assert.equal(result.breakdown.availabilitySalary, MATCHING_WEIGHTS.availabilitySalary);
  assert.ok(result.criteriaDetails.some((c) => c.kind === "EDUCATION" && c.status === "SATISFIED"));
  assert.ok(result.criteriaDetails.some((c) => c.kind === "LANGUAGE" && c.status === "SATISFIED"));
  assert.ok(result.criteriaDetails.some((c) => c.kind === "SALARY" && c.status === "SATISFIED"));
});

test("salaire sans recouvrement et langue manquante sont signalés, pas masqués", () => {
  const result = matchCandidateToJob(
    { skills: ["Excel"], experienceYears: 5, languages: ["Français"], expectedSalaryMin: 90000 },
    { title: "Analyste", requiredSkills: ["Excel"], requiredExperienceYears: 3, requiredLanguages: ["Allemand"], salaryMax: 50000 },
  );
  assert.equal(result.breakdown.languages, 0);
  assert.ok(result.risksAndReserves.some((r) => r.includes("Allemand")));
  assert.ok(result.risksAndReserves.some((r) => r.includes("salariales")));
});

test("rayon et temps de trajet réellement calculés entre villes connues", () => {
  const travel = estimateTravel("Lille, France", "Lens");
  assert.ok(travel);
  assert.ok(travel.estimatedRoadKm > 20 && travel.estimatedRoadKm < 60, `${travel.estimatedRoadKm} km`);
  assert.ok(travel.estimatedMinutes > 15 && travel.estimatedMinutes < 90);

  const preferences = parseCandidateGeographyPreferences([
    '__RP_GEO__:{"destinations":[],"workModes":[],"mobility":["LOCAL"],"travel":false,"radiusKm":50,"maxTravelMinutes":60,"relocation":"NO"}',
  ]);
  const near = matchCandidateToJob(
    { skills: ["Excel"], experienceYears: 5, location: "Lille", country: "FR", geographicPreferences: preferences },
    { title: "Analyste", requiredSkills: ["Excel"], requiredExperienceYears: 3, location: "Lens", country: "FR" },
  );
  assert.equal(near.mobility.withinRadius, true);
  assert.equal(near.mobility.withinTravelTime, true);
  assert.equal(near.breakdown.mobility, MATCHING_WEIGHTS.mobility);

  const far = matchCandidateToJob(
    { skills: ["Excel"], experienceYears: 5, location: "Lille", country: "FR", geographicPreferences: preferences },
    { title: "Analyste", requiredSkills: ["Excel"], requiredExperienceYears: 3, location: "Marseille", country: "FR" },
  );
  assert.equal(far.mobility.withinRadius, false);
  assert.equal(far.mobility.withinTravelTime, false);
  assert.equal(far.breakdown.mobility, 0);
  assert.ok(far.risksAndReserves.some((r) => r.includes("rayon déclaré")));
});

test("ville inconnue : distance non inventée, expliquée comme inconnue", () => {
  assert.equal(findCity("Village-sur-Rien"), null);
  assert.equal(estimateTravel("Village-sur-Rien", "Lille"), null);
  const preferences = parseCandidateGeographyPreferences([
    '__RP_GEO__:{"destinations":[],"workModes":[],"mobility":["LOCAL"],"travel":false,"radiusKm":50,"maxTravelMinutes":null,"relocation":"NO"}',
  ]);
  const result = matchCandidateToJob(
    { skills: ["Excel"], experienceYears: 5, location: "Village-sur-Rien", geographicPreferences: preferences },
    { title: "Analyste", requiredSkills: ["Excel"], requiredExperienceYears: 3, location: "Lille" },
  );
  assert.equal(result.mobility.travel, null);
  assert.equal(result.mobility.withinRadius, null);
  assert.ok(result.criteriaDetails.some((c) => c.criterion.includes("Rayon") && c.status === "UNKNOWN"));
});

test("les identifiants de sous-catégories sont résolus en codes taxonomie", () => {
  const categories = [
    { id: "cat-1", code: "FINANCE" },
    { id: "sub-1", code: "CONTROLE_DE_GESTION" },
  ];
  assert.deepEqual(resolveSubCategoryCodes(["sub-1", "inconnu"], categories), ["CONTROLE_DE_GESTION"]);
  assert.deepEqual(resolveSubCategoryCodes(null, categories), []);
  const result = matchCandidateToJob(
    { primaryCategoryCode: "FINANCE", subCategoryCodes: resolveSubCategoryCodes(["sub-1"], categories) },
    { categoryCode: "FINANCE", subCategoryCode: "CONTROLE_DE_GESTION" },
  );
  assert.equal(result.categoryMatchLevel, "EXACT_SUBCATEGORY");
});

test("l'adaptateur consultant délègue au moteur unique, sans logique divergente", () => {
  const candidate = { headline: "Analyste", bio: "Excel et budget", skills: ["Excel"], experienceYears: 5, location: "Lille", country: "FR" };
  const job = { title: "Analyste financier", description: "Budget", location: "Lille", requiredSkills: ["Excel", "SAP"], requiredExperienceYears: 3 };
  const unified = matchCandidateToJob(candidate, job);
  const consultant = consultantMatch(candidate, job);
  assert.equal(consultant.score, unified.score);
  assert.equal(consultant.skillMatches, 1);
  assert.equal(consultant.requiredSkills, 2);
  assert.deepEqual(consultant.reasons, unified.reasons);
});

test("correspondance partielle sous le seuil : écarts et raisons toujours fournis", () => {
  const result = matchCandidateToJob(
    { skills: ["Accueil"], experienceYears: 1, headline: "Assistant" },
    { title: "Directeur", requiredSkills: ["Management", "Budget", "Audit"], requiredExperienceYears: 10 },
  );
  assert.ok(result.score < MATCHING_DISPLAY_THRESHOLD);
  assert.equal(result.missingSkills.length, 3);
  assert.ok(result.reasons.length >= 4);
  assert.ok(result.risksAndReserves.length >= 3);
});

import test from "node:test";
import assert from "node:assert/strict";
import { RP_TAXONOMY } from "@/lib/taxonomy/rp-taxonomy";
import { buildProfessionRoot } from "@/lib/cv/folders";
import { classifyProactiveCandidate } from "@/lib/sourcing/proactive-classification";

test("Casino & gaming is a dedicated sector with the required initial professions", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "CASINOS_JEUX");
  assert.ok(sector, "CASINOS_JEUX sector must exist");
  const codes = new Set(sector.subcategories.map((item) => item.code));
  for (const code of [
    "CASINO_CROUPIER",
    "CASINO_CHEF_TABLE",
    "CASINO_INSPECTEUR_JEUX",
    "CASINO_RESPONSABLE_JEUX",
    "CASINO_TECHNICIEN_MACHINES",
    "CASINO_TECHNICIEN_JEUX_ELECTRONIQUES",
    "CASINO_TECHNICIEN_TABLES_ELECTRONIQUES",
    "CASINO_PARC_MACHINES",
    "CASINO_CAISSE_CHANGE",
    "CASINO_RESPONSABLE_CAISSE",
    "CASINO_ACCUEIL_VIP",
    "CASINO_SECURITE_SURVEILLANCE",
    "CASINO_CONFORMITE_KYC",
    "CASINO_HOSPITALITE",
    "CASINO_DIRECTION",
    "CASINO_IT_RESEAUX",
    "CASINO_MAINTENANCE_BATIMENT",
    "CASINO_FONCTIONS_SUPPORT",
  ]) assert.ok(codes.has(code), `Missing casino profession: ${code}`);
});

test("taxonomy category codes remain globally unique and casino dossiers use the existing folder builder", () => {
  const allCodes = RP_TAXONOMY.flatMap((sector) => [sector.code, ...sector.subcategories.map((item) => item.code)]);
  assert.equal(new Set(allCodes).size, allCodes.length, "Taxonomy codes must not duplicate existing categories");
  assert.equal(
    buildProfessionRoot("CASINOS_JEUX", "CASINO_CROUPIER"),
    "CANDIDATS/CASINOS_JEUX/CASINO_CROUPIER/DOSSIER_CANDIDAT",
  );
});

test("proactive classification requires evidence from headline or declared skills", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "CASINOS_JEUX");
  assert.ok(sector);
  const croupier = sector.subcategories.find((item) => item.code === "CASINO_CROUPIER");
  assert.ok(croupier);

  const titleMatch = classifyProactiveCandidate({
    sector,
    profession: croupier,
    headline: "Experienced Croupier",
    skills: [],
  });
  assert.equal(titleMatch.confidence, "HIGH");
  assert.equal(titleMatch.isClassified, true);
  assert.equal(titleMatch.targetProfession?.code, "CASINO_CROUPIER");

  const skillMatch = classifyProactiveCandidate({
    sector,
    profession: croupier,
    headline: "Casino operations",
    skills: ["Croupier"],
  });
  assert.equal(skillMatch.confidence, "MEDIUM");
  assert.equal(skillMatch.isClassified, true);

  const queryOnlyMatch = classifyProactiveCandidate({
    sector,
    profession: croupier,
    headline: "TypeScript engineer",
    skills: ["TypeScript"],
  });
  assert.equal(queryOnlyMatch.confidence, "LOW");
  assert.equal(queryOnlyMatch.isClassified, false);
  assert.equal(queryOnlyMatch.targetProfession, undefined);
});

test("sector-level search selects a specialty only when the public profile supports it", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "CASINOS_JEUX");
  assert.ok(sector);
  const result = classifyProactiveCandidate({
    sector,
    headline: "Technicien",
    skills: ["Technicien machines à sous"],
  });
  assert.equal(result.targetProfession?.code, "CASINO_TECHNICIEN_MACHINES");
  assert.equal(result.confidence, "MEDIUM");
  assert.equal(result.isClassified, true);
});


test("CV-backed proactive classification states that evidence came from the analyzed CV", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "CASINOS_JEUX");
  assert.ok(sector);
  const croupier = sector.subcategories.find((item) => item.code === "CASINO_CROUPIER");
  assert.ok(croupier);

  const result = classifyProactiveCandidate({
    sector,
    profession: croupier,
    headline: "Expérience professionnelle",
    skills: ["Croupier", "Gestion de table"],
    cvAnalyzed: true,
  });

  assert.equal(result.isClassified, true);
  assert.equal(result.confidence, "MEDIUM");
  assert.match(result.rationale, /CV analysé/);
});

test("education taxonomy covers teaching families, levels and subject specialities without breaking folder roots", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "EDUCATION");
  assert.ok(sector);
  const codes = new Set(sector.subcategories.map((item) => item.code));
  for (const code of ["ENSEIGNEMENT","PEDAGOGIE","FORMATION_PRO","ENSEIGNEMENT_SCOLAIRE","PROFESSEUR_ECOLES","INSTITUTEUR","ENSEIGNANT_MATERNELLE","ENSEIGNANT_PRIMAIRE","PROFESSEUR_COLLEGE","PROFESSEUR_LYCEE","ENSEIGNANT_SPECIALISE","ENSEIGNEMENT_SUPERIEUR","ENSEIGNANT_UNIVERSITAIRE","MAITRE_CONFERENCES","PROFESSEUR_UNIVERSITES","CHARGE_COURS","ENSEIGNANT_CHERCHEUR","PROF_GRANDE_ECOLE","ENSEIGNEMENT_TECHNIQUE","PROF_LYCEE_PRO","ENSEIGNANT_CFA","FORMATEUR_TECHNIQUE","FORMATEUR_APPRENTISSAGE","ENSEIGNANT_INFORMATIQUE","ENSEIGNEMENT_ADAPTE","ENSEIGNANT_ULIS","ENSEIGNANT_FLE","ENSEIGNANT_ADULTES","ENSEIGNEMENTS_ARTISTIQUES_SPORTIFS","PROFESSEUR_MUSIQUE","PROFESSEUR_DANSE","PROFESSEUR_ARTS_PLASTIQUES","PROFESSEUR_EPS","EDUCATEUR_SPORTIF","PROFESSEUR_MATHEMATIQUES","PROFESSEUR_FRANCAIS","PROFESSEUR_HISTOIRE_GEO","PROFESSEUR_PHYSIQUE_CHIMIE","PROFESSEUR_SVT_BIOLOGIE","PROFESSEUR_LANGUES","PROFESSEUR_ANGLAIS","PROFESSEUR_ECONOMIE_GESTION","PROFESSEUR_PHILOSOPHIE","PROFESSEUR_TECHNOLOGIE"]) {
    assert.ok(codes.has(code), `Missing education profession: ${code}`);
  }
  for (const profession of sector.subcategories) {
    for (const language of ["fr", "en", "es", "de", "it", "nl", "ar"]) {
      assert.ok(profession.name[language], `Missing ${language} label for ${profession.code}`);
    }
  }
  assert.equal(buildProfessionRoot("EDUCATION", "PROFESSEUR_MATHEMATIQUES"), "CANDIDATS/EDUCATION/PROFESSEUR_MATHEMATIQUES/DOSSIER_CANDIDAT");
});

test("education proactive classification recognizes a mathematics teacher from profile evidence", () => {
  const sector = RP_TAXONOMY.find((item) => item.code === "EDUCATION");
  assert.ok(sector);
  const profession = sector.subcategories.find((item) => item.code === "PROFESSEUR_MATHEMATIQUES");
  assert.ok(profession);
  const result = classifyProactiveCandidate({ sector, profession, headline: "Professeur de mathématiques au lycée", skills: ["Mathématiques", "Pédagogie"] });
  assert.equal(result.isClassified, true);
  assert.equal(result.confidence, "HIGH");
  assert.equal(result.targetProfession?.code, "PROFESSEUR_MATHEMATIQUES");
});

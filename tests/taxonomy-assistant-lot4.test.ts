import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import {
  PUBLIC_SECTOR_CODES,
  RP_TAXONOMY,
  TAXONOMY_LOCALES,
  getPublicSectors,
  getTaxonomyLabel,
  getTaxonomyOptions,
  isTaxonomySectorCode,
  validateTaxonomyCodeSelection,
} from "../lib/taxonomy/rp-taxonomy";
import {
  buildCandidateDossierAnswer,
  buildCompanyDossierAnswer,
  buildMinimizedProviderPayload,
  buildOperationsAnswer,
  detectAssistantDossierIntent,
  type CandidateDossierSnapshot,
} from "../lib/ai/assistant-dossier";

test("taxonomie source unique : 25 secteurs, 164 sous-catégories, 189 codes, 7 langues", () => {
  assert.equal(RP_TAXONOMY.length, 25);
  const subCount = RP_TAXONOMY.reduce((sum, sector) => sum + sector.subcategories.length, 0);
  assert.equal(subCount, 164);
  const codes = RP_TAXONOMY.flatMap((sector) => [sector.code, ...sector.subcategories.map((sub) => sub.code)]);
  assert.equal(codes.length, 189);
  assert.equal(new Set(codes).size, 189, "codes uniques");
  for (const sector of RP_TAXONOMY) {
    for (const locale of TAXONOMY_LOCALES) {
      assert.ok(sector.name[locale], `${sector.code} sans libellé ${locale}`);
      for (const sub of sector.subcategories) {
        assert.ok(sub.name[locale], `${sub.code} sans libellé ${locale}`);
      }
    }
  }
});

test("listes publiques cohérentes : mêmes codes accueil/offres, secteurs racines uniquement", () => {
  for (const code of PUBLIC_SECTOR_CODES) {
    assert.equal(isTaxonomySectorCode(code), true, `${code} doit être un secteur racine`);
  }
  assert.equal(isTaxonomySectorCode("AGRICULTURE"), false, "AGRICULTURE est une sous-catégorie, pas un secteur public");
  const home = fs.readFileSync("app/page.tsx", "utf8");
  const offers = fs.readFileSync("app/offres/page.tsx", "utf8");
  assert.match(home, /getPublicSectors\(locale\)/);
  assert.match(offers, /getPublicSectors\("fr"\)/);
  assert.doesNotMatch(home, /publicSectorCards = \[/, "plus de liste publique codée en dur sur l'accueil");
  assert.doesNotMatch(offers, /PUBLIC_SECTOR_CODES = \[/, "plus de liste publique codée en dur sur les offres");
  // HERO intact
  assert.match(home, /Le talent n’a pas de frontières\./);
});

test("libellés publics localisés dans les 7 langues, repli français explicite", () => {
  for (const locale of TAXONOMY_LOCALES) {
    const sectors = getPublicSectors(locale);
    assert.deepEqual(sectors.map((sector) => sector.code), [...PUBLIC_SECTOR_CODES]);
    for (const sector of sectors) {
      assert.ok(sector.name.length > 0);
      assert.ok(sector.positioning.length > 0);
      assert.ok(sector.subcategories.length > 0);
    }
  }
  assert.equal(getTaxonomyLabel({ fr: "Industrie", en: "Industry" }, "xx"), "Industrie");
  assert.equal(getPublicSectors("en")[0].name, "Industry");
});

test("options profils/espaces pro : codes uniquement, aucun identifiant DB", () => {
  const options = getTaxonomyOptions("fr");
  assert.equal(options.length, 25);
  const serialized = JSON.stringify(options);
  assert.doesNotMatch(serialized, /"id":/);
  assert.doesNotMatch(serialized, /parentId/);
  for (const surface of [
    "app/espace/candidat/ProfileForm.tsx",
    "app/espace/entreprise/CompanyDashboard.tsx",
  ]) {
    const source = fs.readFileSync(surface, "utf8");
    assert.doesNotMatch(source, /value=\{(cat|category|sub)\.id\}/, surface);
    assert.doesNotMatch(source, /name="(primaryCategoryId|subCategoryIds|jobCategoryId|subCategoryId)"/, surface);
  }
});

test("validation structurelle des sélections en codes", () => {
  assert.equal(validateTaxonomyCodeSelection("INDUSTRIE", ["PRODUCTION"]).ok, true);
  assert.equal(validateTaxonomyCodeSelection(null, ["PRODUCTION"]).ok, false);
  assert.equal(validateTaxonomyCodeSelection("INDUSTRIE", ["PRODUCTION", "PRODUCTION"]).ok, false);
  assert.equal(validateTaxonomyCodeSelection(null, []).ok, true);
});

const snapshot: CandidateDossierSnapshot = {
  exists: true,
  headlinePresent: true,
  bioPresent: false,
  locationPresent: true,
  skillsCount: 3,
  experienceYears: 8,
  sectorCode: "LOGISTIQUE",
  subCategoryCodes: ["SUPPLY_CHAIN"],
  hasCvDocument: true,
  documentsCount: 2,
  applicationsByStatus: { SUBMITTED: 1 },
  applicationJobs: [{ title: "Responsable logistique", status: "SUBMITTED", categoryCode: "LOGISTIQUE", subCategoryCode: null }],
};

test("assistant : intentions dossier au-delà de la navigation, par rôle", () => {
  assert.equal(detectAssistantDossierIntent("CANDIDAT", "Résume mon dossier"), "my_dossier");
  assert.equal(detectAssistantDossierIntent("CANDIDAT", "Comment corriger mon CV ?"), "cv_correction");
  assert.equal(detectAssistantDossierIntent("CANDIDAT", "Pourquoi ce matching ?"), "matching_explanation");
  assert.equal(detectAssistantDossierIntent("ENTREPRISE", "État de mes offres"), "my_dossier");
  assert.equal(detectAssistantDossierIntent("OWNER", "Combien de candidats et d'offres ?"), "operations_overview");
  assert.equal(detectAssistantDossierIntent("CANDIDAT", "Ouvrir le centre d'aide"), null);
});

test("assistant candidat : réponses fondées sur les données réelles, jamais inventées", () => {
  const summary = buildCandidateDossierAnswer("my_dossier", snapshot);
  assert.match(summary.answer, /LOGISTIQUE/);
  assert.match(summary.answer, /présentation synthétique/);
  const correction = buildCandidateDossierAnswer("cv_correction", snapshot);
  assert.match(correction.answer, /présentation synthétique/);
  assert.match(correction.answer, /je ne peux pas inventer/i);
  const matching = buildCandidateDossierAnswer("matching_explanation", snapshot);
  assert.match(matching.answer, /Responsable logistique/);
  assert.match(matching.answer, /Je n'invente aucun score/);
  assert.doesNotMatch(matching.answer, /\b\d{1,3}\s*%/);
  const missing = buildCandidateDossierAnswer("my_dossier", null);
  assert.match(missing.answer, /aucun dossier candidat/);
  assert.match(missing.answer, /rien affirmer/);
});

test("assistant entreprise et opérations : agrégats réels ou repli explicite", () => {
  const company = buildCompanyDossierAnswer("my_dossier", {
    exists: true,
    jobsByStatus: { OPEN: 2 },
    applicationsByStatus: { SUBMITTED: 5 },
    jobCategoryCodes: ["INDUSTRIE"],
  });
  assert.match(company.answer, /2 offre/);
  assert.match(company.answer, /INDUSTRIE/);
  assert.match(buildCompanyDossierAnswer("my_dossier", null).answer, /Aucune entreprise/);
  const ops = buildOperationsAnswer({ candidates: 10, companies: 3, openJobs: 4, applications: 7, cvIntakesPending: 1 });
  assert.match(ops.answer, /10 dossier/);
  assert.match(ops.answer, /aucune donnée personnelle/);
  assert.match(buildOperationsAnswer(null).answer, /aucun chiffre estimé/);
});

test("fournisseur externe : rien sans consentement, payload minimisé avec consentement", () => {
  assert.equal(buildMinimizedProviderPayload(snapshot, false), null);
  assert.equal(buildMinimizedProviderPayload(null, true), null);
  const payload = buildMinimizedProviderPayload(snapshot, true);
  assert.deepEqual(Object.keys(payload!).sort(), [
    "applicationsCount", "experienceYears", "sectorCode", "skillsCount", "subCategoryCodes",
  ]);
  const serialized = JSON.stringify(payload);
  assert.doesNotMatch(serialized, /Responsable logistique|@|headline|bio/i);
});

test("route assistant : dossier local, aucune donnée envoyée au fournisseur", () => {
  const route = fs.readFileSync("app/api/workspace-assistant/route.ts", "utf8");
  assert.match(route, /detectAssistantDossierIntent/);
  assert.match(route, /providerDataSent: false/);
  assert.match(route, /loadCandidateSnapshot\(actorId\)/);
  assert.match(route, /"REPORTING", "CANDIDATES_VIEW", "CANDIDATES_MANAGE"/);
});

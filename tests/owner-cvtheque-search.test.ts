import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  candidateDirectoryConditions,
  candidateDirectoryOrderBy,
  candidateMatchesMobility,
  candidateMatchesScanFilters,
  candidateMatchesSkills,
  DIRECTORY_MAX_SCAN,
  DIRECTORY_PAGE_SIZE,
  hasDirectoryFilters,
  needsDirectoryScan,
  parseCandidateDirectorySearch,
} from "../lib/owner/candidate-directory-search";
import { mergeCandidatePreferences } from "../lib/matching/candidate-geography";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("des paramètres vides donnent la recherche par défaut bornée", () => {
  const parsed = parseCandidateDirectorySearch({});
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.filters.tri, "recent");
  assert.equal(parsed.filters.page, 1);
  assert.equal(hasDirectoryFilters(parsed.filters), false);
  assert.equal(needsDirectoryScan(parsed.filters), false);
  assert.equal(DIRECTORY_PAGE_SIZE, 20);
  assert.ok(DIRECTORY_MAX_SCAN > 0);
});

test("le texte, le lieu et les compétences sont bornés", () => {
  const parsed = parseCandidateDirectorySearch({
    q: "x".repeat(500),
    lieu: "y".repeat(500),
    competences: "a,b,c,d,e,f,g",
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.filters.q.length, 80);
  assert.equal(parsed.filters.lieu.length, 80);
  assert.equal(parsed.filters.competences.length, 5);
});

test("un secteur inconnu est refusé fail-closed, sans repli non filtré", () => {
  const parsed = parseCandidateDirectorySearch({ secteur: "SECTEUR_INVENTE" });
  assert.equal(parsed.ok, false);
});

test("un identifiant brut de base passé comme secteur est refusé", () => {
  const parsed = parseCandidateDirectorySearch({ secteur: "clx1234567890abcdef" });
  assert.equal(parsed.ok, false);
});

test("une sous-catégorie sans secteur est refusée", () => {
  const parsed = parseCandidateDirectorySearch({ sousCategorie: "PRODUCTION" });
  assert.equal(parsed.ok, false);
});

test("une sous-catégorie d'un autre secteur est refusée", () => {
  const parsed = parseCandidateDirectorySearch({
    secteur: "INDUSTRIE",
    sousCategorie: "DEV_LOGICIEL",
  });
  assert.equal(parsed.ok, false);
});

test("un couple secteur / sous-catégorie valide est accepté en codes seuls", () => {
  const parsed = parseCandidateDirectorySearch({
    secteur: "INDUSTRIE",
    sousCategorie: "PRODUCTION",
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.filters.secteur, "INDUSTRIE");
  assert.equal(parsed.filters.sousCategorie, "PRODUCTION");
});

test("mobilité, mode, tri et page inconnus sont refusés", () => {
  assert.equal(parseCandidateDirectorySearch({ mobilite: "PARTOUT" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ mode: "BUREAU" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ tri: "score" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ page: "0" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ page: "-3" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ page: "abc" }).ok, false);
  assert.equal(parseCandidateDirectorySearch({ page: "99999" }).ok, false);
});

test("sans résolution serveur, le filtre secteur ne correspond à aucun candidat", () => {
  const parsed = parseCandidateDirectorySearch({ secteur: "INDUSTRIE", sousCategorie: "PRODUCTION" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const unresolved = candidateDirectoryConditions(parsed.filters, {
    primaryCategoryId: null,
    subCategoryId: null,
  });
  const serialized = JSON.stringify(unresolved);
  assert.match(serialized, /__introuvable__/);
  assert.doesNotMatch(serialized, /INDUSTRIE|PRODUCTION/);
});

test("les identifiants résolus restent internes aux conditions serveur", () => {
  const parsed = parseCandidateDirectorySearch({ secteur: "INDUSTRIE", sousCategorie: "PRODUCTION" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const conditions = candidateDirectoryConditions(parsed.filters, {
    primaryCategoryId: "id-secteur-interne",
    subCategoryId: "id-sous-categorie-interne",
  });
  assert.deepEqual(conditions, [
    { candidat: { is: { primaryCategoryId: "id-secteur-interne" } } },
    { candidat: { is: { subCategoryIds: { array_contains: "id-sous-categorie-interne" } } } },
  ]);
});

test("texte et lieu produisent des conditions insensibles à la casse", () => {
  const parsed = parseCandidateDirectorySearch({ q: "Directeur", lieu: "Lille" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const serialized = JSON.stringify(
    candidateDirectoryConditions(parsed.filters, { primaryCategoryId: null, subCategoryId: null }),
  );
  assert.match(serialized, /"contains":"Directeur","mode":"insensitive"/);
  assert.match(serialized, /"contains":"Lille","mode":"insensitive"/);
});

test("les tris sont fermés et stables", () => {
  assert.deepEqual(candidateDirectoryOrderBy("recent"), [{ createdAt: "desc" }]);
  assert.deepEqual(candidateDirectoryOrderBy("ancien"), [{ createdAt: "asc" }]);
  assert.deepEqual(candidateDirectoryOrderBy("nom"), [
    { name: { sort: "asc", nulls: "last" } },
    { createdAt: "desc" },
  ]);
  assert.deepEqual(candidateDirectoryOrderBy("experience"), [
    { candidat: { experienceYears: { sort: "desc", nulls: "last" } } },
    { createdAt: "desc" },
  ]);
});

test("les compétences exigent chaque terme, accents et casse ignorés", () => {
  assert.equal(candidateMatchesSkills(["Lean Manufacturing", "SAP"], ["lean", "sap"]), true);
  assert.equal(candidateMatchesSkills(["Gestion de projet"], ["gestion de projet"]), true);
  assert.equal(candidateMatchesSkills(["Compétence clé"], ["competence"]), true);
  assert.equal(candidateMatchesSkills(["Lean"], ["lean", "sap"]), false);
  assert.equal(candidateMatchesSkills(null, ["lean"]), false);
  assert.equal(candidateMatchesSkills("Lean", ["lean"]), false);
  assert.equal(candidateMatchesSkills(null, []), true);
});

test("la mobilité ne correspond qu'aux préférences déclarées", () => {
  const declared = mergeCandidatePreferences([], {
    destinations: ["Lille"],
    workModes: ["HYBRID"],
    mobility: ["NATIONAL"],
    travel: false,
    radiusKm: null,
    maxTravelMinutes: null,
    relocation: "NO",
  });
  assert.equal(candidateMatchesMobility(declared, "NATIONAL", "HYBRID"), true);
  assert.equal(candidateMatchesMobility(declared, "INTERNATIONAL", null), false);
  assert.equal(candidateMatchesMobility(declared, null, "REMOTE"), false);
  assert.equal(candidateMatchesMobility([], "LOCAL", null), false);
  assert.equal(candidateMatchesMobility(null, null, "REMOTE"), false);
  assert.equal(candidateMatchesMobility(null, null, null), true);
});

test("un profil absent ne correspond jamais aux filtres Json", () => {
  const parsed = parseCandidateDirectorySearch({ competences: "lean" });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(needsDirectoryScan(parsed.filters), true);
  assert.equal(candidateMatchesScanFilters(null, parsed.filters), false);
  assert.equal(
    candidateMatchesScanFilters({ skills: ["Lean"], preferences: [] }, parsed.filters),
    true,
  );
});

test("la page conserve les permissions existantes et refuse avant toute recherche", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /const canViewCandidates = isOwner \|\| role === "ADMIN" && await hasPermission\(userId, role, "CANDIDATES_VIEW"\)/);
  assert.match(page, /const canManageCandidates = isOwner \|\| role === "ADMIN" && await hasPermission\(userId, role, "CANDIDATES_MANAGE"\)/);
  assert.match(page, /if \(!canViewCandidates && !canManageCandidates\) redirect\("\/espace"\)/);
  assert.ok(
    page.indexOf('redirect("/espace")') < page.indexOf("parseCandidateDirectorySearch(params)"),
    "le refus d'accès précède l'analyse des filtres",
  );
  assert.match(page, /hasPermission\(userId, role, "DOCUMENTS_VIEW"\)/);
  assert.match(page, /documents: canViewDocuments/);
  // Archives réservées à l'OWNER, comme avant ce lot.
  assert.match(page, /const selectedStatus = isOwner && params\.status === "ARCHIVED" \? "ARCHIVED" : "ACTIVE"/);
});

test("la page résout les codes côté serveur et ne rend aucun identifiant résolu", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /resolveTaxonomyCodes\(/);
  assert.match(page, /getTaxonomyOptions\("fr"\)/);
  const rendered = page.slice(page.indexOf("return ("));
  assert.doesNotMatch(rendered, /primaryCategoryId|subCategoryIds|resolvedPrimaryCategoryId|resolvedSubCategoryId/);
  assert.doesNotMatch(page, /value=\{sector\.id\}|value=\{sub\.id\}/);
  assert.match(page, /value=\{sector\.code\}/);
  assert.match(page, /value=\{sub\.code\}/);
  // Filtre invalide : aucun candidat affiché, pas de requête élargie.
  assert.match(page, /if \(!searchError\) \{/);
  assert.match(page, /role="alert"/);
});

test("la page borne la liste : pagination, analyse plafonnée, états vides distincts", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /take: DIRECTORY_PAGE_SIZE/);
  assert.match(page, /skip: \(filters\.page - 1\) \* DIRECTORY_PAGE_SIZE/);
  assert.match(page, /take: DIRECTORY_MAX_SCAN \+ 1/);
  assert.match(page, /prisma\.user\.count\(\{ where \}\)/);
  assert.match(page, /Aucun candidat ne correspond à ces filtres/);
  assert.match(page, /aria-label="Pagination des candidats"/);
  assert.match(page, /aria-live="polite"/);
  assert.doesNotMatch(page, /cvUrl|storageUrl|documentUrl/);
});

test("aucune action de proposition ni accès CV n'est recréé dans l'annuaire", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.doesNotMatch(page, /propose_anonymized|propose_full|connect_matchmaking/);
  assert.match(page, /\/api\/candidats\/documents\/\$\{doc\.id\}/);
});

import type { Prisma } from "@prisma/client";
import { parseCandidateGeographyPreferences } from "@/lib/matching/candidate-geography";
import { findTaxonomySector, findTaxonomySubcategory } from "@/lib/taxonomy/rp-taxonomy";

/**
 * Recherche / filtres de l'annuaire candidats OWNER (CVthèque).
 *
 * Principes :
 * - les formulaires n'échangent que des codes taxonomiques publics ; la
 *   résolution code -> identifiant interne reste serveur
 *   (lib/taxonomy/resolve.ts) et les identifiants résolus ne sont jamais
 *   rendus dans la page ;
 * - tout filtre invalide (code inconnu, sous-catégorie sans secteur ou
 *   rattachée à un autre secteur, énumération inconnue) est fail-closed :
 *   aucun résultat, jamais un repli sur la liste non filtrée ;
 * - les entrées texte sont bornées en longueur et en nombre ;
 * - ce module ne décide d'aucune permission : la page applique le modèle
 *   existant (OWNER, ou ADMIN avec CANDIDATES_VIEW / CANDIDATES_MANAGE,
 *   DOCUMENTS_VIEW pour les documents) avant tout appel.
 */

export const DIRECTORY_PAGE_SIZE = 20;
/** Plafond d'analyse pour les filtres Json (compétences, mobilité). */
export const DIRECTORY_MAX_SCAN = 1000;

const MAX_TEXT_LENGTH = 80;
const MAX_SKILL_TERMS = 5;
const MAX_SKILL_TERM_LENGTH = 40;
const MAX_PAGE = 1000;

export const DIRECTORY_MOBILITY_VALUES = ["LOCAL", "NATIONAL", "INTERNATIONAL", "RELOCATION"] as const;
export type DirectoryMobility = (typeof DIRECTORY_MOBILITY_VALUES)[number];

export const DIRECTORY_WORK_MODE_VALUES = ["ONSITE", "HYBRID", "REMOTE"] as const;
export type DirectoryWorkMode = (typeof DIRECTORY_WORK_MODE_VALUES)[number];

export const DIRECTORY_SORT_VALUES = ["recent", "ancien", "nom", "experience"] as const;
export type DirectorySort = (typeof DIRECTORY_SORT_VALUES)[number];

export type CandidateDirectoryFilters = {
  q: string;
  secteur: string | null;
  sousCategorie: string | null;
  competences: string[];
  lieu: string;
  mobilite: DirectoryMobility | null;
  mode: DirectoryWorkMode | null;
  tri: DirectorySort;
  page: number;
};

export type ParsedDirectorySearch =
  | { ok: true; filters: CandidateDirectoryFilters }
  | { ok: false; error: string; filters: CandidateDirectoryFilters };

const boundedText = (value: string | undefined, max: number) =>
  (value ?? "").trim().slice(0, max);

function parseSkillTerms(value: string | undefined): string[] {
  return [...new Set(
    (value ?? "")
      .split(",")
      .map((term) => term.trim().slice(0, MAX_SKILL_TERM_LENGTH))
      .filter(Boolean),
  )].slice(0, MAX_SKILL_TERMS);
}

export function parseCandidateDirectorySearch(
  raw: Record<string, string | undefined>,
): ParsedDirectorySearch {
  const filters: CandidateDirectoryFilters = {
    q: boundedText(raw.q, MAX_TEXT_LENGTH),
    secteur: boundedText(raw.secteur, MAX_TEXT_LENGTH) || null,
    sousCategorie: boundedText(raw.sousCategorie, MAX_TEXT_LENGTH) || null,
    competences: parseSkillTerms(raw.competences),
    lieu: boundedText(raw.lieu, MAX_TEXT_LENGTH),
    mobilite: null,
    mode: null,
    tri: "recent",
    page: 1,
  };

  if (raw.mobilite) {
    if (!(DIRECTORY_MOBILITY_VALUES as readonly string[]).includes(raw.mobilite)) {
      return { ok: false, error: "Le filtre de mobilité sélectionné est invalide.", filters };
    }
    filters.mobilite = raw.mobilite as DirectoryMobility;
  }
  if (raw.mode) {
    if (!(DIRECTORY_WORK_MODE_VALUES as readonly string[]).includes(raw.mode)) {
      return { ok: false, error: "Le filtre de mode de travail sélectionné est invalide.", filters };
    }
    filters.mode = raw.mode as DirectoryWorkMode;
  }
  if (raw.tri) {
    if (!(DIRECTORY_SORT_VALUES as readonly string[]).includes(raw.tri)) {
      return { ok: false, error: "Le tri sélectionné est invalide.", filters };
    }
    filters.tri = raw.tri as DirectorySort;
  }
  if (raw.page) {
    const page = Number(raw.page);
    if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
      return { ok: false, error: "Le numéro de page demandé est invalide.", filters };
    }
    filters.page = page;
  }
  if (filters.secteur && !findTaxonomySector(filters.secteur)) {
    return { ok: false, error: "Le secteur sélectionné est invalide.", filters };
  }
  if (filters.sousCategorie && !filters.secteur) {
    return {
      ok: false,
      error: "Sélectionner une sous-catégorie requiert un secteur.",
      filters,
    };
  }
  if (
    filters.sousCategorie &&
    !findTaxonomySubcategory(filters.secteur, filters.sousCategorie)
  ) {
    return {
      ok: false,
      error: "La sous-catégorie sélectionnée n'appartient pas au secteur choisi.",
      filters,
    };
  }
  return { ok: true, filters };
}

export function hasDirectoryFilters(filters: CandidateDirectoryFilters): boolean {
  return Boolean(
    filters.q ||
      filters.secteur ||
      filters.sousCategorie ||
      filters.competences.length > 0 ||
      filters.lieu ||
      filters.mobilite ||
      filters.mode,
  );
}

/** Filtres évalués en mémoire (colonnes Json sans index texte). */
export function needsDirectoryScan(filters: CandidateDirectoryFilters): boolean {
  return filters.competences.length > 0 || Boolean(filters.mobilite) || Boolean(filters.mode);
}

export type ResolvedDirectoryTaxonomy = {
  primaryCategoryId: string | null;
  subCategoryId: string | null;
};

/**
 * Conditions relationnelles à combiner (AND) avec le périmètre de base de
 * l'annuaire (statut, rôle, dossier OWNER). Les identifiants résolus sont
 * internes : ils n'apparaissent que dans la requête serveur.
 */
export function candidateDirectoryConditions(
  filters: CandidateDirectoryFilters,
  resolved: ResolvedDirectoryTaxonomy,
): Prisma.UserWhereInput[] {
  const conditions: Prisma.UserWhereInput[] = [];
  if (filters.q) {
    conditions.push({
      OR: [
        { name: { contains: filters.q, mode: "insensitive" } },
        { email: { contains: filters.q, mode: "insensitive" } },
        { candidat: { is: { headline: { contains: filters.q, mode: "insensitive" } } } },
        { candidat: { is: { location: { contains: filters.q, mode: "insensitive" } } } },
        { candidat: { is: { country: { contains: filters.q, mode: "insensitive" } } } },
      ],
    });
  }
  if (filters.lieu) {
    conditions.push({
      candidat: {
        is: {
          OR: [
            { location: { contains: filters.lieu, mode: "insensitive" } },
            { country: { contains: filters.lieu, mode: "insensitive" } },
          ],
        },
      },
    });
  }
  if (filters.secteur) {
    // Résolution serveur obligatoire : sans identifiant résolu, aucun
    // candidat ne correspond (fail-closed, jamais de liste élargie).
    conditions.push({
      candidat: { is: { primaryCategoryId: resolved.primaryCategoryId ?? "__introuvable__" } },
    });
  }
  if (filters.sousCategorie) {
    conditions.push({
      candidat: {
        is: { subCategoryIds: { array_contains: resolved.subCategoryId ?? "__introuvable__" } },
      },
    });
  }
  return conditions;
}

export function candidateDirectoryOrderBy(
  tri: DirectorySort,
): Prisma.UserOrderByWithRelationInput[] {
  switch (tri) {
    case "ancien":
      return [{ createdAt: "asc" }];
    case "nom":
      return [{ name: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }];
    case "experience":
      return [
        { candidat: { experienceYears: { sort: "desc", nulls: "last" } } },
        { createdAt: "desc" },
      ];
    case "recent":
    default:
      return [{ createdAt: "desc" }];
  }
}

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Chaque compétence demandée doit correspondre à une compétence déclarée. */
export function candidateMatchesSkills(skills: unknown, terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  if (!Array.isArray(skills)) return false;
  const declared = skills
    .filter((skill): skill is string => typeof skill === "string")
    .map(normalize)
    .filter(Boolean);
  return terms.every((term) => {
    const wanted = normalize(term);
    return wanted.length > 0 && declared.some((skill) => skill.includes(wanted));
  });
}

/**
 * Mobilité / mode de travail déclarés dans les préférences géographiques
 * existantes du candidat. Aucune préférence déclarée = pas de correspondance
 * (jamais d'invention de disponibilité ou de mobilité).
 */
export function candidateMatchesMobility(
  preferences: unknown,
  mobilite: DirectoryMobility | null,
  mode: DirectoryWorkMode | null,
): boolean {
  if (!mobilite && !mode) return true;
  const geography = parseCandidateGeographyPreferences(preferences);
  if (mobilite && !geography.mobility.includes(mobilite)) return false;
  if (mode && !geography.workModes.includes(mode)) return false;
  return true;
}

export function candidateMatchesScanFilters(
  profile: { skills: unknown; preferences: unknown } | null | undefined,
  filters: CandidateDirectoryFilters,
): boolean {
  if (!needsDirectoryScan(filters)) return true;
  if (!profile) return false;
  return (
    candidateMatchesSkills(profile.skills, filters.competences) &&
    candidateMatchesMobility(profile.preferences, filters.mobilite, filters.mode)
  );
}

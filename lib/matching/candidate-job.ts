import { candidateMatchesJobGeography, type CandidateGeographyPreferences } from "./candidate-geography";
import { estimateTravel, type TravelEstimate } from "./geo-distance";

/**
 * Moteur de matching unique et explicable (Pôle 1).
 *
 * Pondérations documentées, total 100 points, aucun point gratuit :
 * - compétences requises : 42
 * - expérience : 18
 * - catégorie / sous-catégorie métier : 15 (exacte) ou 8 (parent)
 * - contexte et responsabilités du poste : 10
 * - formation : 4
 * - langues : 4
 * - mobilité géographique (destinations, rayon, temps de trajet) : 4
 * - disponibilité et salaire : 3
 *
 * Un critère absent de l'offre n'est ni récompensé ni pénalisé comme un écart :
 * il rapporte 0 point, est listé dans `absentCriteria` et expliqué comme
 * « non évalué ». Une offre sans aucun critère obtient donc un score neutre
 * bas (0 à quelques points de contexte), jamais au-dessus du seuil
 * d'affichage par défaut. `criteriaCoverage` indique la part des points
 * réellement évaluables, pour distinguer un score faible d'un score inconnu.
 */

export const MATCHING_WEIGHTS = {
  skills: 42,
  experience: 18,
  category: 15,
  context: 10,
  education: 4,
  languages: 4,
  mobility: 4,
  availabilitySalary: 3,
} as const;

export const MATCHING_DISPLAY_THRESHOLD = 25;

export type MatchingCandidate = {
  geographicPreferences?: CandidateGeographyPreferences;
  skills?: unknown;
  experienceYears?: number | null;
  headline?: string | null;
  bio?: string | null;
  location?: string | null;
  country?: string | null;
  primaryCategoryCode?: string | null;
  subCategoryCodes?: unknown;
  education?: unknown;
  certifications?: unknown;
  languages?: unknown;
  availability?: string | null;
  expectedSalaryMin?: number | null;
  expectedSalaryMax?: number | null;
};

export type MatchingJob = {
  requiredSkills?: unknown;
  requiredExperienceYears?: number | null;
  title?: string | null;
  description?: string | null;
  location?: string | null;
  country?: string | null;
  categoryCode?: string | null;
  subCategoryCode?: string | null;
  requiredEducation?: unknown;
  requiredLanguages?: unknown;
  responsibilities?: unknown;
  workMode?: string | null;
  startDate?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
};

export type CriterionDetail = {
  criterion: string;
  kind: "SKILL" | "EXPERIENCE" | "CATEGORY" | "LOCATION" | "EDUCATION" | "LANGUAGE" | "AVAILABILITY" | "SALARY" | "CONTEXT";
  status: "SATISFIED" | "PARTIALLY_SATISFIED" | "MISSING" | "UNKNOWN";
  evidence: string | null;
};

export type MatchingBreakdown = {
  skills: number;
  experience: number;
  category: number;
  context: number;
  education: number;
  languages: number;
  mobility: number;
  availabilitySalary: number;
};

export type MatchingResult = {
  score: number;
  skillScore: number;
  experienceScore: number;
  contextScore: number;
  categoryScore: number;
  breakdown: MatchingBreakdown;
  weights: typeof MATCHING_WEIGHTS;
  /** Part des 100 points couverte par des critères présents sur l'offre (0-100). */
  criteriaCoverage: number;
  /** Critères absents de l'offre : non évalués, jamais récompensés. */
  absentCriteria: string[];
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
  categoryMatchLevel: "EXACT_SUBCATEGORY" | "PARENT_CATEGORY" | "NONE";
  countryFit: "SAME_COUNTRY" | "FRANCE_SWITZERLAND_CROSS_BORDER" | "OTHER_CROSS_BORDER" | "UNKNOWN";
  mobility: {
    geographicFit: boolean | null;
    travel: TravelEstimate | null;
    radiusKm: number | null;
    maxTravelMinutes: number | null;
    withinRadius: boolean | null;
    withinTravelTime: boolean | null;
  };
  criteriaDetails: CriterionDetail[];
  evidenceProofs: string[];
  strengths: string[];
  risksAndReserves: string[];
  calculatedAt: string;
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const STOP_WORDS = new Set([
  "de", "du", "des", "la", "le", "les", "et", "en", "au", "aux", "un", "une",
  "pour", "avec", "dans", "sur", "par", "the", "and", "of", "to", "in", "a",
]);

function tokens(value: string): string[] {
  return normalize(value)
    .split(/[^a-z0-9+#.]+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ""))
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

/** Synonymes métier FR/EN : formes équivalentes, jamais de sous-chaîne. */
const SKILL_SYNONYMS: Record<string, string[]> = {
  "gestion de projet": ["project management", "pilotage de projet", "conduite de projet"],
  "ressources humaines": ["rh", "human resources", "hr"],
  "comptabilite": ["accounting", "compta"],
  "controle de gestion": ["management control", "controlling"],
  "developpement commercial": ["business development", "bizdev"],
  "relation client": ["customer relationship", "relation clients", "service client", "customer service"],
  "chaine logistique": ["supply chain", "logistique"],
  "qualite": ["quality", "assurance qualite", "qa"],
  "securite": ["security", "surete"],
  "management": ["encadrement", "management d equipe", "team management"],
  "vente": ["sales", "commercial"],
  "achat": ["achats", "purchasing", "procurement"],
  "production": ["manufacturing", "fabrication"],
  "maintenance": ["entretien technique"],
  "informatique": ["it", "systemes d information"],
  "developpement logiciel": ["software development", "programmation"],
  "base de donnees": ["database", "bdd", "sql"],
  "anglais": ["english"],
  "francais": ["french"],
  "allemand": ["german", "deutsch"],
  "espagnol": ["spanish"],
  "italien": ["italian"],
  "neerlandais": ["dutch", "flamand"],
};

const SYNONYM_INDEX = new Map<string, string>();
for (const [canonical, aliases] of Object.entries(SKILL_SYNONYMS)) {
  SYNONYM_INDEX.set(canonical, canonical);
  for (const alias of aliases) SYNONYM_INDEX.set(alias, canonical);
}

const LEVEL_TOKENS = new Set([
  "debutant", "junior", "basic", "notion", "notions", "intermediaire",
  "confirme", "avance", "advanced", "expert", "senior", "courant",
  "fluent", "bilingue", "native", "natif", "a1", "a2", "b1", "b2", "c1", "c2",
]);

function canonicalSkill(value: string): string {
  const normalized = normalize(value).replace(/\s+/g, " ").trim();
  const direct = SYNONYM_INDEX.get(normalized);
  if (direct) return direct;
  // « Anglais courant », « Excel expert » : le niveau est extrait séparément,
  // le libellé canonique ne conserve que la compétence elle-même.
  const withoutLevel = normalized.split(" ").filter((token) => !LEVEL_TOKENS.has(token)).join(" ");
  if (withoutLevel && withoutLevel !== normalized) return SYNONYM_INDEX.get(withoutLevel) ?? withoutLevel;
  return normalized;
}

type SkillEntry = { raw: string; canonical: string; level: number | null };

const LEVEL_WORDS: Record<string, number> = {
  debutant: 1, junior: 1, basic: 1, notion: 1, notions: 1,
  intermediaire: 2, confirme: 3, avance: 3, advanced: 3,
  expert: 4, senior: 4, courant: 3, fluent: 3, bilingue: 4, native: 4, natif: 4,
};

function parseLevel(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(1, Math.min(4, Math.round(value)));
  if (typeof value === "string") {
    const normalized = normalize(value);
    for (const [word, level] of Object.entries(LEVEL_WORDS)) {
      if (new RegExp(`(^|[^a-z])${word}([^a-z]|$)`).test(normalized)) return level;
    }
    const cefr = normalized.match(/\b(a1|a2|b1|b2|c1|c2)\b/);
    if (cefr) return { a1: 1, a2: 1, b1: 2, b2: 3, c1: 4, c2: 4 }[cefr[1]] ?? null;
  }
  return null;
}

function toSkillEntries(value: unknown): SkillEntry[] {
  const entries: SkillEntry[] = [];
  const push = (raw: string, level: number | null) => {
    const trimmed = raw.trim();
    if (trimmed) entries.push({ raw: trimmed, canonical: canonicalSkill(trimmed), level });
  };
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string") push(item, parseLevel(item));
      else if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const name = record.name ?? record.label ?? record.skill ?? record.title;
        if (typeof name === "string") push(name, parseLevel(record.level ?? record.niveau ?? name));
      }
    }
  } else if (typeof value === "string") {
    for (const part of value.split(/[,;\n|]/)) push(part, parseLevel(part));
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) if (typeof item === "string") push(item, parseLevel(item));
  }
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.canonical)) return false;
    seen.add(entry.canonical);
    return true;
  });
}

function toRawList(value: unknown): string[] {
  return toSkillEntries(value).map((entry) => entry.raw);
}

function toCodes(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string").map(normalize).filter(Boolean);
  if (typeof value === "string") return value.split(/[,;\n|]/).map(normalize).filter(Boolean);
  return [];
}

/**
 * Correspondance de compétence par tokens : égalité canonique (synonymes
 * inclus) ou inclusion de tous les tokens significatifs d'un libellé
 * multi-mots dans l'autre. Un token unique ne correspond qu'à lui-même :
 * « Java » ne correspond jamais à « JavaScript ».
 */
function skillMatches(required: SkillEntry, candidate: SkillEntry): boolean {
  if (required.canonical === candidate.canonical) return true;
  const requiredTokens = tokens(required.canonical);
  const candidateTokens = tokens(candidate.canonical);
  if (requiredTokens.length === 0 || candidateTokens.length === 0) return false;
  if (requiredTokens.length === 1 || candidateTokens.length === 1) return false;
  const candidateSet = new Set(candidateTokens);
  const requiredSet = new Set(requiredTokens);
  return requiredTokens.every((token) => candidateSet.has(token)) || candidateTokens.every((token) => requiredSet.has(token));
}

function countryFromLocation(value: string | null | undefined): string | null {
  if (!value) return null;
  const parts = value.split(/[,|]/).map((part) => part.trim()).filter(Boolean);
  for (const part of parts.reverse()) {
    const normalized = normalizeCountry(part);
    if (normalized === "FR" || normalized === "CH") return normalized;
  }
  return null;
}

function normalizeCountry(value: string | null | undefined): string | null {
  if (!value) return null;
  const country = normalize(value).replace(/[^a-z]/g, "");
  if (["france", "fr", "frenchrepublic"].includes(country)) return "FR";
  if (["suisse", "switzerland", "ch", "schweiz", "svizzera"].includes(country)) return "CH";
  if (["belgique", "belgium", "be", "belgie"].includes(country)) return "BE";
  if (["luxembourg", "lu"].includes(country)) return "LU";
  return country.length ? country : null;
}

function listCriterionScore(required: SkillEntry[], candidate: SkillEntry[], weight: number): { score: number; matched: string[]; missing: string[] } {
  if (required.length === 0) return { score: 0, matched: [], missing: [] };
  const matched: string[] = [];
  const missing: string[] = [];
  let credit = 0;
  for (const req of required) {
    const hit = candidate.find((cand) => skillMatches(req, cand));
    if (hit) {
      matched.push(req.raw);
      credit += req.level !== null && hit.level !== null && hit.level < req.level ? 0.5 : 1;
    } else {
      missing.push(req.raw);
    }
  }
  return { score: Math.round((credit / required.length) * weight), matched, missing };
}

export function matchCandidateToJob(candidate: MatchingCandidate, job: MatchingJob): MatchingResult {
  const absentCriteria: string[] = [];
  let coverage = 0;
  const criteriaDetails: CriterionDetail[] = [];
  const evidenceProofs: string[] = [];
  const strengths: string[] = [];
  const risksAndReserves: string[] = [];

  // --- Compétences (42) ---
  const requiredSkills = toSkillEntries(job.requiredSkills);
  const candidateSkills = toSkillEntries(candidate.skills);
  let skillScore = 0;
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  if (requiredSkills.length === 0) {
    absentCriteria.push("Compétences requises non renseignées sur l'offre : critère non évalué.");
    criteriaDetails.push({ criterion: "Compétences requises", kind: "SKILL", status: "UNKNOWN", evidence: "Aucune compétence requise n'est renseignée sur l'offre ; le critère n'est ni récompensé ni pénalisé." });
  } else {
    coverage += MATCHING_WEIGHTS.skills;
    let credit = 0;
    for (const req of requiredSkills) {
      const hit = candidateSkills.find((cand) => skillMatches(req, cand));
      if (hit) {
        matchedSkills.push(req.raw);
        const levelGap = req.level !== null && hit.level !== null && hit.level < req.level;
        credit += levelGap ? 0.5 : 1;
        criteriaDetails.push({
          criterion: `Compétence : ${req.raw}`,
          kind: "SKILL",
          status: levelGap ? "PARTIALLY_SATISFIED" : "SATISFIED",
          evidence: levelGap
            ? `Présente dans le profil (« ${hit.raw} ») à un niveau inférieur au niveau requis.`
            : `Présente dans le profil (« ${hit.raw} »).`,
        });
        evidenceProofs.push(`Compétence « ${req.raw} » confirmée par le profil.`);
      } else {
        missingSkills.push(req.raw);
        criteriaDetails.push({ criterion: `Compétence : ${req.raw}`, kind: "SKILL", status: "MISSING", evidence: null });
        risksAndReserves.push(`Compétence requise « ${req.raw} » non mentionnée explicitement dans le profil.`);
      }
    }
    skillScore = Math.round((credit / requiredSkills.length) * MATCHING_WEIGHTS.skills);
  }

  // --- Expérience (18) ---
  const requiredYears = job.requiredExperienceYears ?? null;
  const candidateYears = candidate.experienceYears ?? null;
  let experienceScore = 0;
  if (requiredYears === null || requiredYears <= 0) {
    absentCriteria.push("Seuil d'expérience non défini sur l'offre : critère non évalué.");
    criteriaDetails.push({ criterion: "Expérience requise", kind: "EXPERIENCE", status: "UNKNOWN", evidence: "Aucun seuil d'expérience n'est défini sur l'offre ; le critère n'est ni récompensé ni pénalisé." });
  } else {
    coverage += MATCHING_WEIGHTS.experience;
    if (candidateYears !== null && candidateYears >= requiredYears) {
      experienceScore = MATCHING_WEIGHTS.experience;
      criteriaDetails.push({ criterion: `Expérience : ${requiredYears} an(s) exigé(s)`, kind: "EXPERIENCE", status: "SATISFIED", evidence: `${candidateYears} an(s) d'expérience documenté(s).` });
      strengths.push(`Seuil d'expérience satisfait : ${candidateYears} an(s) pour ${requiredYears} an(s) requis.`);
      evidenceProofs.push(`Expérience professionnelle (${candidateYears} ans) supérieure ou égale au seuil de l'offre (${requiredYears} ans).`);
    } else if (candidateYears !== null && candidateYears > 0) {
      experienceScore = Math.round((candidateYears / requiredYears) * MATCHING_WEIGHTS.experience);
      criteriaDetails.push({ criterion: `Expérience : ${requiredYears} an(s) exigé(s)`, kind: "EXPERIENCE", status: "PARTIALLY_SATISFIED", evidence: `${candidateYears} an(s) documenté(s) (cible ${requiredYears} ans).` });
      risksAndReserves.push(`Expérience partielle : ${candidateYears} an(s) présentés pour ${requiredYears} an(s) demandés.`);
    } else {
      criteriaDetails.push({ criterion: `Expérience : ${requiredYears} an(s) exigé(s)`, kind: "EXPERIENCE", status: "MISSING", evidence: null });
      risksAndReserves.push(`Niveau d'expérience non documenté ou inférieur à l'exigence de ${requiredYears} an(s).`);
    }
  }

  // --- Catégorie métier (15 / 8) ---
  let categoryScore = 0;
  let categoryMatchLevel: MatchingResult["categoryMatchLevel"] = "NONE";
  const primaryCode = candidate.primaryCategoryCode ? normalize(candidate.primaryCategoryCode) : null;
  const parentJobCatCode = job.categoryCode ? normalize(job.categoryCode) : null;
  const jobSubCatCode = job.subCategoryCode ? normalize(job.subCategoryCode) : null;
  const candSubCategoryCodes = new Set(toCodes(candidate.subCategoryCodes).filter((code) => !primaryCode || code !== primaryCode));
  if (!parentJobCatCode && !jobSubCatCode) {
    absentCriteria.push("Catégorie métier non renseignée sur l'offre : critère non évalué.");
    criteriaDetails.push({ criterion: "Domaine / secteur métier", kind: "CATEGORY", status: "UNKNOWN", evidence: "Aucune catégorie métier n'est renseignée sur l'offre." });
  } else {
    coverage += MATCHING_WEIGHTS.category;
    const isSubCategoryMatch = Boolean(
      jobSubCatCode && jobSubCatCode !== parentJobCatCode && jobSubCatCode !== primaryCode && candSubCategoryCodes.has(jobSubCatCode),
    );
    if (isSubCategoryMatch) {
      categoryScore = 15;
      categoryMatchLevel = "EXACT_SUBCATEGORY";
      criteriaDetails.push({ criterion: "Domaine / sous-catégorie métier", kind: "CATEGORY", status: "SATISFIED", evidence: `Sous-catégorie exacte : ${job.subCategoryCode}.` });
      strengths.push("Expertise métier directement alignée sur la sous-catégorie du poste.");
    } else if (parentJobCatCode && primaryCode && primaryCode === parentJobCatCode) {
      categoryScore = 8;
      categoryMatchLevel = "PARENT_CATEGORY";
      criteriaDetails.push({ criterion: "Domaine / secteur métier", kind: "CATEGORY", status: "PARTIALLY_SATISFIED", evidence: `Secteur parent : ${job.categoryCode}.` });
      strengths.push("Alignement sectoriel confirmé au niveau du secteur principal.");
    } else {
      criteriaDetails.push({ criterion: "Domaine / secteur métier", kind: "CATEGORY", status: "MISSING", evidence: "Aucune correspondance de catégorie ou sous-catégorie enregistrée." });
    }
  }

  // --- Contexte et responsabilités (10) ---
  const responsibilities = toRawList(job.responsibilities);
  const contextSource = [job.title, job.description, ...responsibilities].filter((v): v is string => Boolean(v)).join(" ");
  const contextWords = [...new Set(tokens(contextSource).filter((word) => word.length >= 4))];
  const candidateTextTokens = new Set(
    tokens([candidate.headline, candidate.bio, ...candidateSkills.map((s) => s.raw)].filter(Boolean).join(" ")),
  );
  let contextScore = 0;
  let contextHits = 0;
  if (contextWords.length === 0) {
    absentCriteria.push("Intitulé, description et responsabilités absents de l'offre : contexte non évalué.");
  } else {
    coverage += MATCHING_WEIGHTS.context;
    contextHits = contextWords.filter((word) => candidateTextTokens.has(word)).length;
    contextScore = Math.min(MATCHING_WEIGHTS.context, Math.round((contextHits / contextWords.length) * MATCHING_WEIGHTS.context));
    criteriaDetails.push({
      criterion: "Contexte et responsabilités du poste",
      kind: "CONTEXT",
      status: contextHits === 0 ? "MISSING" : contextScore >= MATCHING_WEIGHTS.context / 2 ? "SATISFIED" : "PARTIALLY_SATISFIED",
      evidence: `${contextHits} élément(s) de contexte sur ${contextWords.length} retrouvé(s) dans le profil.`,
    });
  }

  // --- Formation (4) ---
  const requiredEducation = toSkillEntries(job.requiredEducation);
  const candidateEducation = [...toSkillEntries(candidate.education), ...toSkillEntries(candidate.certifications)];
  let educationScore = 0;
  if (requiredEducation.length === 0) {
    absentCriteria.push("Formation requise non renseignée sur l'offre : critère non évalué.");
  } else {
    coverage += MATCHING_WEIGHTS.education;
    const result = listCriterionScore(requiredEducation, candidateEducation, MATCHING_WEIGHTS.education);
    educationScore = result.score;
    for (const matched of result.matched) criteriaDetails.push({ criterion: `Formation : ${matched}`, kind: "EDUCATION", status: "SATISFIED", evidence: "Présente dans le profil." });
    for (const missing of result.missing) {
      criteriaDetails.push({ criterion: `Formation : ${missing}`, kind: "EDUCATION", status: "MISSING", evidence: null });
      risksAndReserves.push(`Formation requise « ${missing} » non mentionnée dans le profil.`);
    }
  }

  // --- Langues (4) ---
  const requiredLanguages = toSkillEntries(job.requiredLanguages);
  const candidateLanguages = toSkillEntries(candidate.languages);
  let languageScore = 0;
  if (requiredLanguages.length === 0) {
    absentCriteria.push("Langues requises non renseignées sur l'offre : critère non évalué.");
  } else {
    coverage += MATCHING_WEIGHTS.languages;
    const result = listCriterionScore(requiredLanguages, candidateLanguages, MATCHING_WEIGHTS.languages);
    languageScore = result.score;
    for (const matched of result.matched) criteriaDetails.push({ criterion: `Langue : ${matched}`, kind: "LANGUAGE", status: "SATISFIED", evidence: "Présente dans le profil." });
    for (const missing of result.missing) {
      criteriaDetails.push({ criterion: `Langue : ${missing}`, kind: "LANGUAGE", status: "MISSING", evidence: null });
      risksAndReserves.push(`Langue requise « ${missing} » non mentionnée dans le profil.`);
    }
  }

  // --- Mobilité géographique (4) : destinations, rayon, temps de trajet ---
  const preferences = candidate.geographicPreferences;
  const geographicFit = preferences ? candidateMatchesJobGeography(preferences, job.location, job.workMode) : null;
  const travel = estimateTravel(candidate.location, job.location);
  const radiusKm = preferences?.radiusKm ?? null;
  const maxTravelMinutes = preferences?.maxTravelMinutes ?? null;
  const withinRadius = travel && radiusKm !== null ? travel.estimatedRoadKm <= radiusKm : null;
  const withinTravelTime = travel && maxTravelMinutes !== null ? travel.estimatedMinutes <= maxTravelMinutes : null;
  const hasMobilityCriteria = Boolean(
    preferences && (preferences.destinations.length > 0 || preferences.workModes.length > 0 || radiusKm !== null || maxTravelMinutes !== null),
  );
  let mobilityScore = 0;
  if (!hasMobilityCriteria) {
    absentCriteria.push("Préférences de mobilité du candidat non renseignées : critère non évalué.");
  } else {
    coverage += MATCHING_WEIGHTS.mobility;
    const checks = [geographicFit, withinRadius, withinTravelTime].filter((v): v is boolean => v !== null);
    if (checks.length > 0 && checks.every(Boolean)) mobilityScore = MATCHING_WEIGHTS.mobility;
    else if (checks.some(Boolean)) mobilityScore = Math.round(MATCHING_WEIGHTS.mobility / 2);

    const travelEvidence = travel
      ? `Trajet estimé ${travel.fromCity} → ${travel.toCity} : environ ${travel.estimatedRoadKm} km, ${travel.estimatedMinutes} min (${travel.method})`
      : "Distance non calculable : ville du candidat ou de l'offre hors du référentiel de villes connues, à vérifier humainement.";
    if (geographicFit === true) {
      criteriaDetails.push({ criterion: "Préférences géographiques", kind: "LOCATION", status: "SATISFIED", evidence: `Au moins une destination déclarée ou le télétravail explicitement indiqué correspond à l'offre. ${travelEvidence}` });
    } else if (geographicFit === false) {
      criteriaDetails.push({ criterion: "Préférences géographiques", kind: "LOCATION", status: "PARTIALLY_SATISFIED", evidence: `Aucune destination déclarée ne correspond explicitement à la localisation de l'offre ; vérification humaine recommandée. ${travelEvidence}` });
    }
    if (radiusKm !== null) {
      criteriaDetails.push({
        criterion: `Rayon de mobilité : ${radiusKm} km`,
        kind: "LOCATION",
        status: withinRadius === null ? "UNKNOWN" : withinRadius ? "SATISFIED" : "MISSING",
        evidence: travelEvidence,
      });
      if (withinRadius === false) risksAndReserves.push(`Offre estimée à ${travel?.estimatedRoadKm} km, au-delà du rayon déclaré de ${radiusKm} km.`);
    }
    if (maxTravelMinutes !== null) {
      criteriaDetails.push({
        criterion: `Temps de trajet maximal : ${maxTravelMinutes} min`,
        kind: "LOCATION",
        status: withinTravelTime === null ? "UNKNOWN" : withinTravelTime ? "SATISFIED" : "MISSING",
        evidence: travelEvidence,
      });
      if (withinTravelTime === false) risksAndReserves.push(`Temps de trajet estimé ${travel?.estimatedMinutes} min, au-delà du maximum déclaré de ${maxTravelMinutes} min.`);
    }
  }

  // --- Disponibilité et salaire (3) ---
  let availabilitySalaryScore = 0;
  const hasAvailabilityCriterion = Boolean(job.startDate || candidate.availability);
  const hasSalaryCriterion = job.salaryMin != null || job.salaryMax != null;
  if (!hasAvailabilityCriterion && !hasSalaryCriterion) {
    absentCriteria.push("Disponibilité et salaire non renseignés : critère non évalué.");
  } else {
    coverage += MATCHING_WEIGHTS.availabilitySalary;
    let credit = 0;
    let parts = 0;
    if (hasAvailabilityCriterion) {
      parts += 1;
      const availability = normalize(candidate.availability ?? "");
      const immediate = /immediat|des maintenant|available now/.test(availability);
      const candidateDate = candidate.availability ? Date.parse(candidate.availability) : NaN;
      const jobDate = job.startDate ? Date.parse(job.startDate) : NaN;
      if (immediate || (Number.isFinite(candidateDate) && Number.isFinite(jobDate) && candidateDate <= jobDate)) {
        credit += 1;
        criteriaDetails.push({ criterion: "Disponibilité", kind: "AVAILABILITY", status: "SATISFIED", evidence: immediate ? "Disponibilité immédiate déclarée." : "Disponible avant la date de début souhaitée." });
      } else if (candidate.availability && job.startDate) {
        criteriaDetails.push({ criterion: "Disponibilité", kind: "AVAILABILITY", status: "PARTIALLY_SATISFIED", evidence: `Disponibilité déclarée : ${candidate.availability} ; début souhaité : ${job.startDate}. À confirmer.` });
        risksAndReserves.push("Disponibilité du candidat postérieure à la date de début souhaitée, à confirmer.");
      } else {
        criteriaDetails.push({ criterion: "Disponibilité", kind: "AVAILABILITY", status: "UNKNOWN", evidence: "Disponibilité ou date de début incomplète." });
      }
    }
    if (hasSalaryCriterion) {
      parts += 1;
      const expectedMin = candidate.expectedSalaryMin ?? null;
      const expectedMax = candidate.expectedSalaryMax ?? null;
      if (expectedMin === null && expectedMax === null) {
        criteriaDetails.push({ criterion: "Salaire", kind: "SALARY", status: "UNKNOWN", evidence: "Prétentions salariales du candidat non renseignées." });
      } else {
        const jobMin = job.salaryMin ?? 0;
        const jobMax = job.salaryMax ?? Number.POSITIVE_INFINITY;
        const candMin = expectedMin ?? 0;
        const candMax = expectedMax ?? Number.POSITIVE_INFINITY;
        if (candMin <= jobMax && jobMin <= candMax) {
          credit += 1;
          criteriaDetails.push({ criterion: "Salaire", kind: "SALARY", status: "SATISFIED", evidence: "Fourchettes salariales compatibles." });
        } else {
          criteriaDetails.push({ criterion: "Salaire", kind: "SALARY", status: "MISSING", evidence: "Fourchettes salariales sans recouvrement, à discuter humainement." });
          risksAndReserves.push("Prétentions salariales hors de la fourchette de l'offre, à discuter.");
        }
      }
    }
    availabilitySalaryScore = parts > 0 ? Math.round((credit / parts) * MATCHING_WEIGHTS.availabilitySalary) : 0;
  }

  // --- Pays / transfrontalier (explication, sans point gratuit) ---
  const candidateCountry = normalizeCountry(candidate.country) ?? countryFromLocation(candidate.location);
  const jobCountry = normalizeCountry(job.country) ?? countryFromLocation(job.location);
  const countryFit: MatchingResult["countryFit"] = !candidateCountry || !jobCountry
    ? "UNKNOWN"
    : candidateCountry === jobCountry
      ? "SAME_COUNTRY"
      : [candidateCountry, jobCountry].sort().join("") === "CHFR"
        ? "FRANCE_SWITZERLAND_CROSS_BORDER"
        : "OTHER_CROSS_BORDER";

  if (countryFit === "SAME_COUNTRY") {
    criteriaDetails.push({ criterion: "Périmètre géographique", kind: "LOCATION", status: "SATISFIED", evidence: `Pays identique (${candidateCountry}).` });
  } else if (countryFit === "FRANCE_SWITZERLAND_CROSS_BORDER") {
    criteriaDetails.push({ criterion: "Mobilité transfrontalière France-Suisse", kind: "LOCATION", status: "PARTIALLY_SATISFIED", evidence: `Candidat : ${candidateCountry}, offre : ${jobCountry}.` });
    risksAndReserves.push("Mobilité transfrontalière France-Suisse : permis de travail, trajet quotidien et rémunération à valider lors de l'entretien.");
  } else if (countryFit === "UNKNOWN") {
    criteriaDetails.push({ criterion: "Localisation & mobilité", kind: "LOCATION", status: "UNKNOWN", evidence: null });
    risksAndReserves.push("Localisation candidat ou entreprise à préciser.");
  }

  const breakdown: MatchingBreakdown = {
    skills: skillScore,
    experience: experienceScore,
    category: categoryScore,
    context: contextScore,
    education: educationScore,
    languages: languageScore,
    mobility: mobilityScore,
    availabilitySalary: availabilitySalaryScore,
  };
  const score = Math.max(0, Math.min(100, Object.values(breakdown).reduce((sum, value) => sum + value, 0)));

  const categoryReason =
    categoryMatchLevel === "EXACT_SUBCATEGORY"
      ? "Correspondance exacte de sous-catégorie métier."
      : categoryMatchLevel === "PARENT_CATEGORY"
        ? "Correspondance au niveau de la catégorie parent."
        : parentJobCatCode || jobSubCatCode
          ? "Aucune correspondance de catégorie métier enregistrée."
          : "Catégorie métier non renseignée sur l'offre : critère non évalué.";

  const reasons = [
    requiredSkills.length
      ? matchedSkills.length
        ? `${matchedSkills.length} compétence(s) requise(s) sur ${requiredSkills.length} correspondent au profil.`
        : "Aucune compétence requise n'a encore été confirmée dans le profil."
      : "Aucune compétence requise n'est renseignée sur l'offre : ce critère n'est pas évalué et ne rapporte aucun point.",
    requiredYears !== null && requiredYears > 0
      ? `Expérience détectée : ${candidateYears ?? "non documentée"} an(s), cible : ${requiredYears} an(s).`
      : "Aucun seuil d'expérience n'est défini sur l'offre : ce critère n'est pas évalué et ne rapporte aucun point.",
    categoryReason,
    contextWords.length
      ? contextHits
        ? `${contextHits} élément(s) de contexte de l'offre sont retrouvés dans le profil.`
        : "Peu d'éléments de contexte sont encore disponibles pour le profil."
      : "Contexte de l'offre insuffisant pour être évalué.",
  ];

  if (coverage < 50) {
    reasons.push(`Critères évaluables limités (${coverage}/100 points couverts) : le score reflète les seuls critères renseignés, les autres ne sont ni récompensés ni pénalisés.`);
  }
  if (geographicFit === true) reasons.push("Localisation de l'offre compatible avec au moins une préférence géographique du candidat.");
  else if (geographicFit === false) reasons.push("La localisation de l'offre ne correspond pas aux destinations déclarées par le candidat ; à confirmer avant exclusion.");
  if (travel && (radiusKm !== null || maxTravelMinutes !== null)) {
    reasons.push(`Trajet estimé ${travel.fromCity} → ${travel.toCity} : environ ${travel.estimatedRoadKm} km, ${travel.estimatedMinutes} min (estimation déterministe, à confirmer).`);
  }
  if (countryFit === "FRANCE_SWITZERLAND_CROSS_BORDER") {
    reasons.push("Mobilité France–Suisse à confirmer : permis/autorisation de travail, lieu de résidence, trajet, langue et conditions contractuelles ne sont pas déduits automatiquement.");
  } else if (countryFit === "UNKNOWN") {
    reasons.push("Pays du candidat ou de l'entreprise manquant : vérifier la mobilité et les conditions de travail avant présentation.");
  } else if (countryFit === "OTHER_CROSS_BORDER") {
    reasons.push("Recrutement transfrontalier détecté : vérifier droit au travail, mobilité, langue et conditions locales avant présentation.");
  }

  if (candidate.headline) evidenceProofs.push(`Intitulé professionnel : « ${candidate.headline} »`);

  return {
    score,
    skillScore,
    experienceScore,
    contextScore,
    categoryScore,
    breakdown,
    weights: MATCHING_WEIGHTS,
    criteriaCoverage: coverage,
    absentCriteria,
    matchedSkills,
    missingSkills,
    reasons,
    categoryMatchLevel,
    countryFit,
    mobility: { geographicFit, travel, radiusKm, maxTravelMinutes, withinRadius, withinTravelTime },
    criteriaDetails,
    evidenceProofs,
    strengths,
    risksAndReserves,
    calculatedAt: new Date().toISOString(),
  };
}

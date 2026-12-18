/**
 * Pipeline consultant — logique pure (filtres, transitions, explications).
 *
 * Périmètre volontairement distinct du matching OWNER et de ses trois
 * actions de proposition (`propose_anonymized`, `propose_full`,
 * `connect_matchmaking`, PR #327 fusionnée) : ici, aucune proposition,
 * aucune présentation, aucune divulgation d'identité. Le consultant
 * qualifie des candidatures existantes ; la présentation reste une
 * décision OWNER et le refus/recrutement une décision entreprise/OWNER.
 */

export const CONSULTANT_APPLICATION_STATUSES = [
  "SUBMITTED",
  "REVIEWING",
  "INTERVIEW",
  "SHORTLISTED",
  "REJECTED",
  "HIRED",
] as const;

export type ConsultantApplicationStatus =
  (typeof CONSULTANT_APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_LABELS_FR: Record<
  ConsultantApplicationStatus,
  string
> = {
  SUBMITTED: "Soumise",
  REVIEWING: "En étude",
  INTERVIEW: "Entretien",
  SHORTLISTED: "Présélectionnée",
  REJECTED: "Non retenue",
  HIRED: "Recrutée",
};

export function applicationStatusLabelFr(status: string): string {
  return (
    APPLICATION_STATUS_LABELS_FR[status as ConsultantApplicationStatus] ??
    "Statut inconnu"
  );
}

/**
 * Transitions de qualification autorisées au consultant (permission
 * CANDIDATES_MANAGE). Liste fermée, étape par étape, réversible d'un cran.
 * REJECTED et HIRED sont exclus : ce sont des décisions, pas de la
 * qualification. Une candidature déjà présentée (MissionPresentation) ne
 * transite plus ici : son statut est piloté côté OWNER/entreprise.
 */
export const CONSULTANT_TRANSITIONS: Record<
  ConsultantApplicationStatus,
  readonly ConsultantApplicationStatus[]
> = {
  SUBMITTED: ["REVIEWING"],
  REVIEWING: ["SUBMITTED", "INTERVIEW"],
  INTERVIEW: ["REVIEWING", "SHORTLISTED"],
  SHORTLISTED: ["INTERVIEW"],
  REJECTED: [],
  HIRED: [],
};

export function consultantAllowedTransitions(
  status: string,
  presented: boolean,
): ConsultantApplicationStatus[] {
  if (presented) return [];
  const allowed =
    CONSULTANT_TRANSITIONS[status as ConsultantApplicationStatus];
  return allowed ? [...allowed] : [];
}

export function isConsultantTransitionAllowed(
  from: string,
  to: string,
  presented: boolean,
): boolean {
  return consultantAllowedTransitions(from, presented).includes(
    to as ConsultantApplicationStatus,
  );
}

export const SOURCING_STATUS_LABELS_FR: Record<string, string> = {
  DETECTED: "Détecté",
  REVIEWING: "En examen",
  MATCHED: "Matching calculé",
  VALIDATED: "Validé",
  CONTACTED: "Contacté",
  REJECTED: "Écarté",
};

export function sourcingStatusLabelFr(status: string): string {
  return SOURCING_STATUS_LABELS_FR[status] ?? "Statut inconnu";
}

/** Transitions fermées de la file de sourcing du consultant. */
export const SOURCING_TRANSITIONS: Record<string, readonly string[]> = {
  DETECTED: ["REVIEWING", "REJECTED"],
  REVIEWING: ["MATCHED", "REJECTED"],
  MATCHED: ["VALIDATED", "REVIEWING", "REJECTED"],
  VALIDATED: ["CONTACTED", "REJECTED"],
  CONTACTED: [],
  REJECTED: [],
};

export function isSourcingTransitionAllowed(
  from: string,
  to: string,
): boolean {
  return (SOURCING_TRANSITIONS[from] ?? []).includes(to);
}

export type ConsultantMatchingExplanation = {
  score: number;
  skillMatches: number;
  requiredSkills: number;
  matchedSkills: string[];
  missingSkills: string[];
  experienceYears: number | null;
  requiredExperienceYears: number | null;
  criteriaCoverage: number;
  absentCriteria: string[];
  partialCriteria: string[];
  reasons: string[];
};

export type ConsultantPipelineRow = {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  presented: boolean;
  candidate: {
    id: string;
    name: string | null;
    headline: string | null;
    location: string | null;
    skills: string[];
    experienceYears: number | null;
  };
  job: {
    id: string;
    title: string;
    companyName: string;
    categoryCode: string | null;
    categoryLabel: string | null;
    subCategoryCode: string | null;
    subCategoryLabel: string | null;
  };
  matching: ConsultantMatchingExplanation;
};

export type ConsultantPipelineFilters = {
  search: string;
  status: string;
  jobId: string;
  sectorCode: string;
  minScore: number;
  /** Fenêtre sur la date de candidature, en jours ; 0 = toutes. */
  periodDays: number;
  sort: "score" | "recent" | "oldest";
};

export const DEFAULT_CONSULTANT_FILTERS: ConsultantPipelineFilters = {
  search: "",
  status: "",
  jobId: "",
  sectorCode: "",
  minScore: 0,
  periodDays: 0,
  sort: "score",
};

export const CONSULTANT_SEARCH_MAX_LENGTH = 80;

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export function normalizeConsultantFilters(
  input: Partial<ConsultantPipelineFilters>,
): ConsultantPipelineFilters {
  const minScore = Number.isFinite(input.minScore)
    ? Math.max(0, Math.min(100, Math.round(input.minScore as number)))
    : 0;
  const periodDays = [0, 7, 30, 90].includes(input.periodDays as number)
    ? (input.periodDays as number)
    : 0;
  return {
    search: String(input.search ?? "").slice(0, CONSULTANT_SEARCH_MAX_LENGTH),
    status: (CONSULTANT_APPLICATION_STATUSES as readonly string[]).includes(
      input.status ?? "",
    )
      ? (input.status as string)
      : "",
    jobId: String(input.jobId ?? "").slice(0, 128),
    sectorCode: String(input.sectorCode ?? "").slice(0, 80),
    minScore,
    periodDays,
    sort:
      input.sort === "recent" || input.sort === "oldest" ? input.sort : "score",
  };
}

export function filterConsultantPipeline(
  rows: ConsultantPipelineRow[],
  rawFilters: Partial<ConsultantPipelineFilters>,
  now: Date = new Date(),
): ConsultantPipelineRow[] {
  const filters = normalizeConsultantFilters(rawFilters);
  const needle = normalize(filters.search);
  const since =
    filters.periodDays > 0
      ? now.getTime() - filters.periodDays * 24 * 60 * 60 * 1000
      : null;

  const filtered = rows.filter((row) => {
    if (filters.status && row.status !== filters.status) return false;
    if (filters.jobId && row.job.id !== filters.jobId) return false;
    if (
      filters.sectorCode &&
      row.job.categoryCode !== filters.sectorCode &&
      row.job.subCategoryCode !== filters.sectorCode
    ) {
      return false;
    }
    if (row.matching.score < filters.minScore) return false;
    if (since !== null && new Date(row.createdAt).getTime() < since) {
      return false;
    }
    if (needle) {
      const haystack = normalize(
        [
          row.candidate.name ?? "",
          row.candidate.headline ?? "",
          row.candidate.location ?? "",
          row.candidate.skills.join(" "),
          row.job.title,
          row.job.companyName,
          row.job.categoryLabel ?? "",
          row.job.subCategoryLabel ?? "",
          row.matching.matchedSkills.join(" "),
        ].join(" "),
      );
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === "recent") {
      return b.createdAt.localeCompare(a.createdAt);
    }
    if (filters.sort === "oldest") {
      return a.createdAt.localeCompare(b.createdAt);
    }
    return (
      b.matching.score - a.matching.score ||
      b.updatedAt.localeCompare(a.updatedAt)
    );
  });
}

/**
 * Projection bornée de l'explication du moteur unifié existant : écarts
 * (compétences manquantes), critères partiels, critères absents de l'offre
 * (non évalués, jamais récompensés) et raisons. Aucun recalcul de score.
 */
export function projectMatchingExplanation(input: {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  experienceYears: number | null;
  requiredExperienceYears: number | null;
  criteriaCoverage: number;
  absentCriteria: string[];
  criteriaDetails: Array<{
    criterion: string;
    status: string;
    evidence: string | null;
  }>;
  reasons: string[];
}): ConsultantMatchingExplanation {
  const cap = (values: string[], max: number) =>
    values
      .filter((value) => typeof value === "string" && value.trim())
      .slice(0, max);
  return {
    score: Math.max(0, Math.min(100, Math.round(input.score))),
    skillMatches: input.matchedSkills.length,
    requiredSkills: input.matchedSkills.length + input.missingSkills.length,
    matchedSkills: cap(input.matchedSkills, 12),
    missingSkills: cap(input.missingSkills, 12),
    experienceYears: input.experienceYears,
    requiredExperienceYears: input.requiredExperienceYears,
    criteriaCoverage: Math.max(
      0,
      Math.min(100, Math.round(input.criteriaCoverage)),
    ),
    absentCriteria: cap(input.absentCriteria, 8),
    partialCriteria: cap(
      input.criteriaDetails
        .filter((detail) => detail.status === "PARTIALLY_SATISFIED")
        .map((detail) =>
          detail.evidence
            ? `${detail.criterion} — ${detail.evidence}`
            : detail.criterion,
        ),
      8,
    ),
    reasons: cap(input.reasons, 6),
  };
}

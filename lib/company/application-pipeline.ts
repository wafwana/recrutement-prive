import { matchCandidateToJob } from "@/lib/matching/candidate-job";

/**
 * Pipeline candidatures entreprise (Pôle 1, Lot C) — règles pures.
 *
 * - Transitions explicites et fermées : aucune décision automatique, aucun
 *   saut d'étape (ex. SUBMITTED -> HIRED interdit), HIRED est terminal,
 *   REJECTED ne peut être rouvert qu'en REVIEWING.
 * - Refus obligatoirement motivé par un code d'une liste fermée (jamais de
 *   texte libre transmis au candidat ; le motif reste interne à l'audit).
 * - Projection anonymisée : identité/coordonnées/documents uniquement si le
 *   flux d'autorisation existant a débloqué l'identité (isIdentityUnlocked).
 */

export const APPLICATION_STATUSES = [
  "SUBMITTED",
  "REVIEWING",
  "INTERVIEW",
  "SHORTLISTED",
  "REJECTED",
  "HIRED",
] as const;
export type ApplicationStatusValue = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatusValue, string> = {
  SUBMITTED: "Soumise",
  REVIEWING: "En étude",
  INTERVIEW: "Entretien",
  SHORTLISTED: "Présélectionné",
  REJECTED: "Non retenu",
  HIRED: "Recruté",
};

export const APPLICATION_TRANSITIONS: Record<ApplicationStatusValue, ApplicationStatusValue[]> = {
  SUBMITTED: ["REVIEWING", "REJECTED"],
  REVIEWING: ["INTERVIEW", "SHORTLISTED", "REJECTED"],
  INTERVIEW: ["SHORTLISTED", "HIRED", "REJECTED"],
  SHORTLISTED: ["INTERVIEW", "HIRED", "REJECTED"],
  REJECTED: ["REVIEWING"],
  HIRED: [],
};

export const REJECTION_REASONS = [
  "COMPETENCES_INSUFFISANTES",
  "EXPERIENCE_INSUFFISANTE",
  "ADEQUATION_POSTE",
  "DISPONIBILITE",
  "REMUNERATION",
  "LOCALISATION_MOBILITE",
  "AUTRE_CANDIDAT_RETENU",
  "POSTE_POURVU_OU_FERME",
] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number];

export const REJECTION_REASON_LABELS: Record<RejectionReason, string> = {
  COMPETENCES_INSUFFISANTES: "Compétences insuffisantes pour le poste",
  EXPERIENCE_INSUFFISANTE: "Expérience insuffisante pour le poste",
  ADEQUATION_POSTE: "Adéquation au poste insuffisante",
  DISPONIBILITE: "Disponibilité incompatible",
  REMUNERATION: "Attentes de rémunération incompatibles",
  LOCALISATION_MOBILITE: "Localisation / mobilité incompatible",
  AUTRE_CANDIDAT_RETENU: "Autre candidat retenu",
  POSTE_POURVU_OU_FERME: "Poste pourvu ou fermé",
};

export function isApplicationStatus(value: unknown): value is ApplicationStatusValue {
  return typeof value === "string" && (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function isRejectionReason(value: unknown): value is RejectionReason {
  return typeof value === "string" && (REJECTION_REASONS as readonly string[]).includes(value);
}

/** Statuts proposables depuis `from` (hors maintien du statut courant, notes seules). */
export function allowedNextStatuses(from: ApplicationStatusValue): ApplicationStatusValue[] {
  return [...APPLICATION_TRANSITIONS[from]];
}

export type DecisionValidation =
  | { ok: true; statusChanged: boolean }
  | { ok: false; code: "INVALID_STATUS" | "INVALID_TRANSITION" | "REJECTION_REASON_REQUIRED" | "REJECTION_REASON_NOT_ALLOWED"; message: string };

export function validateApplicationDecision(input: {
  from: string;
  to: string;
  rejectionReason?: string | null;
}): DecisionValidation {
  if (!isApplicationStatus(input.from) || !isApplicationStatus(input.to)) {
    return { ok: false, code: "INVALID_STATUS", message: "Statut invalide." };
  }
  const reason = input.rejectionReason?.trim() || null;
  if (input.to === "REJECTED" && input.from !== "REJECTED" && !isRejectionReason(reason)) {
    return {
      ok: false,
      code: "REJECTION_REASON_REQUIRED",
      message: "Un motif de refus de la liste proposée est requis.",
    };
  }
  if (input.to !== "REJECTED" && reason) {
    return {
      ok: false,
      code: "REJECTION_REASON_NOT_ALLOWED",
      message: "Un motif de refus ne peut accompagner que la décision « Non retenu ».",
    };
  }
  if (input.from === input.to) return { ok: true, statusChanged: false };
  if (!APPLICATION_TRANSITIONS[input.from].includes(input.to)) {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Transition non autorisée : ${APPLICATION_STATUS_LABELS[input.from]} → ${APPLICATION_STATUS_LABELS[input.to]}.`,
    };
  }
  return { ok: true, statusChanged: true };
}

export type CompanyApplicationHistoryEntry = {
  id: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  rejectionReason: RejectionReason | null;
  createdAt: Date;
};

/** Ne conserve de l'historique que ce qui est affichable sans donnée personnelle. */
export function sanitizeHistoryEntry(entry: {
  id: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  details: unknown;
  createdAt: Date;
}): CompanyApplicationHistoryEntry {
  const details =
    entry.details && typeof entry.details === "object" && !Array.isArray(entry.details)
      ? (entry.details as Record<string, unknown>)
      : {};
  return {
    id: entry.id,
    action: entry.action,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    rejectionReason: isRejectionReason(details.rejectionReason) ? details.rejectionReason : null,
    createdAt: entry.createdAt,
  };
}

export type CompanyApplicationDetailInput = {
  id: string;
  status: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  job: {
    id: string;
    title: string;
    location: string | null;
    status: string;
    missionType: string | null;
    requiredSkills: unknown;
    requiredExperienceYears: number | null;
    description: string | null;
    categoryCode: string | null;
    subCategoryCode: string | null;
  };
  candidate: {
    headline: string | null;
    bio: string | null;
    location: string | null;
    country: string | null;
    skills: unknown;
    experienceYears: number | null;
    primaryCategoryCode: string | null;
    subCategoryCodes: unknown;
    // Champs identité : présents dans l'entrée, exposés seulement si débloqués.
    name: string | null;
    email: string | null;
    phone: string | null;
    phonePrefix: string | null;
    documents: Array<{ id: string; name: string; type: string | null }>;
  };
  presentation: {
    id: string;
    state: string;
    financialConditionStatus: string;
    presentedAt: Date;
    candidateAlias: string | null;
  };
  history: Array<{
    id: string;
    action: string;
    fromStatus: string | null;
    toStatus: string | null;
    details: unknown;
    createdAt: Date;
  }>;
};

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/**
 * Projection entreprise d'une candidature présentée.
 * `identityUnlocked` vient exclusivement du flux existant (mission-lock) ;
 * sans déblocage, ni nom, ni email, ni téléphone, ni document ne sortent.
 * Le matching est recalculé par le moteur unique et expliqué, sans décision.
 */
export function projectCompanyApplicationDetail(
  input: CompanyApplicationDetailInput,
  identityUnlocked: boolean,
) {
  const skills = stringList(input.candidate.skills);
  const match = matchCandidateToJob(
    {
      skills,
      experienceYears: input.candidate.experienceYears,
      headline: input.candidate.headline,
      bio: input.candidate.bio,
      location: input.candidate.location,
      country: input.candidate.country,
      primaryCategoryCode: input.candidate.primaryCategoryCode,
      subCategoryCodes: stringList(input.candidate.subCategoryCodes),
    },
    {
      requiredSkills: stringList(input.job.requiredSkills),
      requiredExperienceYears: input.job.requiredExperienceYears,
      title: input.job.title,
      description: input.job.description,
      location: input.job.location,
      categoryCode: input.job.categoryCode,
      subCategoryCode: input.job.subCategoryCode,
    },
  );
  const status = isApplicationStatus(input.status) ? input.status : "SUBMITTED";

  return {
    id: input.id,
    status,
    statusLabel: APPLICATION_STATUS_LABELS[status],
    allowedNextStatuses: allowedNextStatuses(status),
    notes: input.notes,
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
    job: {
      id: input.job.id,
      title: input.job.title,
      location: input.job.location,
      status: input.job.status,
      missionType: input.job.missionType,
      requiredSkills: stringList(input.job.requiredSkills),
      requiredExperienceYears: input.job.requiredExperienceYears,
    },
    presentation: {
      id: input.presentation.id,
      state: input.presentation.state,
      financialConditionStatus: input.presentation.financialConditionStatus,
      presentedAt: input.presentation.presentedAt,
      unlocked: identityUnlocked,
    },
    candidate: {
      displayName: identityUnlocked
        ? input.candidate.name || "Candidat présenté par Recrutement Privé"
        : input.presentation.candidateAlias || "Candidat présenté par Recrutement Privé",
      headline: input.candidate.headline,
      bio: input.candidate.bio,
      location: input.candidate.location,
      country: input.candidate.country,
      skills,
      experienceYears: input.candidate.experienceYears,
      ...(identityUnlocked
        ? {
            email: input.candidate.email,
            phone: input.candidate.phone,
            phonePrefix: input.candidate.phonePrefix,
            documents: input.candidate.documents,
          }
        : { documents: [] as Array<{ id: string; name: string; type: string | null }> }),
    } as ProjectedCandidate,
    matching: {
      score: match.score,
      criteriaCoverage: match.criteriaCoverage,
      absentCriteria: match.absentCriteria,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      reasons: match.reasons,
      strengths: match.strengths,
      risksAndReserves: match.risksAndReserves,
      breakdown: match.breakdown,
      weights: match.weights,
      disclaimer: "Score indicatif d'aide à la décision : il ne constitue pas une décision de recrutement.",
    },
    history: input.history.map(sanitizeHistoryEntry),
  };
}

export type CompanyApplicationDetail = ReturnType<typeof projectCompanyApplicationDetail>;

export type ProjectedCandidate = {
  displayName: string;
  headline: string | null;
  bio: string | null;
  location: string | null;
  country: string | null;
  skills: string[];
  experienceYears: number | null;
  documents: Array<{ id: string; name: string; type: string | null }>;
  /** Présents uniquement après déblocage autorisé de l'identité. */
  email?: string | null;
  phone?: string | null;
  phonePrefix?: string | null;
};

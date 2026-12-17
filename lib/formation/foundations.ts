// Pôle 3 — Fondations formateur en profil complémentaire (décision OWNER
// du 17/12/2026) : aucun nouveau rôle, le profil est rattaché au compte
// existant et la permission est revérifiée en base à chaque accès.
// Aucun programme, tarif, commission, certification ni engagement n'est
// défini ici : ces conditions restent à arbitrer par l'OWNER.
import { TRAINER_CATEGORIES, TRAINING_FAMILIES, TRAINING_FORMATS, TRAINING_LEVELS, TRAINING_MODALITIES } from "./training";

export const TRAINER_VERIFICATION_STATUSES = ["EN_ATTENTE_VERIFICATION", "VERIFIE", "SUSPENDU", "REFUSE"] as const;
export const TRAINER_DOCUMENT_KINDS = ["IDENTITE", "DIPLOME", "CERTIFICATION", "DECLARATION_ACTIVITE", "ASSURANCE", "AUTRE"] as const;
export const TRAINER_DOCUMENT_REVIEW_STATUSES = ["EN_ATTENTE", "ACCEPTE", "REFUSE"] as const;
export const TRAINER_AVAILABILITY_KINDS = ["DISPONIBLE", "INDISPONIBLE"] as const;
export const TRAINING_MISSION_STATUSES = ["A_ASSIGNER", "ASSIGNEE", "PLANIFIEE", "EN_COURS", "TERMINEE", "ANNULEE"] as const;
export const TRAINING_SESSION_STATUSES = ["PLANIFIEE", "REALISEE", "ANNULEE"] as const;
export const TRAINING_CERTIFICATE_STATUSES = ["EMISE", "REVOQUEE"] as const;
export const TRAINING_EVALUATION_AUTHOR_KINDS = ["ENTREPRISE", "SALARIE", "FORMATEUR", "OWNER"] as const;

// Transitions fermées : toute autre transition est refusée côté serveur.
const TRANSITIONS: Record<string, Record<string, readonly string[]>> = {
  profile: {
    EN_ATTENTE_VERIFICATION: ["VERIFIE", "SUSPENDU", "REFUSE"],
    VERIFIE: ["SUSPENDU"],
    SUSPENDU: ["EN_ATTENTE_VERIFICATION", "REFUSE"],
    REFUSE: [],
  },
  document: { EN_ATTENTE: ["ACCEPTE", "REFUSE"], ACCEPTE: ["REFUSE"], REFUSE: ["EN_ATTENTE"] },
  mission: {
    A_ASSIGNER: ["ASSIGNEE", "ANNULEE"],
    ASSIGNEE: ["PLANIFIEE", "A_ASSIGNER", "ANNULEE"],
    PLANIFIEE: ["EN_COURS", "ANNULEE"],
    EN_COURS: ["TERMINEE"],
    TERMINEE: [],
    ANNULEE: [],
  },
  session: { PLANIFIEE: ["REALISEE", "ANNULEE"], REALISEE: [], ANNULEE: [] },
  certificate: { EMISE: ["REVOQUEE"], REVOQUEE: [] },
};
export function canTransitionFoundation(kind: keyof typeof TRANSITIONS, from: string, to: string): boolean {
  return (TRANSITIONS[kind]?.[from] ?? []).includes(to);
}

// Statut de candidature #464 → statut initial du profil complémentaire.
export function profileStatusFromApplication(applicationStatus: string): string | null {
  if (applicationStatus === "VALIDEE") return "VERIFIE";
  if (applicationStatus === "EN_ATTENTE_VERIFICATION") return "EN_ATTENTE_VERIFICATION";
  if (applicationStatus === "SUSPENDUE") return "SUSPENDU";
  return null; // REFUSEE ou inconnu : aucun profil créé (fail-closed).
}

const categoryCodes = new Set<string>(TRAINER_CATEGORIES.map((c) => c.code));
const familyCodes = new Set<string>(TRAINING_FAMILIES.map((f) => f.code));
const formatCodes = new Set<string>(TRAINING_FORMATS.map((f) => f.code));
function text(v: unknown, min: number, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length >= min && t.length <= max ? t : null;
}
function oneOf(v: unknown, allowed: readonly string[]): string | null {
  return typeof v === "string" && allowed.includes(v) ? v : null;
}
function dateValue(v: unknown): Date | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type TrainerProfileUpdate = {
  category: string; presentation: string; expertise: string; zones: string;
  modality: string; languages?: string; publicHeadline?: string;
};
export function parseTrainerProfileUpdate(raw: unknown): TrainerProfileUpdate | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const category = text(r.category, 1, 40), modality = oneOf(r.modality, TRAINING_MODALITIES);
  const presentation = text(r.presentation, 20, 3000), expertise = text(r.expertise, 5, 1500), zones = text(r.zones, 2, 500);
  const languages = r.languages === undefined || r.languages === "" ? undefined : text(r.languages, 1, 300) ?? undefined;
  const publicHeadline = r.publicHeadline === undefined || r.publicHeadline === "" ? undefined : text(r.publicHeadline, 2, 160) ?? undefined;
  if (!category || !categoryCodes.has(category) || !modality || !presentation || !expertise || !zones) return null;
  return { category, presentation, expertise, zones, modality, languages, publicHeadline };
}

export type TrainerAvailabilityInput = { startsAt: Date; endsAt: Date; kind: string; note?: string };
export function parseTrainerAvailabilityInput(raw: unknown): TrainerAvailabilityInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const startsAt = dateValue(r.startsAt), endsAt = dateValue(r.endsAt);
  const kind = oneOf(r.kind ?? "DISPONIBLE", TRAINER_AVAILABILITY_KINDS);
  const note = r.note === undefined || r.note === "" ? undefined : text(r.note, 1, 500) ?? undefined;
  if (!startsAt || !endsAt || !kind || endsAt <= startsAt) return null;
  if (endsAt.getTime() - startsAt.getTime() > 31 * 24 * 3600 * 1000) return null;
  return { startsAt, endsAt, kind, note };
}

export type TrainingMissionInput = {
  family: string; format: string; modality: string; level: string; headcount: number; objectives: string;
};
export function parseTrainingMissionInput(raw: unknown): TrainingMissionInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const family = text(r.family, 1, 40), format = text(r.format, 1, 40);
  const modality = oneOf(r.modality, TRAINING_MODALITIES), level = oneOf(r.level, TRAINING_LEVELS);
  const objectives = text(r.objectives, 10, 3000);
  const headcount = typeof r.headcount === "number" ? r.headcount : Number(r.headcount);
  if (!family || !familyCodes.has(family) || !format || !formatCodes.has(format)) return null;
  if (!modality || !level || !objectives || !Number.isInteger(headcount) || headcount < 1 || headcount > 100000) return null;
  return { family, format, modality, level, headcount, objectives };
}

export type TrainingSessionInput = { title: string; startsAt: Date; endsAt: Date; modality: string; location?: string };
export function parseTrainingSessionInput(raw: unknown): TrainingSessionInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const title = text(r.title, 2, 200), modality = oneOf(r.modality, TRAINING_MODALITIES);
  const startsAt = dateValue(r.startsAt), endsAt = dateValue(r.endsAt);
  const location = r.location === undefined || r.location === "" ? undefined : text(r.location, 1, 300) ?? undefined;
  if (!title || !modality || !startsAt || !endsAt || endsAt <= startsAt) return null;
  return { title, startsAt, endsAt, modality, location };
}

export type TrainingLearnerInput = { displayName: string; email?: string; userId?: string };
export function parseTrainingLearnerInput(raw: unknown): TrainingLearnerInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const displayName = text(r.displayName, 2, 160);
  const email = r.email === undefined || r.email === "" ? undefined : text(r.email, 3, 254) ?? undefined;
  const userId = r.userId === undefined || r.userId === "" ? undefined : text(r.userId, 1, 64) ?? undefined;
  if (!displayName || (email !== undefined && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return null;
  return { displayName, email: email?.toLowerCase(), userId };
}

export type TrainingEvaluationInput = { rating?: number; comment?: string };
export function parseTrainingEvaluationInput(raw: unknown): TrainingEvaluationInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rating = r.rating === undefined || r.rating === null || r.rating === "" ? undefined : Number(r.rating);
  const comment = r.comment === undefined || r.comment === "" ? undefined : text(r.comment, 1, 3000) ?? undefined;
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return null;
  if (rating === undefined && !comment) return null;
  return { rating, comment };
}

// ─── Anonymisation ──────────────────────────────────────────────────────────
// Vue entreprise d'un formateur : code anonymisé et éléments professionnels
// déclarés uniquement. Jamais nom, e-mail, justificatifs, calendrier privé
// ni note interne, y compris après assignation (révélation d'identité =
// décision OWNER non arbitrée à ce jour).
export type AnonymizedTrainer = {
  displayCode: string; category: string; verificationStatus: string;
  expertise: string; zones: string; modality: string; languages: string | null; publicHeadline: string | null;
};
export function anonymizedTrainer(profile: {
  displayCode: string; category: string; verificationStatus: string; expertise: string;
  zones: string; modality: string; languages: string | null; publicHeadline: string | null;
}): AnonymizedTrainer {
  return {
    displayCode: profile.displayCode, category: profile.category,
    verificationStatus: profile.verificationStatus, expertise: profile.expertise,
    zones: profile.zones, modality: profile.modality,
    languages: profile.languages, publicHeadline: profile.publicHeadline,
  };
}

// Possibilités agrégées pour les entreprises : nombre de formateurs vérifiés
// disponibles par jour, sans identité, sans horaire fin, sans calendrier.
export function aggregateAvailabilityPossibilities(
  slots: { trainerProfileId: string; startsAt: Date; endsAt: Date; kind: string }[],
  from: Date,
  days: number,
): { date: string; trainersAvailable: number }[] {
  const result: { date: string; trainersAvailable: number }[] = [];
  for (let i = 0; i < days; i += 1) {
    const dayStart = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i));
    const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
    const available = new Set<string>();
    const unavailable = new Set<string>();
    for (const slot of slots) {
      if (slot.startsAt < dayEnd && slot.endsAt > dayStart) {
        (slot.kind === "INDISPONIBLE" ? unavailable : available).add(slot.trainerProfileId);
      }
    }
    for (const id of unavailable) available.delete(id);
    result.push({ date: dayStart.toISOString().slice(0, 10), trainersAvailable: available.size });
  }
  return result;
}

// ─── Code déployé avant migration : état explicite indisponible ────────────
// Si les tables fondations sont absentes (migration production non encore
// appliquée par l'OWNER), chaque accès répond fail-closed au lieu d'une
// erreur opaque. Ordre requis : migration OWNER avant déploiement du code.
export const FOUNDATIONS_UNAVAILABLE = {
  available: false,
  code: "POLE3_FOUNDATIONS_UNAVAILABLE",
  error: "L'espace formateur n'est pas encore activé : la migration des fondations Pôle 3 doit être appliquée par l'OWNER avant l'ouverture de cet espace.",
} as const;

export function isFoundationsTableMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  if (e.code === "P2021" || e.code === "P2022") return true;
  const message = typeof e.message === "string" ? e.message : "";
  return /relation .* does not exist|table .* does not exist|column .* does not exist/i.test(message)
    && /Trainer|Training/i.test(message);
}

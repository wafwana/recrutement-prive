import { RP_TAXONOMY } from "@/lib/taxonomy/rp-taxonomy";

/**
 * Recherche d'offres côté candidat + feedback matching (Pôle 1, lot A).
 *
 * Logique pure et testable, sans accès base : la persistance du feedback
 * réutilise le mécanisme clé-valeur existant `SystemSetting` (même principe
 * que lib/notifications/service.ts readSetting/writeSetting), via le store
 * injecté par lib/candidate/job-feedback-store.ts. Aucune migration.
 *
 * Règles métier :
 * - les offres restent privées : ce module ne sert que l'espace candidat
 *   connecté, jamais la page publique /offres ;
 * - écarter une offre est un choix du candidat, réversible, sans aucune
 *   décision automatique ; le motif est interne au cabinet et n'est jamais
 *   transmis à l'entreprise ;
 * - un candidat ne peut lire/écrire que son propre feedback (clé = son
 *   userId de session, aucun identifiant cible accepté du client).
 */

export const FEEDBACK_REASONS = [
  { code: "LOCALISATION", label: "Localisation / mobilité incompatible" },
  { code: "SECTEUR_METIER", label: "Secteur ou métier qui ne me correspond pas" },
  { code: "NIVEAU_EXPERIENCE", label: "Niveau d'expérience inadapté" },
  { code: "COMPETENCES", label: "Compétences demandées éloignées de mon profil" },
  { code: "CONDITIONS_MISSION", label: "Conditions de la mission (type, rythme, rémunération)" },
  { code: "DEJA_EN_POSTE", label: "Je ne suis plus en recherche pour ce type de poste" },
  { code: "AUTRE", label: "Autre motif" },
] as const;

export type FeedbackReasonCode = (typeof FEEDBACK_REASONS)[number]["code"];

export const FEEDBACK_COMMENT_MAX = 500;
export const DISMISSED_OFFERS_MAX = 200;

export type DismissedOffer = {
  jobId: string;
  reason: FeedbackReasonCode;
  comment: string | null;
  dismissedAt: string;
};

export function feedbackReasonLabel(code: string): string {
  return FEEDBACK_REASONS.find((reason) => reason.code === code)?.label ?? "Motif non précisé";
}

export function isFeedbackReasonCode(value: unknown): value is FeedbackReasonCode {
  return typeof value === "string" && FEEDBACK_REASONS.some((reason) => reason.code === value);
}

/** Valide une demande d'écartement ; rejette motif hors liste fermée et commentaire trop long. */
export function validateDismissInput(input: {
  jobId?: unknown;
  reason?: unknown;
  comment?: unknown;
}): { ok: true; value: { jobId: string; reason: FeedbackReasonCode; comment: string | null } } | { ok: false; error: string } {
  const jobId = typeof input.jobId === "string" ? input.jobId.trim() : "";
  if (!jobId || jobId.length > 120) return { ok: false, error: "Offre invalide." };
  if (!isFeedbackReasonCode(input.reason)) {
    return { ok: false, error: "Choisissez un motif dans la liste proposée." };
  }
  const comment = typeof input.comment === "string" ? input.comment.trim() : "";
  if (comment.length > FEEDBACK_COMMENT_MAX) {
    return { ok: false, error: `Le commentaire est limité à ${FEEDBACK_COMMENT_MAX} caractères.` };
  }
  return { ok: true, value: { jobId, reason: input.reason, comment: comment || null } };
}

/** Relit la valeur persistée de façon défensive : entrées invalides ignorées, doublons fusionnés. */
export function parseDismissedOffers(value: unknown): DismissedOffer[] {
  const rawList = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { dismissed?: unknown }).dismissed)
      ? ((value as { dismissed: unknown[] }).dismissed)
      : [];
  const byJobId = new Map<string, DismissedOffer>();
  for (const raw of rawList) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const validated = validateDismissInput(record);
    if (!validated.ok) continue;
    const dismissedAt =
      typeof record.dismissedAt === "string" && Number.isFinite(Date.parse(record.dismissedAt))
        ? record.dismissedAt
        : new Date(0).toISOString();
    byJobId.set(validated.value.jobId, { ...validated.value, dismissedAt });
  }
  return [...byJobId.values()]
    .sort((a, b) => Date.parse(b.dismissedAt) - Date.parse(a.dismissedAt))
    .slice(0, DISMISSED_OFFERS_MAX);
}

export function applyDismiss(
  current: DismissedOffer[],
  entry: { jobId: string; reason: FeedbackReasonCode; comment: string | null },
  now: Date = new Date(),
): DismissedOffer[] {
  const next = current.filter((item) => item.jobId !== entry.jobId);
  next.unshift({ ...entry, dismissedAt: now.toISOString() });
  return next.slice(0, DISMISSED_OFFERS_MAX);
}

export function applyRestore(current: DismissedOffer[], jobId: string): DismissedOffer[] {
  return current.filter((item) => item.jobId !== jobId);
}

// --- Permissions + service (store injecté, testable sans base) ---

export type CandidateActor = { userId: string; role: string };

export interface JobFeedbackStore {
  read(userId: string): Promise<unknown>;
  write(userId: string, dismissed: DismissedOffer[]): Promise<void>;
}

function assertOwnCandidate(actor: CandidateActor, targetUserId?: string): void {
  if (!actor.userId || actor.role !== "CANDIDAT") {
    throw new Error("Accès réservé au candidat connecté.");
  }
  if (targetUserId !== undefined && targetUserId !== actor.userId) {
    throw new Error("Vous ne pouvez gérer que vos propres recommandations.");
  }
}

export async function listDismissedOffers(
  store: JobFeedbackStore,
  actor: CandidateActor,
  targetUserId?: string,
): Promise<DismissedOffer[]> {
  assertOwnCandidate(actor, targetUserId);
  return parseDismissedOffers(await store.read(actor.userId));
}

export async function dismissOffer(
  store: JobFeedbackStore,
  actor: CandidateActor,
  input: { jobId?: unknown; reason?: unknown; comment?: unknown; targetUserId?: string },
  now: Date = new Date(),
): Promise<DismissedOffer[]> {
  assertOwnCandidate(actor, input.targetUserId);
  const validated = validateDismissInput(input);
  if (!validated.ok) throw new Error(validated.error);
  const current = parseDismissedOffers(await store.read(actor.userId));
  const next = applyDismiss(current, validated.value, now);
  await store.write(actor.userId, next);
  return next;
}

export async function restoreOffer(
  store: JobFeedbackStore,
  actor: CandidateActor,
  input: { jobId?: unknown; targetUserId?: string },
): Promise<DismissedOffer[]> {
  assertOwnCandidate(actor, input.targetUserId);
  const jobId = typeof input.jobId === "string" ? input.jobId.trim() : "";
  if (!jobId || jobId.length > 120) throw new Error("Offre invalide.");
  const current = parseDismissedOffers(await store.read(actor.userId));
  const next = applyRestore(current, jobId);
  await store.write(actor.userId, next);
  return next;
}

// --- Filtres de recherche ---

export type OfferSort = "score" | "date";

export type CandidateOfferFilters = {
  query: string;
  sectorCode: string | null;
  subCategoryCode: string | null;
  location: string;
  minScore: number;
  sort: OfferSort;
};

export const DEFAULT_OFFER_FILTERS: CandidateOfferFilters = {
  query: "",
  sectorCode: null,
  subCategoryCode: null,
  location: "",
  minScore: 0,
  sort: "score",
};

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/**
 * Analyse les paramètres d'URL : codes taxonomie validés contre le
 * référentiel unique (un code inconnu est ignoré, jamais transmis à la
 * base), score borné 0-100, textes bornés.
 */
export function parseOfferFilters(
  params: Record<string, string | string[] | undefined>,
): CandidateOfferFilters {
  const sectorCodeRaw = firstParam(params.secteur).trim().toUpperCase();
  const sector = RP_TAXONOMY.find((node) => node.code === sectorCodeRaw) ?? null;
  const subCategoryCodeRaw = firstParam(params.sousCategorie).trim().toUpperCase();
  const subCategory =
    sector?.subcategories.find((sub) => sub.code === subCategoryCodeRaw) ?? null;

  const minScoreRaw = Number.parseInt(firstParam(params.scoreMin), 10);
  const minScore = Number.isFinite(minScoreRaw)
    ? Math.max(0, Math.min(100, minScoreRaw))
    : 0;

  return {
    query: firstParam(params.q).trim().slice(0, 120),
    sectorCode: sector?.code ?? null,
    subCategoryCode: subCategory?.code ?? null,
    location: firstParam(params.lieu).trim().slice(0, 120),
    minScore,
    sort: firstParam(params.tri) === "date" ? "date" : "score",
  };
}

export type SearchableOffer = {
  jobId: string;
  title: string;
  companyName: string;
  location: string | null;
  description: string | null;
  requiredSkills: string[];
  categoryCode: string | null;
  subCategoryCode: string | null;
  score: number;
  createdAt: Date | string;
};

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * Applique filtres + tri + masquage des offres écartées.
 * Le mot-clé cherche dans intitulé, entreprise, description et compétences
 * requises (insensible aux accents et à la casse, tous les mots requis).
 */
export function filterAndSortOffers<T extends SearchableOffer>(
  offers: T[],
  filters: CandidateOfferFilters,
  dismissedJobIds: ReadonlySet<string> = new Set(),
): T[] {
  const queryWords = normalizeText(filters.query).split(/\s+/).filter(Boolean);
  const locationNeedle = normalizeText(filters.location);

  const filtered = offers.filter((offer) => {
    if (dismissedJobIds.has(offer.jobId)) return false;
    if (offer.score < filters.minScore) return false;
    if (filters.sectorCode && offer.categoryCode !== filters.sectorCode) return false;
    if (filters.subCategoryCode && offer.subCategoryCode !== filters.subCategoryCode) return false;
    if (locationNeedle && !normalizeText(offer.location ?? "").includes(locationNeedle)) return false;
    if (queryWords.length > 0) {
      const haystack = normalizeText(
        [offer.title, offer.companyName, offer.description ?? "", offer.location ?? "", ...offer.requiredSkills].join(" "),
      );
      if (!queryWords.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });

  const createdAtMs = (offer: T) => {
    const time = offer.createdAt instanceof Date ? offer.createdAt.getTime() : Date.parse(offer.createdAt);
    return Number.isFinite(time) ? time : 0;
  };

  return filtered.sort((a, b) =>
    filters.sort === "date"
      ? createdAtMs(b) - createdAtMs(a) || b.score - a.score
      : b.score - a.score || createdAtMs(b) - createdAtMs(a),
  );
}

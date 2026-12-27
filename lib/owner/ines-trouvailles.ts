// Ines — trouvailles OWNER (même manière que les appels d'offres Studio) :
// Ines trouve offres et profils via le sourcing/matching existants, l'OWNER
// accepte ou refuse chaque trouvaille, l'acceptation crée directement le
// dossier et lance le processus, le refus motivé est journalisé.
// Aucun contact automatique, anonymisation préservée, Ines OWNER seul.
// Aucune migration : statuts existants + journal d'audit existant.

export const INES_TROUVAILLES_HREF = "/espace/owner/ines/trouvailles";

/** Offres prêtes à décider : qualifiées/matchées par le pipeline existant. */
export const PENDING_OFFER_STATUSES = ["QUALIFIED", "MATCHING"] as const;
/** Offres en qualification : décidables par l'OWNER, qualification complétée dans le dossier (jamais un blocage). */
export const QUALIFYING_OFFER_STATUSES = ["DETECTED", "A_QUALIFIER", "QUALIFYING"] as const;
/** Profils sourcés en attente de décision OWNER. */
export const PENDING_PROFILE_STATUSES = ["DETECTED", "REVIEWING", "MATCHED"] as const;

export type TrouvailleKind = "OFFER" | "PROFILE";
export type TrouvailleDecision = "ACCEPT" | "REFUSE";

export type TrouvailleDecisionInput = {
  kind: TrouvailleKind;
  id: string;
  decision: TrouvailleDecision;
  reason: string | null;
};

export function parseTrouvailleDecisionInput(input: unknown): TrouvailleDecisionInput | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  const kind = record.kind;
  const decision = record.decision;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  const reason = typeof record.reason === "string" ? record.reason.trim() : "";
  if (kind !== "OFFER" && kind !== "PROFILE") return null;
  if (decision !== "ACCEPT" && decision !== "REFUSE") return null;
  if (!id || id.length > 128) return null;
  // Refus toujours motivé : motif obligatoire, borné, journalisé.
  if (decision === "REFUSE" && (reason.length < 3 || reason.length > 500)) return null;
  if (reason.length > 500) return null;
  return { kind, id, decision, reason: reason || null };
}

/** Étiquette anonymisée d'un profil sourcé : jamais de nom dans la file Ines. */
export function anonymizedProfileLabel(id: string): string {
  return `Profil #${id.slice(-6).toUpperCase()}`;
}

export function buildTrouvailleJournal(
  input: TrouvailleDecisionInput,
  extra: Record<string, unknown> = {},
) {
  return {
    action: input.decision === "ACCEPT" ? "INES_TROUVAILLE_ACCEPTED" : "INES_TROUVAILLE_REFUSED",
    targetType: input.kind === "OFFER" ? "EXTERNAL_JOB_OPPORTUNITY" : "SOURCED_CANDIDATE",
    targetId: input.id,
    details: {
      assistant: "Ines",
      kind: input.kind,
      decision: input.decision,
      reason: input.reason,
      // Garde-fous prouvés dans le journal : jamais de contact automatique,
      // identité jamais exposée hors espace OWNER par cette décision.
      automaticContact: false,
      identityDisclosed: false,
      ...extra,
    },
  };
}

/** Où se trouve le dossier créé après acceptation (lien OWNER direct). */
export function dossierHrefFor(input: TrouvailleDecisionInput): string {
  return input.kind === "OFFER"
    ? `/espace/owner/offres-vivier/${input.id}/dossier`
    : "/espace/owner/sourcing/qualification";
}

// Pôle 2 — qualification d'une demande entreprise et libellés client.
// Aucun tarif, délai ou engagement n'est défini ici : les tranches sont
// déclarées par l'entreprise à titre indicatif, l'arbitrage commercial
// reste OWNER (devis). Listes fermées, validation serveur fail-closed.

export const TECH_SERVICE_TYPES = [
  "SITE_WEB", "E_COMMERCE", "SAAS", "CRM", "PORTAIL",
  "APPLICATION_METIER", "INTEGRATION", "AUTRE",
] as const;

export const TECH_BUDGET_BANDS = [
  "NON_DEFINI", "MOINS_10K", "10K_30K", "30K_60K", "PLUS_60K",
] as const;

export const TECH_TIMELINES = [
  "NON_DEFINI", "MOINS_1_MOIS", "1_3_MOIS", "3_6_MOIS", "PLUS_6_MOIS",
] as const;

export const TECH_AUDIENCES = [
  "INTERNE", "CLIENTS", "PARTENAIRES", "MIXTE", "NON_DEFINI",
] as const;

export type TechQualification = {
  budgetBand: string;
  timeline: string;
  audience: string;
  keyFeatures: string | null;
  existingTools: string | null;
};

const bounded = (value: unknown, max: number): string | null | undefined => {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max) return undefined;
  return trimmed || null;
};

const inList = (value: unknown, list: readonly string[]): string | undefined => {
  if (value === undefined || value === null || value === "") return "NON_DEFINI";
  return typeof value === "string" && list.includes(value) ? value : undefined;
};

/** Retourne null si la qualification fournie est invalide. */
export function parseTechQualification(input: unknown): TechQualification | null {
  if (input === undefined || input === null) {
    return { budgetBand: "NON_DEFINI", timeline: "NON_DEFINI", audience: "NON_DEFINI", keyFeatures: null, existingTools: null };
  }
  if (typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const budgetBand = inList(raw.budgetBand, TECH_BUDGET_BANDS);
  const timeline = inList(raw.timeline, TECH_TIMELINES);
  const audience = inList(raw.audience, TECH_AUDIENCES);
  const keyFeatures = bounded(raw.keyFeatures, 1000);
  const existingTools = bounded(raw.existingTools, 500);
  if (!budgetBand || !timeline || !audience || keyFeatures === undefined || existingTools === undefined) return null;
  return { budgetBand, timeline, audience, keyFeatures, existingTools };
}

export const TECH_REQUEST_STATUS_LABELS: Record<string, string> = {
  NOUVEAU: "Reçue",
  A_QUALIFIER: "En qualification",
  QUALIFIE: "Qualifiée",
  CONTACTE: "Échange en cours",
  CDC_RECU: "Besoin reçu, en analyse",
  CHIFFRAGE: "Étude en cours",
  PROPOSITION: "Proposition en préparation",
  SIGNE: "Projet lancé",
  ABANDONNE: "Clôturée",
};

export const TECH_PROJECT_STATUS_LABELS: Record<string, string> = {
  CADRAGE: "Cadrage",
  DEVELOPPEMENT: "Développement",
  RECETTE: "Recette",
  LIVRE: "Livré",
  MAINTENANCE: "Maintenance",
  CLOTURE: "Clôturé",
};

export const techStatusLabel = (status: string): string =>
  TECH_REQUEST_STATUS_LABELS[status] ?? TECH_PROJECT_STATUS_LABELS[status] ?? status.replaceAll("_", " ").toLowerCase();

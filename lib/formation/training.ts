// Pôle 3 — Formation & accompagnement IA (cadrage #422, intégration #457).
// Aucun programme, tarif, durée, certification ni engagement n'est défini ici :
// ces éléments restent à arbitrer par l'OWNER.
export const TRAINING_FAMILIES = [
  { code: "DECOUVRIR_IA", label: "Découvrir et comprendre l'IA", description: "Principes, IA générative, usages professionnels, limites, bonnes pratiques et vigilance." },
  { code: "MAITRISER_OUTILS", label: "Maîtriser les outils", description: "Assistants IA, rédaction, analyse, synthèse, recherche, productivité et collaboration." },
  { code: "AUTOMATISER", label: "Automatiser son activité", description: "Automatisation des tâches, workflows, intégration d'outils et optimisation des processus." },
  { code: "IA_METIER", label: "Utiliser l'IA dans son métier", description: "Parcours adaptés notamment aux RH, au commerce, à la gestion, à l'administration, à l'industrie et aux services." },
  { code: "EXPERTISE", label: "Expertise et perfectionnement", description: "Agents IA, projets avancés, gouvernance, sécurité, intégrations et accompagnement technique." },
] as const;
export const TRAINING_FORMATS = [
  { code: "PONCTUELLE", label: "Formation ponctuelle" },
  { code: "PARCOURS_METIER", label: "Parcours métier" },
  { code: "ACCOMPAGNEMENT", label: "Accompagnement d'entreprise" },
] as const;
export const TRAINING_MODALITIES = ["PRESENTIEL", "DISTANCIEL", "HYBRIDE", "A_DEFINIR"] as const;
export const TRAINING_LEVELS = ["DEBUTANT", "INTERMEDIAIRE", "AVANCE", "MIXTE", "A_EVALUER"] as const;
export const TRAINER_CATEGORIES = [
  { code: "INDEPENDANT", label: "Formateur indépendant" },
  { code: "ORGANISME", label: "Organisme de formation" },
  { code: "EXPERT_CERTIFIE", label: "Expert certifié" },
  { code: "INTERNE", label: "Formateur interne" },
] as const;
// Statuts demande entreprise (parcours cadrage §5) et candidature formateur (§3.3).
export const TRAINING_REQUEST_STATUSES = ["NOUVELLE", "DIAGNOSTIC", "PROPOSITION", "PLANIFIEE", "EN_COURS", "BILAN", "CLOTUREE", "REFUSEE"] as const;
export const TRAINER_APPLICATION_STATUSES = ["EN_ATTENTE_VERIFICATION", "VALIDEE", "SUSPENDUE", "REFUSEE"] as const;
export type TrainingStatus = (typeof TRAINING_REQUEST_STATUSES)[number] | (typeof TRAINER_APPLICATION_STATUSES)[number];

const TRANSITIONS: Record<string, readonly string[]> = {
  NOUVELLE: ["DIAGNOSTIC", "REFUSEE"],
  DIAGNOSTIC: ["PROPOSITION", "REFUSEE"],
  PROPOSITION: ["PLANIFIEE", "REFUSEE"],
  PLANIFIEE: ["EN_COURS", "REFUSEE"],
  EN_COURS: ["BILAN"],
  BILAN: ["CLOTUREE"],
  CLOTUREE: [],
  REFUSEE: ["NOUVELLE"],
  EN_ATTENTE_VERIFICATION: ["VALIDEE", "SUSPENDUE", "REFUSEE"],
  VALIDEE: ["SUSPENDUE"],
  SUSPENDUE: ["EN_ATTENTE_VERIFICATION", "REFUSEE"],
};
export function canTransitionTraining(from: string, to: string): boolean {
  return (TRANSITIONS[from] ?? []).includes(to);
}

const familyCodes = new Set<string>(TRAINING_FAMILIES.map((f) => f.code));
const formatCodes = new Set<string>(TRAINING_FORMATS.map((f) => f.code));
const categoryCodes = new Set<string>(TRAINER_CATEGORIES.map((c) => c.code));
function text(v: unknown, min: number, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length >= min && t.length <= max ? t : null;
}
export type CompanyTrainingInput = {
  family: string; format: string; modality: string; level: string;
  headcount: number; services: string; objectives: string; constraints?: string;
};
export function parseCompanyTrainingInput(raw: unknown): CompanyTrainingInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const family = text(r.family, 1, 40), format = text(r.format, 1, 40);
  const modality = text(r.modality, 1, 20), level = text(r.level, 1, 20);
  const services = text(r.services, 2, 300), objectives = text(r.objectives, 10, 3000);
  const constraints = r.constraints === undefined || r.constraints === "" ? undefined : text(r.constraints, 1, 1500) ?? undefined;
  const headcount = typeof r.headcount === "number" ? r.headcount : Number(r.headcount);
  if (!family || !familyCodes.has(family) || !format || !formatCodes.has(format)) return null;
  if (!modality || !(TRAINING_MODALITIES as readonly string[]).includes(modality)) return null;
  if (!level || !(TRAINING_LEVELS as readonly string[]).includes(level)) return null;
  if (!services || !objectives || !Number.isInteger(headcount) || headcount < 1 || headcount > 100000) return null;
  return { family, format, modality, level, headcount, services, objectives, constraints };
}
export type TrainerApplicationInput = {
  category: string; presentation: string; expertise: string; zones: string; modality: string; languages?: string;
};
export function parseTrainerApplicationInput(raw: unknown): TrainerApplicationInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const category = text(r.category, 1, 40), modality = text(r.modality, 1, 20);
  const presentation = text(r.presentation, 20, 3000), expertise = text(r.expertise, 5, 1500), zones = text(r.zones, 2, 500);
  const languages = r.languages === undefined || r.languages === "" ? undefined : text(r.languages, 1, 300) ?? undefined;
  if (!category || !categoryCodes.has(category) || !modality || !(TRAINING_MODALITIES as readonly string[]).includes(modality)) return null;
  if (!presentation || !expertise || !zones) return null;
  return { category, presentation, expertise, zones, modality, languages };
}

// Pôle 3 — Matching formateur ↔ mission explicable (après les fondations
// #466, cadrage #422/#457). Fonction pure et déterministe : aucun accès base,
// aucun fournisseur IA, aucune donnée personnelle en entrée au-delà des
// éléments professionnels déclarés du profil complémentaire.
//
// Barème documenté, total 100 points :
//   expertise (famille + objectifs, jetons entiers) .... 40 (20 + 20)
//   modalité ............................................ 15
//   zones (si la mission les précise) ................... 10
//   langues (si la mission les précise) ................. 10
//   possibilités de disponibilité agrégées (jours/30 j).. 15
//   justificatifs acceptés (compteur, jamais le contenu)  5
//   catégorie ↔ format de mission .......................  5
// Un critère dont la donnée mission ou formateur est absente n'est PAS
// évalué : il est listé dans `notEvaluated`, ne rapporte ni ne retire de
// point, et le score est rapporté au maximum réellement évalué.
// Seuls les profils VERIFIE sont éligibles. Aucun tarif, aucune commission,
// aucune certification n'entre dans le calcul : ces conditions restent à
// arbitrer par l'OWNER.
import { anonymizedTrainer, type AnonymizedTrainer } from "./foundations";
import { TRAINING_FAMILIES } from "./training";

export const MATCHING_CRITERIA = [
  { code: "EXPERTISE", label: "Expertise (famille et objectifs)", maxPoints: 40 },
  { code: "MODALITE", label: "Modalité", maxPoints: 15 },
  { code: "ZONES", label: "Zones d'intervention", maxPoints: 10 },
  { code: "LANGUES", label: "Langues", maxPoints: 10 },
  { code: "DISPONIBILITE", label: "Possibilités de disponibilité (jours agrégés)", maxPoints: 15 },
  { code: "JUSTIFICATIFS", label: "Justificatifs acceptés (compteur)", maxPoints: 5 },
  { code: "CATEGORIE", label: "Catégorie et format de mission", maxPoints: 5 },
] as const;
export type MatchingCriterionCode = (typeof MATCHING_CRITERIA)[number]["code"];

export type MatchingMission = {
  family: string;
  format: string;
  modality: string;
  objectives: string;
  // Absents du modèle mission actuel : évalués uniquement si la demande
  // d'origine les précise, sinon listés non évalués (jamais devinés).
  zones?: string | null;
  languages?: string | null;
};

export type MatchingTrainer = {
  displayCode: string;
  category: string;
  verificationStatus: string;
  expertise: string;
  zones: string;
  modality: string;
  languages: string | null;
  publicHeadline: string | null;
  // Compteur de justificatifs au statut ACCEPTE : jamais nom ni contenu.
  acceptedDocumentsCount?: number;
  // Jours de disponibilité agrégés sur 30 jours (compteur de jours, calculé
  // côté serveur via aggregateAvailabilityPossibilities) : jamais le
  // calendrier privé ni les horaires.
  availableDaysNext30?: number;
};

export type MatchingCriterionResult = {
  code: MatchingCriterionCode;
  label: string;
  points: number;
  maxPoints: number;
  reasons: string[];
  gaps: string[];
};

export type TrainerMatch = {
  trainer: AnonymizedTrainer;
  eligible: boolean;
  ineligibilityReason: string | null;
  // Points obtenus, maximum réellement évalué, et score rapporté à ce
  // maximum (null si non éligible ou aucun critère évaluable).
  points: number;
  evaluatedMaxPoints: number;
  scorePercent: number | null;
  criteria: MatchingCriterionResult[];
  notEvaluated: { code: MatchingCriterionCode; label: string; maxPoints: number; reason: string }[];
  reasons: string[];
  gaps: string[];
};

// ─── Jetons entiers, sans faux positifs ────────────────────────────────────
// Normalisation accents/casse, découpage sur tout non-alphanumérique,
// égalité stricte de jeton : « automatisation » ne matche pas
// « automatique », « ia » ne matche pas « via ». Mots vides français retirés.
const STOPWORDS = new Set([
  "avec", "pour", "dans", "sur", "les", "des", "une", "aux", "par", "plus",
  "qui", "que", "est", "sont", "leur", "leurs", "cette", "ces", "nos", "vos",
  "notre", "votre", "nous", "vous", "ils", "elles", "afin", "ainsi", "chez",
  "entre", "vers", "sans", "sous", "tout", "tous", "toute", "toutes", "tres",
  "aussi", "comme", "mais", "donc", "alors", "lors", "depuis", "pendant",
  "formation", "formations", "former", "equipe", "equipes", "entreprise",
  "entreprises", "salarie", "salaries", "collaborateur", "collaborateurs",
  "objectif", "objectifs", "besoin", "besoins", "niveau", "atelier", "ateliers",
  "session", "sessions", "programme", "parcours", "accompagnement",
]);

export function tokenizeMatchingText(text: string): Set<string> {
  const normalized = text
    .toLocaleLowerCase("fr-FR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ");
  const tokens = new Set<string>();
  for (const token of normalized.split(" ")) {
    if (!token || STOPWORDS.has(token)) continue;
    // Jetons courts écartés (faux positifs), sauf « ia » qui est le sujet.
    if (token.length < 3 && token !== "ia") continue;
    tokens.add(token);
  }
  return tokens;
}

// Mots-clés de famille issus des libellés/descriptions du cadrage
// (lib/formation/training.ts), jetons entiers uniquement.
const FAMILY_KEYWORDS: Record<string, string[]> = {
  DECOUVRIR_IA: ["ia", "generative", "principes", "usages", "limites", "vigilance", "decouvrir", "comprendre"],
  MAITRISER_OUTILS: ["outils", "assistants", "redaction", "analyse", "synthese", "recherche", "productivite", "collaboration"],
  AUTOMATISER: ["automatisation", "automatiser", "workflows", "integration", "optimisation", "processus", "taches"],
  IA_METIER: ["metier", "rh", "commerce", "gestion", "administration", "industrie", "services", "ia"],
  EXPERTISE: ["agents", "gouvernance", "securite", "integrations", "technique", "avances", "expertise", "perfectionnement"],
};

// Affinité catégorie ↔ format, transparente et révisable par l'OWNER :
// ce n'est ni un tarif ni un engagement, seulement un signal de classement.
const CATEGORY_FORMAT_POINTS: Record<string, Record<string, number>> = {
  PONCTUELLE: { INDEPENDANT: 5, EXPERT_CERTIFIE: 5, ORGANISME: 3, INTERNE: 2 },
  PARCOURS_METIER: { ORGANISME: 5, EXPERT_CERTIFIE: 5, INDEPENDANT: 3, INTERNE: 3 },
  ACCOMPAGNEMENT: { ORGANISME: 5, EXPERT_CERTIFIE: 4, INDEPENDANT: 3, INTERNE: 2 },
};

const NATIONWIDE_TOKENS = new Set(["france", "national", "nationale", "partout", "entiere", "hexagone"]);

function criterion(
  code: MatchingCriterionCode, points: number, reasons: string[], gaps: string[],
): MatchingCriterionResult {
  const def = MATCHING_CRITERIA.find((c) => c.code === code)!;
  return { code, label: def.label, points, maxPoints: def.maxPoints, reasons, gaps };
}

export function scoreTrainerForMission(mission: MatchingMission, trainer: MatchingTrainer): TrainerMatch {
  const anonymized = anonymizedTrainer(trainer);
  if (trainer.verificationStatus !== "VERIFIE") {
    return {
      trainer: anonymized,
      eligible: false,
      ineligibilityReason: `Profil non vérifié (statut ${trainer.verificationStatus}) : seuls les profils VERIFIE sont éligibles au matching.`,
      points: 0,
      evaluatedMaxPoints: 0,
      scorePercent: null,
      criteria: [],
      notEvaluated: [],
      reasons: [],
      gaps: [`Non éligible : statut ${trainer.verificationStatus}.`],
    };
  }

  const criteria: MatchingCriterionResult[] = [];
  const notEvaluated: TrainerMatch["notEvaluated"] = [];
  const skip = (code: MatchingCriterionCode, reason: string) => {
    const def = MATCHING_CRITERIA.find((c) => c.code === code)!;
    notEvaluated.push({ code, label: def.label, maxPoints: def.maxPoints, reason });
  };

  // Expertise : famille (20, plein à 3 mots-clés de famille présents) +
  // objectifs (20, couverture des jetons d'objectifs plafonnée à 8 jetons
  // pour ne pas pénaliser les objectifs détaillés).
  const expertiseTokens = tokenizeMatchingText(`${trainer.expertise} ${trainer.publicHeadline ?? ""}`);
  const familyKeywords = FAMILY_KEYWORDS[mission.family]
    ?? [...tokenizeMatchingText(TRAINING_FAMILIES.find((f) => f.code === mission.family)?.description ?? "")];
  const familyHits = familyKeywords.filter((k) => expertiseTokens.has(k));
  const familyPoints = Math.round(20 * Math.min(1, familyHits.length / 3));
  const objectiveTokens = tokenizeMatchingText(mission.objectives);
  const objectiveHits = [...objectiveTokens].filter((t) => expertiseTokens.has(t));
  const objectivePoints = objectiveTokens.size === 0
    ? 0
    : Math.round(20 * Math.min(1, objectiveHits.length / Math.min(objectiveTokens.size, 8)));
  criteria.push(criterion("EXPERTISE", familyPoints + objectivePoints,
    [
      ...(familyHits.length ? [`Mots-clés de la famille présents dans l'expertise déclarée : ${familyHits.join(", ")}.`] : []),
      ...(objectiveHits.length ? [`Jetons des objectifs retrouvés dans l'expertise déclarée : ${objectiveHits.join(", ")}.`] : []),
    ],
    [
      ...(familyHits.length === 0 ? ["Aucun mot-clé de la famille de formation dans l'expertise déclarée."] : []),
      ...(objectiveHits.length === 0 ? ["Aucun jeton des objectifs retrouvé dans l'expertise déclarée."] : []),
    ]));

  // Modalité : exacte 15, hybride compatible 10, incompatible 0.
  // A_DEFINIR d'un côté ou de l'autre : critère non évalué, jamais deviné.
  if (mission.modality === "A_DEFINIR" || trainer.modality === "A_DEFINIR") {
    skip("MODALITE", "Modalité à définir côté mission ou formateur : critère non évalué.");
  } else if (mission.modality === trainer.modality) {
    criteria.push(criterion("MODALITE", 15, [`Modalité identique (${mission.modality}).`], []));
  } else if (mission.modality === "HYBRIDE" || trainer.modality === "HYBRIDE") {
    criteria.push(criterion("MODALITE", 10,
      [`Modalité hybride compatible avec ${mission.modality === "HYBRIDE" ? trainer.modality : mission.modality}.`], []));
  } else {
    criteria.push(criterion("MODALITE", 0, [],
      [`Modalité formateur ${trainer.modality} incompatible avec la mission ${mission.modality}.`]));
  }

  // Zones : uniquement si la mission précise une zone.
  const missionZones = mission.zones?.trim() ? tokenizeMatchingText(mission.zones) : null;
  if (!missionZones || missionZones.size === 0) {
    skip("ZONES", "Zone non précisée pour la mission : critère non évalué.");
  } else {
    const trainerZones = tokenizeMatchingText(trainer.zones);
    const nationwide = [...trainerZones].some((t) => NATIONWIDE_TOKENS.has(t));
    const zoneHits = [...missionZones].filter((t) => trainerZones.has(t));
    const points = nationwide ? 10 : Math.round(10 * Math.min(1, zoneHits.length / missionZones.size));
    criteria.push(criterion("ZONES", points,
      nationwide ? ["Zone d'intervention déclarée nationale."] : zoneHits.length ? [`Zones communes : ${zoneHits.join(", ")}.`] : [],
      points === 0 ? ["Aucune zone commune entre la mission et les zones déclarées."] : []));
  }

  // Langues : uniquement si la mission les précise et si le formateur les a
  // déclarées ; sinon non évalué (absence neutre).
  const missionLanguages = mission.languages?.trim() ? tokenizeMatchingText(mission.languages) : null;
  if (!missionLanguages || missionLanguages.size === 0) {
    skip("LANGUES", "Langues non précisées pour la mission : critère non évalué.");
  } else if (!trainer.languages?.trim()) {
    skip("LANGUES", "Langues non déclarées par le formateur : critère non évalué.");
  } else {
    const trainerLanguages = tokenizeMatchingText(trainer.languages);
    const languageHits = [...missionLanguages].filter((t) => trainerLanguages.has(t));
    const points = Math.round(10 * Math.min(1, languageHits.length / missionLanguages.size));
    criteria.push(criterion("LANGUES", points,
      languageHits.length ? [`Langues communes déclarées : ${languageHits.join(", ")}.`] : [],
      points === 0 ? ["Aucune langue commune déclarée."] : []));
  }

  // Disponibilité : compteur de jours agrégés sur 30 jours, plein à 5 jours.
  // Le calendrier privé et les horaires ne sont jamais utilisés ni exposés.
  if (trainer.availableDaysNext30 === undefined) {
    skip("DISPONIBILITE", "Possibilités de disponibilité non fournies : critère non évalué.");
  } else {
    const days = Math.max(0, Math.floor(trainer.availableDaysNext30));
    const points = Math.round(15 * Math.min(1, days / 5));
    criteria.push(criterion("DISPONIBILITE", points,
      days > 0 ? [`${days} jour(s) de possibilité agrégée sur les 30 prochains jours.`] : [],
      days === 0 ? ["Aucun jour de possibilité agrégée sur les 30 prochains jours."] : []));
  }

  // Justificatifs : compteur acceptés uniquement, plein à 2.
  if (trainer.acceptedDocumentsCount === undefined) {
    skip("JUSTIFICATIFS", "Compteur de justificatifs acceptés non fourni : critère non évalué.");
  } else {
    const count = Math.max(0, Math.floor(trainer.acceptedDocumentsCount));
    const points = Math.round(5 * Math.min(1, count / 2));
    criteria.push(criterion("JUSTIFICATIFS", points,
      count > 0 ? [`${count} justificatif(s) accepté(s) par le cabinet (compteur uniquement).`] : [],
      count === 0 ? ["Aucun justificatif accepté à ce jour."] : []));
  }

  // Catégorie ↔ format.
  const categoryPoints = CATEGORY_FORMAT_POINTS[mission.format]?.[trainer.category];
  if (categoryPoints === undefined) {
    skip("CATEGORIE", "Format ou catégorie hors référentiel : critère non évalué.");
  } else {
    criteria.push(criterion("CATEGORIE", categoryPoints,
      [`Catégorie ${trainer.category} pour un format ${mission.format} : affinité documentée ${categoryPoints}/5.`], []));
  }

  const points = criteria.reduce((sum, c) => sum + c.points, 0);
  const evaluatedMaxPoints = criteria.reduce((sum, c) => sum + c.maxPoints, 0);
  return {
    trainer: anonymized,
    eligible: true,
    ineligibilityReason: null,
    points,
    evaluatedMaxPoints,
    scorePercent: evaluatedMaxPoints > 0 ? Math.round((100 * points) / evaluatedMaxPoints) : null,
    criteria,
    notEvaluated,
    reasons: criteria.flatMap((c) => c.reasons),
    gaps: criteria.flatMap((c) => c.gaps),
  };
}

// Classement déterministe : éligibles d'abord, score rapporté décroissant,
// puis points bruts, puis code anonymisé (stable, sans donnée personnelle).
export function rankTrainersForMission(mission: MatchingMission, trainers: MatchingTrainer[]): TrainerMatch[] {
  return trainers
    .map((trainer) => scoreTrainerForMission(mission, trainer))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      const scoreDiff = (b.scorePercent ?? -1) - (a.scorePercent ?? -1);
      if (scoreDiff !== 0) return scoreDiff;
      if (b.points !== a.points) return b.points - a.points;
      return a.trainer.displayCode.localeCompare(b.trainer.displayCode);
    });
}

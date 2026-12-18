import type { WorkspaceAssistantAnswer, WorkspaceAssistantRole } from "./workspace-assistant";

/**
 * Assistant au-delà de la navigation (Lot 4 Pôle 1).
 *
 * Principes :
 * - Réponses construites uniquement à partir d'un snapshot de données
 *   réelles, chargé côté serveur dans le périmètre autorisé du rôle
 *   (propre dossier candidat, propre entreprise, agrégats OWNER/ADMIN
 *   autorisés). Aucun chiffre, score ou fait n'est inventé : une donnée
 *   absente donne un repli explicite.
 * - Le traitement dossier est 100 % local. Aucune donnée personnelle
 *   n'est envoyée à un fournisseur externe : le payload minimisé ci-dessous
 *   n'existe que sous consentement explicite et ne contient que des codes
 *   taxonomiques et des compteurs, jamais d'identité ni de texte libre.
 */

export type AssistantDossierIntent =
  | "my_dossier"
  | "cv_correction"
  | "matching_explanation"
  | "operations_overview";

export type CandidateDossierSnapshot = {
  exists: boolean;
  headlinePresent: boolean;
  bioPresent: boolean;
  locationPresent: boolean;
  skillsCount: number;
  experienceYears: number | null;
  sectorCode: string | null;
  subCategoryCodes: string[];
  hasCvDocument: boolean;
  documentsCount: number;
  applicationsByStatus: Record<string, number>;
  applicationJobs: Array<{ title: string; status: string; categoryCode: string | null; subCategoryCode: string | null }>;
};

export type CompanyDossierSnapshot = {
  exists: boolean;
  jobsByStatus: Record<string, number>;
  applicationsByStatus: Record<string, number>;
  jobCategoryCodes: string[];
};

export type OperationsSnapshot = {
  candidates: number;
  companies: number;
  openJobs: number;
  applications: number;
  cvIntakesPending: number;
};

function normalize(message: string): string {
  return message
    .toLocaleLowerCase("fr-FR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’']/g, " ")
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectAssistantDossierIntent(
  role: WorkspaceAssistantRole,
  message: string,
): AssistantDossierIntent | null {
  const text = normalize(message);
  const matching = /\b(pourquoi|explique|explication|comprendre|detail|details)\b.*\b(matching|score|correspondance|rapprochement|compatibilite)\b|\b(matching|score|correspondance)\b.*\b(pourquoi|explique|calcule|obtenu)\b/;
  if (matching.test(text)) return "matching_explanation";

  const cvCorrection = /\b(corriger|correction|ameliorer|completer|optimiser|retravailler|que manque|manque t il|points faibles)\b.*\b(cv|profil|dossier)\b|\b(cv|profil)\b.*\b(corriger|ameliorer|completer|incomplet)\b/;
  if (cvCorrection.test(text) && (role === "CANDIDAT" || role === "OWNER")) return "cv_correction";

  const operations = /\b(etat|vue|synthese|chiffres|activite|operations|pilotage|resume)\b.*\b(plateforme|activite|recrutement|dossiers|operations)\b|\b(combien de|nombre de)\b.*\b(candidats|entreprises|offres|candidatures|cv)\b/;
  if (operations.test(text) && (role === "OWNER" || role === "ADMIN" || role === "CONSULTANT")) {
    return "operations_overview";
  }

  const dossier = /\b(mon|ma|mes|notre|nos)\b.*\b(dossier|profil|cv|candidatures|offres|entreprise|etat|avancement)\b|\b(etat|avancement|resume|synthese)\b.*\b(mon|ma|mes|notre|nos|dossier|profil|candidatures)\b/;
  if (dossier.test(text)) return "my_dossier";
  return null;
}

function statusSummary(byStatus: Record<string, number>): string {
  const entries = Object.entries(byStatus).filter(([, count]) => count > 0);
  if (entries.length === 0) return "aucun élément enregistré";
  return entries.map(([status, count]) => `${status} : ${count}`).join(", ");
}

export function candidateCompleteness(snapshot: CandidateDossierSnapshot): { present: string[]; missing: string[] } {
  const checks: Array<[boolean, string]> = [
    [snapshot.headlinePresent, "intitulé professionnel"],
    [snapshot.bioPresent, "présentation synthétique"],
    [snapshot.locationPresent, "localisation"],
    [snapshot.skillsCount > 0, "compétences clés"],
    [snapshot.experienceYears !== null, "années d'expérience"],
    [snapshot.sectorCode !== null, "secteur / métier principal (code taxonomique)"],
    [snapshot.subCategoryCodes.length > 0, "sous-catégories / spécialités"],
    [snapshot.hasCvDocument, "CV déposé"],
  ];
  return {
    present: checks.filter(([ok]) => ok).map(([, label]) => label),
    missing: checks.filter(([ok]) => !ok).map(([, label]) => label),
  };
}

export function buildCandidateDossierAnswer(
  intent: AssistantDossierIntent,
  snapshot: CandidateDossierSnapshot | null,
): WorkspaceAssistantAnswer {
  if (!snapshot || !snapshot.exists) {
    return {
      answer:
        "Je n'ai trouvé aucun dossier candidat associé à votre compte : je ne peux donc rien affirmer sur son contenu. Créez ou complétez votre profil depuis votre espace candidat, puis redemandez-moi une synthèse fondée sur vos données réelles.",
      questions: [],
    };
  }
  const { present, missing } = candidateCompleteness(snapshot);
  const applicationsTotal = Object.values(snapshot.applicationsByStatus).reduce((sum, count) => sum + count, 0);

  if (intent === "cv_correction") {
    if (missing.length === 0) {
      return {
        answer: `D'après votre dossier réel, tous les éléments vérifiés sont présents (${present.join(", ")}). Je n'ai aucun manque factuel à signaler ; relisez votre présentation et vos compétences pour vérifier qu'elles décrivent fidèlement votre parcours, sans ajouter d'information non vérifiable.`,
        questions: [],
      };
    }
    return {
      answer: `D'après votre dossier réel, voici ce qui manque pour le compléter : ${missing.join(", ")}. Éléments déjà présents : ${present.length ? present.join(", ") : "aucun des éléments vérifiés"}. Complétez uniquement avec des informations exactes et vérifiables ; je ne peux pas inventer d'expérience, de compétence ou de diplôme à votre place.`,
      questions: [],
    };
  }

  if (intent === "matching_explanation") {
    const sectorLine = snapshot.sectorCode
      ? `Votre secteur déclaré est ${snapshot.sectorCode}${snapshot.subCategoryCodes.length ? ` (spécialités : ${snapshot.subCategoryCodes.join(", ")})` : ""}.`
      : "Aucun secteur n'est encore déclaré dans votre dossier, ce qui limite toute explication de correspondance métier.";
    const jobsLine = snapshot.applicationJobs.length
      ? `Vos candidatures réelles concernent : ${snapshot.applicationJobs.map((job) => `« ${job.title} » (${job.status}${job.categoryCode ? `, secteur ${job.categoryCode}` : ", secteur non renseigné"})`).join(" ; ")}.`
      : "Vous n'avez aucune candidature enregistrée : il n'existe donc aucune correspondance réelle à expliquer.";
    return {
      answer: `${sectorLine} Compétences renseignées : ${snapshot.skillsCount}. Expérience déclarée : ${snapshot.experienceYears === null ? "non renseignée" : `${snapshot.experienceYears} an(s)`}. ${jobsLine} Je n'invente aucun score : seuls les critères ci-dessus, issus de votre dossier, peuvent être commentés ; tout score affiché dans votre espace est calculé par le moteur de matching à partir de ces mêmes données.`,
      questions: [],
    };
  }

  return {
    answer: `Synthèse de votre dossier réel : secteur ${snapshot.sectorCode ?? "non renseigné"}${snapshot.subCategoryCodes.length ? `, spécialités ${snapshot.subCategoryCodes.join(", ")}` : ""} ; ${snapshot.skillsCount} compétence(s) renseignée(s) ; expérience ${snapshot.experienceYears === null ? "non renseignée" : `${snapshot.experienceYears} an(s)`} ; ${snapshot.documentsCount} document(s) dont CV ${snapshot.hasCvDocument ? "présent" : "absent"} ; ${applicationsTotal} candidature(s) (${statusSummary(snapshot.applicationsByStatus)}). ${missing.length ? `Éléments encore manquants : ${missing.join(", ")}.` : "Tous les éléments vérifiés sont présents."}`,
    questions: [],
  };
}

export function buildCompanyDossierAnswer(
  intent: AssistantDossierIntent,
  snapshot: CompanyDossierSnapshot | null,
): WorkspaceAssistantAnswer {
  if (!snapshot || !snapshot.exists) {
    return {
      answer:
        "Aucune entreprise n'est associée à votre compte dans les données accessibles : je ne peux pas produire de synthèse. Vérifiez votre rattachement entreprise ou contactez Recrutement Privé.",
      questions: [],
    };
  }
  const jobsTotal = Object.values(snapshot.jobsByStatus).reduce((sum, count) => sum + count, 0);
  const applicationsTotal = Object.values(snapshot.applicationsByStatus).reduce((sum, count) => sum + count, 0);
  if (intent === "matching_explanation") {
    return {
      answer: `Vos offres réelles couvrent les secteurs : ${snapshot.jobCategoryCodes.length ? snapshot.jobCategoryCodes.join(", ") : "aucun secteur renseigné"}. Candidatures reçues : ${applicationsTotal} (${statusSummary(snapshot.applicationsByStatus)}). Je n'invente aucun score de correspondance : l'explication se limite à ces critères réels (secteur taxonomique des offres, compétences et expérience déclarées des profils présentés).`,
      questions: [],
    };
  }
  return {
    answer: `Synthèse de votre espace entreprise réel : ${jobsTotal} offre(s) (${statusSummary(snapshot.jobsByStatus)}) ; ${applicationsTotal} candidature(s) reçue(s) (${statusSummary(snapshot.applicationsByStatus)}) ; secteurs des offres : ${snapshot.jobCategoryCodes.length ? snapshot.jobCategoryCodes.join(", ") : "non renseignés"}.`,
    questions: [],
  };
}

export function buildOperationsAnswer(snapshot: OperationsSnapshot | null): WorkspaceAssistantAnswer {
  if (!snapshot) {
    return {
      answer:
        "Les données d'activité ne sont pas accessibles avec vos autorisations actuelles : je ne produirai aucun chiffre estimé. Demandez à l'OWNER de vérifier vos droits.",
      questions: [],
    };
  }
  return {
    answer: `État réel de l'activité (agrégats, aucune donnée personnelle) : ${snapshot.candidates} dossier(s) candidat, ${snapshot.companies} entreprise(s), ${snapshot.openJobs} offre(s) ouverte(s), ${snapshot.applications} candidature(s), ${snapshot.cvIntakesPending} CV en attente de traitement. Ces compteurs sont lus à l'instant dans la plateforme ; toute action d'opération reste à valider dans les modules concernés.`,
    questions: [],
  };
}

/**
 * Payload fournisseur externe : uniquement sous consentement explicite,
 * minimisé aux codes taxonomiques et compteurs. Jamais d'identité,
 * d'email, de titre de poste ni de texte libre.
 */
export function buildMinimizedProviderPayload(
  snapshot: CandidateDossierSnapshot | null,
  consentToProvider: boolean,
): { sectorCode: string | null; subCategoryCodes: string[]; skillsCount: number; experienceYears: number | null; applicationsCount: number } | null {
  if (!consentToProvider || !snapshot || !snapshot.exists) return null;
  return {
    sectorCode: snapshot.sectorCode,
    subCategoryCodes: [...snapshot.subCategoryCodes],
    skillsCount: snapshot.skillsCount,
    experienceYears: snapshot.experienceYears,
    applicationsCount: Object.values(snapshot.applicationsByStatus).reduce((sum, count) => sum + count, 0),
  };
}

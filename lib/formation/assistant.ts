// Pôle 3 — Assistant formation local et déterministe (après les fondations
// #466 et le matching explicable). Même principe que l'assistant dossier
// Pôle 1 (lib/ai/assistant-dossier.ts) : réponses construites uniquement à
// partir d'un snapshot de données réelles chargé côté serveur dans le
// périmètre autorisé du rôle revérifié en base. Aucune donnée n'est envoyée
// à un fournisseur IA : le traitement est 100 % local, et le payload
// minimisé optionnel ne contient que des codes et des compteurs, uniquement
// sous consentement explicite (sinon null).
//
// Garde-fous : l'assistant refuse l'identité du formateur (nom, e-mail,
// coordonnées), son calendrier privé, le contenu des justificatifs, les
// tarifs/commissions, et toute certification officielle ou financement non
// arbitrés par l'OWNER. Il ne révèle jamais ce que le snapshot ne contient
// pas, et n'invente aucun chiffre.
import { MATCHING_CRITERIA } from "./matching";

export type FormationAssistantScope = "OWNER" | "ENTREPRISE" | "FORMATEUR" | "SALARIE";
export type FormationAssistantIntent = "matching" | "ma_formation" | "garde_fous" | "aide";
export type FormationAssistantRefusal =
  | "identite_formateur" | "calendrier_prive" | "justificatifs"
  | "tarifs" | "certification_financement";

export type FormationAssistantSnapshot = {
  scope: FormationAssistantScope;
  // Compteurs par statut (codes fermés), jamais de texte libre ni d'identité.
  missionsByStatus: Record<string, number>;
  trainersByStatus?: Record<string, number>;
  missionsToAssign?: number;
  // Entreprise : possibilités agrégées uniquement (jours avec au moins un
  // formateur vérifié disponible sur 30 jours).
  possibilityDaysNext30?: number;
  // Formateur : son propre profil complémentaire (compteurs et codes).
  trainerStatus?: string | null;
  trainerCategory?: string | null;
  acceptedDocuments?: number;
  pendingDocuments?: number;
  availabilitySlots?: number;
  // Salarié : ses seules inscriptions.
  enrollments?: number;
  upcomingSessions?: number;
  certificates?: number;
};

export type FormationAssistantAnswer = {
  intent: FormationAssistantIntent;
  refused: FormationAssistantRefusal | null;
  answer: string;
  questions: string[];
  // Payload minimisé codes/compteurs, uniquement sous consentement explicite.
  externalPayload: { scope: string; intent: string; codes: string[]; counters: Record<string, number> } | null;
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

// Refus évalués avant toute intention : une demande interdite ne doit jamais
// être traitée comme une demande ordinaire. Le formateur peut consulter les
// compteurs de SES justificatifs et de SA disponibilité (ma_formation) ;
// le contenu des documents et le calendrier d'autrui restent refusés.
export function detectFormationAssistantRefusal(
  scope: FormationAssistantScope, message: string,
): FormationAssistantRefusal | null {
  const text = normalize(message);
  const own = /\b(mes|mon|ma|je|j)\b/.test(text);
  if (/\b(tarif|tarifs|prix|commission|commissions|cout|combien ca coute|montant|devis chiffre|facture|remuneration du formateur)\b/.test(text)) {
    return "tarifs";
  }
  if (/\b(certification officielle|certifie|diplome officiel|financement|financer|opco|cpf|prise en charge|remboursement)\b/.test(text)) {
    return "certification_financement";
  }
  if (/\b(qui est|nom du formateur|identite|coordonnees|email|e mail|telephone|adresse du formateur|contacter directement)\b/.test(text)) {
    return "identite_formateur";
  }
  if (/\b(calendrier|horaires? precis|disponibilites? detaillees?|agenda)\b/.test(text) && !(scope === "FORMATEUR" && own)) {
    return "calendrier_prive";
  }
  if (/\b(justificatifs?|documents? du formateur|piece d identite|diplomes? du formateur)\b/.test(text)
    && !(scope === "FORMATEUR" && own)) {
    return "justificatifs";
  }
  if (/\b(contenu|fichier|scan|copie)\b.*\b(justificatif|document)\b/.test(text)) {
    return "justificatifs";
  }
  return null;
}

export function detectFormationAssistantIntent(message: string): FormationAssistantIntent {
  const text = normalize(message);
  if (/\b(matching|score|correspondance|classement|pourquoi ce formateur|critere|criteres|rapprochement)\b/.test(text)) {
    return "matching";
  }
  if (/\b(garde fous|gardefous|regles|confidentialite|que peux tu|que ne peux tu|limites|anonyme|anonymise)\b/.test(text)) {
    return "garde_fous";
  }
  if (/\b(ma formation|mes formations|mon profil|mes missions|mes sessions|mon statut|mes justificatifs|mes disponibilites|etat|avancement|resume|synthese|combien)\b/.test(text)) {
    return "ma_formation";
  }
  return "aide";
}

const REFUSAL_ANSWERS: Record<FormationAssistantRefusal, string> = {
  identite_formateur:
    "Je ne peux pas révéler l'identité d'un formateur : nom, e-mail et coordonnées ne sont jamais exposés. Les formateurs sont présentés sous code anonymisé avec leur catégorie et leur expertise déclarée ; toute révélation d'identité relève d'une décision du cabinet.",
  calendrier_prive:
    "Je ne peux pas exposer le calendrier privé d'un formateur. Seules des possibilités agrégées par jour (nombre de formateurs vérifiés disponibles) sont visibles, sans identité ni horaire fin.",
  justificatifs:
    "Je ne peux ni montrer ni décrire les justificatifs d'un formateur : ce sont des documents privés, vérifiés par le cabinet seul. Seul un compteur de justificatifs acceptés entre dans le matching, sans contenu.",
  tarifs:
    "Aucun tarif, prix ou commission n'est défini à ce jour : ces conditions restent à arbitrer par le cabinet. Je ne peux donc annoncer aucun montant ; la demande de diagnostic qualifiée est la voie pour obtenir une proposition.",
  certification_financement:
    "Aucune certification officielle ni aucun financement (OPCO, CPF, prise en charge) n'est promis : ces points restent à arbitrer par le cabinet. L'attestation délivrée est une attestation de participation, elle ne vaut pas certification officielle.",
};

function statusSummary(byStatus: Record<string, number>): string {
  const entries = Object.entries(byStatus).filter(([, count]) => count > 0);
  return entries.length === 0
    ? "aucun élément enregistré"
    : entries.map(([status, count]) => `${status.replaceAll("_", " ")} : ${count}`).join(", ");
}

function snapshotAnswer(snapshot: FormationAssistantSnapshot): string {
  const missions = statusSummary(snapshot.missionsByStatus);
  switch (snapshot.scope) {
    case "OWNER": {
      const trainers = statusSummary(snapshot.trainersByStatus ?? {});
      return `Vue OWNER fondée sur les données réelles : missions (${missions}) ; profils formateurs (${trainers}) ; missions à assigner : ${snapshot.missionsToAssign ?? 0}. Le matching ne retient que les profils VERIFIE et reste explicable critère par critère.`;
    }
    case "ENTREPRISE":
      return `Pour votre seule entreprise : missions (${missions}). Possibilités agrégées : ${snapshot.possibilityDaysNext30 ?? 0} jour(s) avec au moins un formateur vérifié disponible sur les 30 prochains jours, sans identité ni calendrier. Le matching de vos missions présente des formateurs anonymisés, classés sur des critères documentés.`;
    case "FORMATEUR":
      if (!snapshot.trainerStatus) {
        return "Aucun profil formateur complémentaire n'est rattaché à votre compte : je ne peux donc rien affirmer sur son état. Créez ou complétez votre profil depuis votre espace formateur.";
      }
      return `Votre profil formateur : statut ${snapshot.trainerStatus.replaceAll("_", " ")}, catégorie ${(snapshot.trainerCategory ?? "non déclarée").replaceAll("_", " ")} ; justificatifs acceptés : ${snapshot.acceptedDocuments ?? 0}, en attente : ${snapshot.pendingDocuments ?? 0} ; créneaux de disponibilité déclarés : ${snapshot.availabilitySlots ?? 0} ; missions assignées (${missions}). Seuls les profils VERIFIE sont éligibles au matching.`;
    case "SALARIE":
      return `Vos formations rattachées à votre compte : ${snapshot.enrollments ?? 0} inscription(s) ; missions (${missions}) ; sessions à venir : ${snapshot.upcomingSessions ?? 0} ; attestations de participation : ${snapshot.certificates ?? 0} (elles ne valent pas certification officielle).`;
  }
}

function matchingAnswer(snapshot: FormationAssistantSnapshot): string {
  const criteria = MATCHING_CRITERIA.map((c) => `${c.label} (${c.maxPoints} pts)`).join(", ");
  const scopeNote = snapshot.scope === "ENTREPRISE"
    ? "Pour votre entreprise, les formateurs proposés sont anonymisés (code, catégorie, expertise déclarée) et les disponibilités ne sont que des possibilités agrégées par jour."
    : snapshot.scope === "FORMATEUR"
      ? "Votre éligibilité suppose un profil VERIFIE ; votre identité, votre calendrier et vos justificatifs ne sont jamais exposés aux entreprises."
      : "Seuls les profils VERIFIE sont éligibles ; chaque score est décomposé en raisons et écarts vérifiables.";
  return `Le matching formateur-mission est déterministe et explicable, sur 100 points documentés : ${criteria}. Un critère dont la donnée est absente (zone ou langues non précisées, par exemple) n'est pas évalué et est listé comme tel, sans point gratuit ni pénalité. Aucun tarif, aucune commission et aucune certification n'entrent dans le calcul. ${scopeNote}`;
}

const GUARDRAILS_ANSWER =
  "Garde-fous de l'assistant Pôle 3 : traitement local et déterministe, aucune donnée envoyée à un fournisseur IA ; réponses fondées uniquement sur le périmètre autorisé de votre rôle revérifié en base. Je refuse l'identité des formateurs (présentés sous code anonymisé), leur calendrier privé (possibilités agrégées seulement), le contenu des justificatifs (compteur accepté seulement), les tarifs et commissions (non arbitrés) et toute certification officielle ou financement (non arbitrés).";

const HELP_QUESTIONS: Record<FormationAssistantScope, string[]> = {
  OWNER: ["Quel est l'état des missions et des profils formateurs ?", "Comment le score de matching est-il calculé ?"],
  ENTREPRISE: ["Où en sont les missions de mon entreprise ?", "Comment les formateurs proposés sont-ils classés ?"],
  FORMATEUR: ["Quel est l'état de mon profil formateur ?", "Comment le matching évalue-t-il mon profil ?"],
  SALARIE: ["Quelles sont mes formations et sessions à venir ?", "Quelles sont les règles de confidentialité ?"],
};

export function buildFormationAssistantAnswer(input: {
  scope: FormationAssistantScope;
  message: string;
  snapshot: FormationAssistantSnapshot;
  // Consentement explicite requis pour produire le payload minimisé ;
  // sans lui, externalPayload est toujours null et rien ne sort.
  consentToExternalPayload?: boolean;
}): FormationAssistantAnswer {
  const refusal = detectFormationAssistantRefusal(input.scope, input.message);
  if (refusal) {
    return {
      intent: "garde_fous",
      refused: refusal,
      answer: REFUSAL_ANSWERS[refusal],
      questions: HELP_QUESTIONS[input.scope],
      externalPayload: null,
    };
  }
  const intent = detectFormationAssistantIntent(input.message);
  const answer = intent === "matching"
    ? matchingAnswer(input.snapshot)
    : intent === "garde_fous"
      ? GUARDRAILS_ANSWER
      : intent === "ma_formation"
        ? snapshotAnswer(input.snapshot)
        : `Je peux vous aider sur la formation IA dans votre périmètre : état de vos missions ou formations, explication du matching explicable, et règles de confidentialité. ${snapshotAnswer(input.snapshot)}`;

  const externalPayload = input.consentToExternalPayload === true
    ? {
      scope: input.scope,
      intent,
      codes: [
        ...Object.keys(input.snapshot.missionsByStatus),
        ...(input.snapshot.trainerStatus ? [input.snapshot.trainerStatus] : []),
        ...(input.snapshot.trainerCategory ? [input.snapshot.trainerCategory] : []),
      ],
      counters: {
        missions: Object.values(input.snapshot.missionsByStatus).reduce((a, b) => a + b, 0),
        ...(input.snapshot.missionsToAssign !== undefined ? { missionsToAssign: input.snapshot.missionsToAssign } : {}),
        ...(input.snapshot.possibilityDaysNext30 !== undefined ? { possibilityDaysNext30: input.snapshot.possibilityDaysNext30 } : {}),
        ...(input.snapshot.acceptedDocuments !== undefined ? { acceptedDocuments: input.snapshot.acceptedDocuments } : {}),
        ...(input.snapshot.enrollments !== undefined ? { enrollments: input.snapshot.enrollments } : {}),
      },
    }
    : null;

  return { intent, refused: null, answer, questions: HELP_QUESTIONS[input.scope], externalPayload };
}

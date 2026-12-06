import type { Permission } from "@/lib/auth/permissions";

export type WorkspaceAssistantRole = "OWNER" | "ADMIN" | "CONSULTANT" | "ENTREPRISE" | "CANDIDAT";
export type WorkspaceAssistantTopic =
  | "workspace_navigation"
  | "candidate_directory"
  | "recruiting_support"
  | "sourcing_strategy"
  | "career_profile"
  | "interview_practice"
  | "financial_process";

export type WorkspaceAssistantAnswer = {
  answer: string;
  questions: string[];
};

export type WorkspaceAssistantAction = {
  labelKey: string;
  href: string;
};

const ASSISTANT_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    questions: { type: "array", items: { type: "string" } },
  },
  required: ["answer", "questions"],
  additionalProperties: false,
};

export function getWorkspaceAssistantTopic(
  role: WorkspaceAssistantRole,
  message: string,
  permissions: readonly Permission[] = [],
): WorkspaceAssistantTopic {
  const text = message.toLowerCase();
  const has = (permission: Permission) => role === "OWNER" || permissions.includes(permission);
  const wantsCandidateDirectory =
    /\b(candidat(?:s)?|répertoire|repertoire|annuaire|fiche candidat|dossier candidat|base de candidats|base candidats|candidate directory|candidate database|candidate folder)\b/i.test(text) ||
    /\b(trouve|trouver|ouvre|ouvrir|affiche|afficher|cherche|chercher|amène|emmène|navigate)\b.{0,40}\b(dossier|répertoire|repertoire|annuaire)\b/i.test(text);
  const wantsFinance = /\b(factur|devis|paiement|finance|fiscal|tva|comptab|invoice|quote|payment|accounting|tax|vat)\w*/i.test(text);
  const wantsSourcing = /\b(sourc|vivier|approch|matching|talent pool)\w*/i.test(text);
  const wantsProfile = /\b(cv|profil|profile|resume|résumé|compétence|skill|experience|expérience|candidatur|application)\w*/i.test(text);
  const wantsInterview = /\b(entretien|interview|recruteur)\w*/i.test(text);

  // OWNER navigation requests are resolved locally and deterministically.
  // This category never sends a candidate name, CV, or other free text to Gemini.
  if (role === "OWNER" && wantsCandidateDirectory) return "candidate_directory";

  if ((role === "OWNER" || role === "ADMIN") && wantsFinance && has("FACTURATION")) {
    return "financial_process";
  }
  if (
    (role === "OWNER" || role === "ADMIN" || role === "CONSULTANT") &&
    wantsSourcing &&
    (role !== "ADMIN" || has("SOURCING"))
  ) {
    return "sourcing_strategy";
  }
  if (role === "CANDIDAT" && wantsProfile) return "career_profile";
  if (role === "CANDIDAT" && wantsInterview) return "interview_practice";
  if (role === "ENTREPRISE" && /\b(recrut|poste|besoin|équipe|equipe|hire|hiring|job|position|team)\w*/i.test(text)) {
    return "recruiting_support";
  }
  if (role === "CONSULTANT" && (wantsProfile || wantsInterview)) return "recruiting_support";
  if (
    (role === "OWNER" || role === "ADMIN") &&
    wantsProfile &&
    (role === "OWNER" || has("CANDIDATES_VIEW"))
  ) {
    return "recruiting_support";
  }
  return "workspace_navigation";
}

export function buildWorkspaceAssistantRequest(
  topic: WorkspaceAssistantTopic,
  locale: string,
) {
  const safeLocale = /^[a-z]{2}(?:-[A-Z]{2})?$/.test(locale) ? locale : "fr";
  return {
    userPrompt: "Provide general guidance for the selected topic. Ask concise clarifying questions. Do not invent prices, specific services, legal advice, or facts about this platform.",
    jsonSchemaName: "workspace_assistant_reply",
    jsonSchema: ASSISTANT_SCHEMA,
    context: { classification: "MOCK_DATA" as const, isMockData: true },
    geminiAllowedFields: {
      title: "assistant guidance",
      missionType: topic,
      descriptionSummary: `Reply in language code ${safeLocale}. Provide general guidance without accessing personal or confidential information.`,
    },
  };
}

export function normalizeWorkspaceAssistantAnswer(value: unknown): WorkspaceAssistantAnswer | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.answer !== "string") return null;
  const answer = candidate.answer.trim();
  if (answer.length < 10 || answer.length > 1200 || /(?:€|\bEUR\b|\b\d[\d.,]*\s*(?:euros?|€)\b)/i.test(answer)) {
    return null;
  }
  const questions = Array.isArray(candidate.questions)
    ? candidate.questions
        .filter((question): question is string => typeof question === "string")
        .map((question) => question.trim())
        .filter((question) => question.length > 0 && question.length <= 180 && !/(?:€|\bEUR\b|\b\d[\d.,]*\s*(?:euros?|€)\b)/i.test(question))
        .slice(0, 3)
    : [];
  return { answer, questions };
}

export function getWorkspaceAssistantActions(
  role: WorkspaceAssistantRole,
  topic: WorkspaceAssistantTopic,
  permissions: readonly Permission[] = [],
): WorkspaceAssistantAction[] {
  if (role === "OWNER") {
    if (topic === "candidate_directory") {
      return [{ labelKey: "ws_owner_candidates", href: "/espace/owner/candidats" }];
    }
    if (topic === "financial_process") {
      return [
        { labelKey: "assistant_action_billing", href: "/espace/owner/facturation" },
        { labelKey: "assistant_action_pre_accounting", href: "/espace/owner/pre-comptabilite" },
      ];
    }
    if (topic === "sourcing_strategy") {
      return [{ labelKey: "assistant_action_owner_sourcing", href: "/espace/owner/sourcing" }];
    }
    if (topic === "recruiting_support") {
      return [{ labelKey: "assistant_action_owner_matching", href: "/espace/owner/cv-matching" }];
    }
    return [{ labelKey: "assistant_action_workspace", href: "/espace/owner" }];
  }
  if (role === "ADMIN") {
    const actions: WorkspaceAssistantAction[] = [
      { labelKey: "assistant_action_workspace", href: "/espace/admin" },
    ];
    if (permissions.includes("PARTNERS_MANAGE")) {
      actions.push({ labelKey: "assistant_action_admin_partners", href: "/espace/admin/partenaires" });
    }
    return actions;
  }
  if (role === "CONSULTANT") {
    return [
      { labelKey: "assistant_action_consultant_sourcing", href: "/espace/consultant/sourcing" },
      { labelKey: "assistant_action_consultant_pipeline", href: "/espace/consultant/candidatures" },
    ];
  }
  if (role === "ENTREPRISE") {
    return [
      { labelKey: "assistant_action_company_offers", href: "/espace/entreprise#offres" },
      { labelKey: "assistant_action_company_messages", href: "/espace/messages" },
    ];
  }
  return [
    { labelKey: "assistant_action_candidate_profile", href: "/espace/candidat" },
    { labelKey: "assistant_action_candidate_applications", href: "/espace/candidat/candidatures" },
  ];
}

export function getWorkspaceAssistantFallback(
  locale: string,
  topic: WorkspaceAssistantTopic,
): WorkspaceAssistantAnswer {
  if (locale.toLowerCase().startsWith("fr")) {
    const answers: Record<WorkspaceAssistantTopic, string> = {
      workspace_navigation: "Je peux vous orienter dans votre espace et vous aider à préciser votre prochaine étape. Je n’ai pas accès aux dossiers ni aux données de la plateforme.",
      candidate_directory: "Le répertoire des candidats s’ouvre avec le bouton ci-dessous. Sélectionnez un candidat actif pour accéder à son dossier intelligent.",
      recruiting_support: "Je peux vous aider à structurer une démarche de recrutement ou à clarifier un besoin, sans consulter de dossier ni inventer de prestation.",
      sourcing_strategy: "Je peux proposer des pistes générales pour organiser une recherche et qualifier les critères, sans accéder aux profils ni aux données de mission.",
      career_profile: "Je peux donner des conseils généraux pour présenter un parcours. N’ajoutez pas ici de données personnelles ou de contenu de CV.",
      interview_practice: "Je peux vous aider à préparer un entretien avec des conseils généraux. N’indiquez pas d’informations personnelles ou confidentielles.",
      financial_process: "Je peux expliquer les étapes générales du parcours de facturation, sans consulter de document, de montant ou de coordonnée bancaire.",
    };
    return { answer: answers[topic], questions: ["Quel est votre objectif principal ?"] };
  }
  if (topic === "candidate_directory") {
    const localizedDirectory: Record<string, WorkspaceAssistantAnswer> = {
      en: { answer: "Open the candidates directory using the link below. Select an active candidate to open their intelligent dossier.", questions: [] },
      es: { answer: "Abre el directorio de candidatos con el enlace siguiente. Selecciona un candidato activo para acceder a su expediente inteligente.", questions: [] },
      de: { answer: "Öffnen Sie das Kandidatenverzeichnis über den folgenden Link. Wählen Sie einen aktiven Kandidaten aus, um dessen intelligente Akte zu öffnen.", questions: [] },
      it: { answer: "Apri l’elenco dei candidati tramite il collegamento qui sotto. Seleziona un candidato attivo per aprire il suo dossier intelligente.", questions: [] },
      ar: { answer: "افتح دليل المرشحين عبر الرابط أدناه. اختر مرشحًا نشطًا لفتح ملفه الذكي.", questions: [] },
      nl: { answer: "Open het kandidatenoverzicht via de onderstaande link. Selecteer een actieve kandidaat om het intelligente dossier te openen.", questions: [] },
    };
    return localizedDirectory[locale] ?? localizedDirectory.en;
  }

  const localized: Record<string, WorkspaceAssistantAnswer> = {
    en: { answer: "I can provide general guidance. I cannot access platform records or private data.", questions: ["What outcome are you aiming for?"] },
    es: { answer: "Puedo ofrecer orientación general. No puedo acceder a expedientes ni a datos privados.", questions: ["¿Qué resultado buscas?"] },
    de: { answer: "Ich kann allgemeine Hinweise geben. Ich habe keinen Zugriff auf Vorgänge oder private Daten.", questions: ["Was möchten Sie erreichen?"] },
    it: { answer: "Posso offrire indicazioni generali. Non posso accedere a pratiche o dati privati.", questions: ["Quale risultato desideri ottenere?"] },
    ar: { answer: "يمكنني تقديم إرشادات عامة. لا يمكنني الوصول إلى الملفات أو البيانات الخاصة.", questions: ["ما النتيجة التي ترغب في تحقيقها؟"] },
    nl: { answer: "Ik kan algemene begeleiding bieden. Ik heb geen toegang tot dossiers of privégegevens.", questions: ["Wat wil je bereiken?"] },
  };
  return localized[locale] ?? localized.en;
}

export function getWorkspaceAssistantSchema() {
  return ASSISTANT_SCHEMA;
}

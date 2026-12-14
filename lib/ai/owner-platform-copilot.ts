import type { WorkspaceAssistantAnswer, WorkspaceAssistantRole } from "@/lib/ai/workspace-assistant";

export type OwnerCopilotIntent =
  | "full_platform_maintenance"
  | "platform_diagnosis"
  | "error_correction"
  | "feature_evolution"
  | "release_readiness"
  | "platform_management"
  | "business_performance"
  | "operational_assistance"
  | "candidate_dossier_management";

export type OwnerCopilotResult = WorkspaceAssistantAnswer & {
  ownerCopilot: true;
  intent: OwnerCopilotIntent;
  nextSteps: string[];
};

const INTENTS: Array<{ intent: OwnerCopilotIntent; patterns: RegExp[] }> = [
  {
    intent: "full_platform_maintenance",
    patterns: [
      /\b(verifie|verifier|analyse|audite|controle)\b.*\b(corrige|corriger|repare|reparer)\b.*\b(developpe|developper|ajoute|ajouter|manque|manquante|manquants)\b/,
      /\b(ce qui ne fonctionne pas|ce qui manque)\b/,
      /\b(prends|prendre)\b.*\b(en charge|tout|ensemble)\b.*\b(technique|plateforme|developpement)\b/,
    ],
  },
  {
    intent: "platform_diagnosis",
    patterns: [
      /\b(etat|sante|surveiller|superviser|diagnostic|diagnostiquer)\b.*\b(plateforme|site|application|module|rp)\b/,
      /\b(plateforme|site|application)\b.*\b(etat|sante|diagnostic|anomalie)\b/,
    ],
  },
  {
    intent: "error_correction",
    patterns: [/\b(corriger|reparer|resoudre|rectifier|bug|erreur|incident|panne|dysfonctionnement)\b/],
  },
  {
    intent: "feature_evolution",
    patterns: [
      /\b(ajouter|creer|developper|integrer|ameliorer|faire evoluer)\b.*\b(fonctionnalite|module|option|outil|capacite)\b/,
      /\b(fonctionnalite|module|outil)\b.*\b(manquant|nouveau|ajouter|ameliorer)\b/,
    ],
  },
  {
    intent: "platform_management",
    patterns: [
      /\b(gerer|gestion|administrer|pilotage|comptes|utilisateurs|permissions)\b.*\b(plateforme|utilisateurs|comptes|modules|activite)\b/,
      /\b(plateforme|modules|utilisateurs|comptes)\b.*\b(gerer|gestion|administrer|pilotage)\b/,
    ],
  },
  {
    intent: "business_performance",
    patterns: [/\b(rentabilite|rentable|chiffre affaires|revenus|marge|performance commerciale|suivi financier)\b/],
  },
  {
    intent: "release_readiness",
    patterns: [/\b(mise en production|deployer|deploiement|fusionner|merge|livraison|preparer la production)\b/],
  },
  {
    intent: "candidate_dossier_management",
    patterns: [
      /\b(mon|mon propre|mon personnel)\b.*\b(dossier|cv|profil)\b/,
      /\b(dossier professionnel|dossier candidat|dossier|cvtheque)\b.*\b(emery|wafwana|documents|analyse|matching|corriger|mettre a jour)\b/,
      /\b(emery wafwana|wafwana emery)\b.*\b(dossier|cv|documents|profil|matching)\b/,
    ],
  },
  {
    intent: "operational_assistance",
    patterns: [
      /\b(aide[- ]moi|aide|accompagne|guider)\b.*\b(utiliser|utilisation|organiser|taches|quotidien|plateforme)\b/,
      /\b(utiliser toute la plateforme|organiser mes taches)\b/,
    ],
  },
];

const GUIDANCE: Record<OwnerCopilotIntent, Omit<OwnerCopilotResult, "ownerCopilot" | "intent">> = {
  full_platform_maintenance: {
    answer: "Je prends en charge le chantier technique de bout en bout, dans le périmètre autorisé : examiner l’état réel du dépôt et des travaux en cours, repérer les défauts et fonctionnalités manquantes, vérifier les dépendances, corriger les causes racines et développer les évolutions directement dans les modules concernés. Je conserve l’existant, travaille sur une branche isolée et fournis les preuves de tests et de non-régression. Je ne contourne aucun contrôle et je ne fusionne ni ne déploie en production sans validation OWNER explicite.",
    questions: [],
    nextSteps: [
      "Relever l’état actuel des branches, PR, fichiers et changements non intégrés",
      "Cartographier les modules et fonctionnalités réellement présents",
      "Identifier les anomalies, lacunes, dépendances et doublons",
      "Prioriser les corrections et développements sans régression",
      "Implémenter les changements sur la branche de travail autorisée",
      "Exécuter les tests ciblés, le typecheck, le build et les contrôles de sécurité",
      "Présenter les commits, résultats, limites et points nécessitant une décision OWNER",
    ],
  },
  platform_diagnosis: {
    answer: "Je peux t’aider à piloter la plateforme de bout en bout. Le diagnostic doit croiser l’état GitHub (branches, PR, CI et protections), les déploiements Vercel, les erreurs applicatives instrumentées, les migrations et la cohérence des modules. Je distinguerai toujours un incident confirmé d’un simple indice. Je ne lirai ni n’afficherai de secrets, de CV ou de données personnelles pour établir ce diagnostic.",
    questions: ["Quel module ou parcours veux-tu examiner en priorité ?", "Le problème est-il visible en production, en prévisualisation ou dans les deux ?"],
    nextSteps: ["Vérifier le code et les changements déjà engagés", "Consulter les incidents et journaux techniques expurgés", "Comparer CI, Preview et production", "Établir la cause racine et un plan de correction"],
  },
  error_correction: {
    answer: "Je peux prendre en charge la correction technique : reproduire le problème, localiser sa cause racine, vérifier les régressions possibles, préparer un correctif isolé, puis lancer les contrôles adaptés. Je ne contournerai jamais un OWNER Gate, une protection de branche ou un contrôle de sécurité. Aucun changement ne sera appliqué directement à main ou en production sans validation explicite.",
    questions: ["Quel message d’erreur exact obtiens-tu (sans mot de passe, clé API ni donnée personnelle) ?", "Sur quelle page ou quelle action l’erreur apparaît-elle ?", "Depuis quand le problème est-il observé ?"],
    nextSteps: ["Reproduire et isoler l’anomalie", "Vérifier les travaux et correctifs déjà présents", "Corriger sur une branche dédiée", "Exécuter tests, typecheck, build et contrôles de non-régression", "Présenter la PR et les preuves avant toute fusion"],
  },
  feature_evolution: {
    answer: "Je peux transformer ta demande en évolution intégrée à la plateforme : identifier le module concerné, vérifier les composants et API existants, définir le comportement attendu, puis développer sur une branche dédiée. Je préserverai les fonctionnalités déjà validées et leurs droits d’accès. Une fonctionnalité ne sera pas simplement ajoutée dans un écran isolé : elle devra être raccordée au parcours, aux données, aux permissions, aux traductions et aux tests concernés.",
    questions: ["Quelle tâche l’utilisateur doit-il pouvoir accomplir concrètement ?", "Dans quel espace ou module cette capacité doit-elle apparaître ?", "Qui doit pouvoir l’utiliser : OWNER uniquement, ADMIN autorisé, consultant, entreprise ou candidat ?"],
    nextSteps: ["Cartographier l’existant et les dépendances", "Définir le périmètre et les règles d’accès", "Implémenter le parcours complet", "Ajouter les tests et vérifier la non-régression", "Présenter une Preview et une PR pour validation"],
  },
  platform_management: {
    answer: "Je peux t’accompagner dans le pilotage global de Recrutement Privé : état des modules, comptes et droits, parcours utilisateurs, activité commerciale et points de blocage. Les informations seront regroupées par périmètre et selon les autorisations réelles. Les opérations sur les comptes, les rôles et les accès resteront soumises aux règles OWNER ; je ne modifierai jamais le compte OWNER.",
    questions: ["Quel périmètre veux-tu piloter en premier : modules, utilisateurs, permissions ou activité ?"],
    nextSteps: ["Établir l’inventaire des modules et de leur état", "Vérifier les droits effectifs sans exposer de données privées", "Identifier les anomalies et les actions en attente", "Présenter les changements proposés avant toute opération sensible"],
  },
  business_performance: {
    answer: "Je peux préparer un tableau de pilotage de la rentabilité à partir des données autorisées : prestations, devis, factures émises, paiements enregistrés, dépenses et opportunités commerciales. Je distinguerai les montants confirmés des prévisions et des documents brouillons. Aucune donnée financière ne sera modifiée par ce diagnostic.",
    questions: ["Souhaites-tu examiner la facturation, les dépenses, les prestations ou la rentabilité globale ?"],
    nextSteps: ["Vérifier les sources et le statut des données financières", "Séparer factures émises, brouillons, paiements et prévisions", "Calculer les indicateurs disponibles et signaler les données manquantes", "Proposer des actions de pilotage sans modifier les écritures"],
  },
  release_readiness: {
    answer: "Je peux préparer une livraison en vérifiant la base de branche, les PR ouvertes, les protections OWNER Gate, les migrations, les tests, le build et le déploiement Preview. La fusion et la mise en production restent des étapes distinctes : je ne les déclencherai pas sans ton autorisation explicite.",
    questions: ["Quelle PR ou évolution veux-tu préparer ?", "Souhaites-tu une validation Preview uniquement ou envisages-tu aussi une mise en production après approbation ?"],
    nextSteps: ["Vérifier la base et le HEAD exacts", "Contrôler les workflows et protections", "Valider les migrations et les tests", "Contrôler la Preview", "Attendre l’autorisation OWNER avant fusion et production"],
  },
  operational_assistance: {
    answer: "Je peux te guider dans l’utilisation quotidienne de Recrutement Privé, en tenant compte des fonctionnalités et des accès réellement disponibles dans ton espace. Je distinguerai les parcours opérationnels actifs des fonctions encore en préparation et je ne présenterai jamais une action non disponible comme si elle était déjà réalisable.",
    questions: [],
    nextSteps: ["Identifier l’objectif opérationnel et l’espace concerné", "Vérifier les fonctionnalités et les accès réellement disponibles", "Te guider étape par étape dans le parcours existant", "Signaler clairement tout blocage ou toute fonction encore indisponible"],
  },
  candidate_dossier_management: {
    answer: "Pour ton dossier professionnel, je dois m’appuyer sur les documents originaux et non sur les anciennes fiches mal classées. Le parcours à consolider est celui de la Base candidats et de la CVthèque existantes : vérifier les champs du profil, rattacher chaque pièce au bon dossier, classer le CV séparément des diplômes et certificats, conserver les versions précédentes et écarter les documents administratifs ou bancaires du matching. Ensuite seulement, lancer l’analyse du CV, contrôler les compétences et expériences extraites, puis rechercher des correspondances. Une suggestion ou un signal d’entreprise ne sera jamais présenté comme une offre d’emploi confirmée.",
    questions: [],
    nextSteps: [
      "Ouvrir la Base candidats dans l’espace OWNER et accéder au dossier professionnel associé au compte",
      "Comparer chaque information du profil au CV original et aux justificatifs fournis ; laisser en attente tout élément non confirmé",
      "Rattacher et classer les documents dans la CVthèque existante, sans créer de dossier parallèle",
      "Contrôler l’analyse locale du CV et corriger les extractions erronées avant matching",
      "Lancer le matching interne et la recherche proactive uniquement lorsque le dossier est fiable et les fonctions activées",
      "Conserver la provenance, l’historique et les décisions OWNER ; ne jamais modifier le rôle ou les droits du compte OWNER",
    ],
  },
};

export function getOwnerCopilotResult(role: WorkspaceAssistantRole, message: string): OwnerCopilotResult | null {
  if (role !== "OWNER") return null;
  const normalized = message.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const matched = INTENTS.find((item) => item.patterns.some((pattern) => pattern.test(normalized)));
  if (!matched) return null;
  return { ownerCopilot: true, intent: matched.intent, ...GUIDANCE[matched.intent] };
}

import type { WorkspaceAssistantAnswer, WorkspaceAssistantRole, WorkspaceAssistantTopic } from "@/lib/ai/workspace-assistant";

type GuidedWorkflow = {
  roles: readonly WorkspaceAssistantRole[];
  match: readonly RegExp[];
  answer: string;
  questions: readonly string[];
};

const WORKFLOWS: readonly GuidedWorkflow[] = [
  {
    roles: ["OWNER"],
    match: [/\b(montre|amene|ouvre|accede|voir|trouve|cherche)\b.*\b(fiche|espace|dossier|alertes?|trouvailles?|propositions?|documents?)\b/, /\b(alertes?|trouvailles?) ines\b/],
    answer: "Je vous amène directement à l'action. Fiche candidat complète (profil, documents, complétude, propositions) : /espace/owner/candidats puis bouton Ouvrir la fiche. Fiche entreprise complète : /espace/owner/crm puis la fiche entreprise. Alertes et décisions : /espace/owner/alertes-ines. Trouvailles à accepter/refuser : /espace/owner/ines/trouvailles. Propositions candidat : /espace/owner/matching. Offres et dossiers : /espace/owner/offres-vivier. Documents à contrôler : /espace/owner/cv-en-attente. Dites-moi un nom de candidat, d'entreprise ou d'offre et je vous donne le lien direct de sa fiche.",
    questions: ["Quel nom de candidat, d'entreprise ou d'offre cherchez-vous ?"],
  },
  {
    roles: ["OWNER"],
    match: [
      /\b(matching|correspondance|rapprochement)\b.*\b(fiche|dossier|candidat|mail|email|envoyer|entreprise)\b/,
      /\b(fiche|dossier) candidat\b.*\b(proactif|matching|mail|email|offre|entreprise)\b/,
      /\b(envoyer|preparer)\b.*\b(mail|email)\b.*\b(candidat|entreprise)\b/,
    ],
    answer: "Voici le parcours opérationnel actuel. 1) Ouvre le répertoire candidats dans l’espace OWNER et sélectionne un candidat actif pour ouvrir sa fiche. 2) Vérifie le profil, les préférences et l’analyse du CV ; les éléments extraits doivent être contrôlés. 3) Dans la zone Intelligence de recrutement, lance « Enregistrer cette recherche » si la fonctionnalité est activée dans cet environnement. 4) Examine chaque rapprochement : score indicatif, compétences communes/manquantes, offre, entreprise et provenance. 5) Confirme ou refuse chaque correspondance avec une justification. 6) Pour une offre publiée sur Recrutement Privé dont le rapprochement est confirmé, deux actions peuvent être préparées séparément : e-mail au candidat et proposition anonymisée à l’entreprise. Modifie et enregistre le brouillon, relis-le, puis utilise « Valider et envoyer » seulement après vérification. L’entreprise ne reçoit pas l’identité du candidat ; une présentation nominative exige une autorisation distincte du candidat. Les signaux d’offres externes ne disposent pas actuellement de ces boutons de prise de contact dans cette fiche. Si la zone Intelligence est désactivée, ne tente pas de contourner le verrou : le feature flag et le stockage de l’environnement doivent être préparés avant utilisation.",
    questions: ["As-tu déjà ouvert la fiche d’un candidat, ou veux-tu que je te guide depuis le répertoire ?"],
  },

  {
    roles: ["OWNER", "ADMIN", "CONSULTANT"],
    match: [/\b(creer|creer une|publier|ajouter) (une )?(offre|mission|poste)\b/, /\bnouvelle offre\b/],
    answer: "Pour préparer une offre : 1) précisez l’intitulé et le métier ; 2) définissez les missions et compétences indispensables ; 3) indiquez le lieu, le type de contrat et les contraintes ; 4) vérifiez les informations avant validation. Le raccourci ouvre le module correspondant. Je ne publie rien à votre place.",
    questions: ["Quel poste souhaitez-vous ouvrir ?", "Dans quelle ville ou zone ?", "Quelles sont les trois compétences indispensables ?"],
  },
  {
    roles: ["OWNER", "ADMIN", "CONSULTANT"],
    match: [/\b(sourcer|sourcing|rechercher)\b/],
    answer: "Pour lancer une recherche : 1) définissez le besoin et les critères éliminatoires ; 2) choisissez les métiers et zones géographiques ; 3) identifiez les sources autorisées ; 4) qualifiez les profils et leur provenance ; 5) vérifiez le consentement et les règles de contact avant toute prise de contact. Un profil détecté ou qualifié n’est pas automatiquement un candidat ayant consenti.",
    questions: ["Quel métier recherchez-vous ?", "Quelle zone géographique ciblez-vous ?", "Quels critères sont impératifs ?"],
  },
  {
    roles: ["OWNER", "ADMIN", "CONSULTANT"],
    match: [/\b(matching|rapprocher|correspondance)\b/],
    answer: "Pour analyser une correspondance : 1) partez d’une offre et de critères explicites ; 2) comparez compétences, expérience, localisation et contraintes ; 3) distinguez les critères indispensables des atouts ; 4) vérifiez les éléments du dossier ; 5) faites valider humainement la sélection. Un score ou une suggestion ne constitue jamais une décision automatique de recrutement.",
    questions: ["Quelle offre ou quel métier sert de référence ?", "Quels critères sont non négociables ?"],
  },
  {
    roles: ["OWNER", "ADMIN"],
    match: [/\b(entreprise|prospect|crm|client)\b/],
    answer: "Pour traiter un prospect entreprise : 1) vérifiez l’identité et les coordonnées professionnelles ; 2) consignez la source et le contexte de découverte ; 3) qualifiez le besoin, le secteur et la zone ; 4) définissez une prochaine action et une échéance ; 5) ne partagez que les informations nécessaires aux personnes autorisées.",
    questions: ["S’agit-il d’un nouveau prospect ou d’un client existant ?", "Quel besoin de recrutement a été exprimé ?"],
  },
  {
    roles: ["OWNER", "ADMIN"],
    match: [/\b(facture|facturation|devis|honoraires)\b/],
    answer: "Avant d’émettre un devis ou une facture : 1) vérifiez le client et les coordonnées de facturation ; 2) confirmez la prestation convenue ; 3) contrôlez le régime de TVA applicable et les mentions obligatoires ; 4) vérifiez les montants et échéances ; 5) relisez le document avant émission. Ne communiquez jamais un IBAN ou une donnée bancaire dans la conversation.",
    questions: ["Préparez-vous un devis ou une facture ?", "Quelle prestation a été convenue ?", "Le régime de TVA est-il confirmé ?"],
  },
  {
    roles: ["CANDIDAT"],
    match: [/\b(cv|profil|candidature|postuler)\b/],
    answer: "Pour améliorer votre dossier : 1) vérifiez que votre profil et vos coordonnées sont à jour ; 2) décrivez vos expériences avec des résultats concrets ; 3) adaptez les compétences mises en avant au poste visé ; 4) relisez les documents avant envoi ; 5) suivez l’état de vos candidatures dans votre espace. Ne partagez ici ni numéro d’identité ni information sensible.",
    questions: ["Souhaitez-vous travailler votre CV, votre profil ou une candidature précise ?", "Quel métier ciblez-vous ?"],
  },
  {
    roles: ["ENTREPRISE"],
    match: [/\b(offre|recrutement|candidature|candidat|shortlist)\b/],
    answer: "Pour faire avancer un recrutement : 1) formalisez le besoin et les critères du poste ; 2) consultez les candidatures ou profils présentés dans votre espace ; 3) comparez les profils sur des critères professionnels liés au poste ; 4) demandez les précisions nécessaires ; 5) consignez votre décision et la prochaine étape. Les coordonnées et présentations restent soumises aux règles d’accès de votre compte.",
    questions: ["Recrutez-vous actuellement pour un poste précis ?", "Quels sont vos critères prioritaires ?"],
  },
  {
    roles: ["CONSULTANT"],
    match: [/\b(pipeline|suivi candidat|dossier candidat)\b/],
    answer: "Pour suivre un dossier candidat : 1) vérifiez que le dossier est dans la bonne étape ; 2) consignez uniquement les informations professionnelles utiles ; 3) identifiez le prochain échange ou document attendu ; 4) respectez les consentements et les autorisations de contact ; 5) mettez à jour le suivi après chaque action. Les actions disponibles dépendent de vos permissions actives.",
    questions: ["Quel est le blocage actuel du dossier ?", "Quelle est la prochaine étape attendue ?"],
  },
];

export function getGuidedWorkspaceAnswer(
  role: WorkspaceAssistantRole,
  _topic: WorkspaceAssistantTopic,
  message: string,
  fallback: WorkspaceAssistantAnswer,
): WorkspaceAssistantAnswer {
  const normalized = message.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const workflow = WORKFLOWS.find((item) => item.roles.includes(role) && item.match.some((pattern) => pattern.test(normalized)));
  if (!workflow) return fallback;
  return { answer: workflow.answer, questions: [...workflow.questions].slice(0, 3) };
}

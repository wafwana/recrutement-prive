// Ines — assistante personnelle de l'OWNER, uniquement dans le compte OWNER.
// Traitement 100 % local, données réelles agrégées, aucune donnée inventée,
// aucune donnée personnelle vers un fournisseur IA. Ines propose et prépare ;
// toute action exige la validation explicite de l'OWNER et est journalisée.

import type { InesReadinessItem } from "./ines-readiness";
import { inesReadinessSummary } from "./ines-readiness";

export const INES_NAME = "Ines";

export type InesPoleSnapshot = {
  pole1: { candidates: number; companies: number; openJobs: number; applications: number; cvIntakesPending: number };
  pole2: { prospects: number; projects: number; proposals: number };
  pole3: { requests: number };
  pole4: { opportunities: number };
  unreadNotifications: number;
  trouvaillesPending?: number;
  readiness?: InesReadinessItem[];
  pendingDocuments?: { id: string; candidateId: string; candidateName: string; docType: string; fileName: string; receivedAt: string }[];
};

export type InesProposal = {
  id: string;
  pole: 1 | 2 | 3 | 4;
  title: string;
  detail: string;
  href: string;
  requiresOwnerValidation: true;
};

export function isInesAvailableForRole(role: string | null | undefined): boolean {
  return role === "OWNER";
}

export function buildInesProposals(snapshot: InesPoleSnapshot): InesProposal[] {
  const proposals: InesProposal[] = [];
  for (const doc of (snapshot.pendingDocuments ?? []).slice(0, 10)) {
    proposals.push({
      id: `cv-attente-${doc.id}`,
      pole: 1,
      title: `👤 ${doc.candidateName} — ${doc.docType} en attente de votre validation`,
      detail: `${doc.fileName} reçu le ${doc.receivedAt}. Ouvrez pour vérifier informations et document, puis Accepter ou Refuser.`,
      href: `/espace/owner/cv-en-attente#doc-${doc.id}`,
      requiresOwnerValidation: true,
    });
  }
  if ((snapshot.trouvaillesPending ?? 0) > 0) {
    proposals.push({
      id: "ines-trouvailles",
      pole: 1,
      title: `Valider ${snapshot.trouvaillesPending} trouvaille(s) d'Ines (offres et profils)`,
      detail: "Acceptez ou refusez chaque trouvaille : accepté = dossier créé directement et processus lancé, refus motivé journalisé, aucun contact automatique.",
      href: "/espace/owner/ines/trouvailles",
      requiresOwnerValidation: true,
    });
  }
  if (snapshot.pole1.cvIntakesPending > 0) {
    proposals.push({
      id: "p1-cv-intakes",
      pole: 1,
      title: `Traiter ${snapshot.pole1.cvIntakesPending} CV en attente d'analyse`,
      detail: "Ouvrir la file d'intake CV et valider les analyses une à une.",
      href: "/espace/owner/cv-intake",
      requiresOwnerValidation: true,
    });
  }
  if (snapshot.pole1.openJobs > 0 && snapshot.pole1.applications > 0) {
    proposals.push({
      id: "p1-matching",
      pole: 1,
      title: `Revoir le matching sur ${snapshot.pole1.openJobs} offres ouvertes`,
      detail: `${snapshot.pole1.applications} candidatures au total ; propositions anonymisées à valider avant envoi.`,
      href: "/espace/owner/matching",
      requiresOwnerValidation: true,
    });
  }
  if (snapshot.pole2.proposals > 0) {
    proposals.push({
      id: "p2-proposals",
      pole: 2,
      title: `Suivre ${snapshot.pole2.proposals} propositions solutions tech`,
      detail: `${snapshot.pole2.prospects} prospects, ${snapshot.pole2.projects} projets ; décisions OWNER uniquement.`,
      href: "/espace/owner/solutions-tech",
      requiresOwnerValidation: true,
    });
  }
  if (snapshot.pole3.requests > 0) {
    proposals.push({
      id: "p3-requests",
      pole: 3,
      title: `Qualifier ${snapshot.pole3.requests} demandes formation IA`,
      detail: "Demandes entreprises et candidatures formateurs à arbitrer.",
      href: "/espace/owner/formation-ia",
      requiresOwnerValidation: true,
    });
  }
  if (snapshot.pole4.opportunities > 0) {
    proposals.push({
      id: "p4-opportunities",
      pole: 4,
      title: `Piloter ${snapshot.pole4.opportunities} opportunités d'apport d'affaires`,
      detail: "Affaires personnelles et apporteurs externes cloisonnés ; commissions à valider.",
      href: "/espace/owner/apport-affaires",
      requiresOwnerValidation: true,
    });
  }
  for (const item of snapshot.readiness ?? []) {
    if (!item.ready) {
      proposals.push({
        id: `readiness-${item.id}`,
        pole: 1,
        title: `Finir : ${item.label}`,
        detail: item.ownerAction,
        href: item.href.startsWith("/espace/owner") ? item.href : "/espace/owner",
        requiresOwnerValidation: true,
      });
    }
  }
  if (snapshot.unreadNotifications > 0) {
    proposals.push({
      id: "owner-notifications",
      pole: 1,
      title: `Lire ${snapshot.unreadNotifications} notifications OWNER non lues`,
      detail: "Alertes plateforme en attente de votre arbitrage.",
      href: "/espace/owner",
      requiresOwnerValidation: true,
    });
  }
  return proposals;
}

export function buildInesAnswer(message: string, snapshot: InesPoleSnapshot): { answer: string; proposals: InesProposal[] } {
  const text = message.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const proposals = buildInesProposals(snapshot);
  const lines: string[] = [];
  const wants = (pole: number) =>
    text.includes(`pôle ${pole}`) || text.includes(`pole ${pole}`) || text.includes(`p${pole}`);
  const overview = !wants(1) && !wants(2) && !wants(3) && !wants(4);

  // Intentions concrètes, quels que soient les mots d'Emery : réponse directe
  // avec les noms réels et le bouton d'action, jamais un simple compteur.
  const pending = snapshot.pendingDocuments ?? [];
  if (/cv|candidat|document|piece|attestation|diplome/.test(text) && /attente|valider|validation|verifier|controler|accepter|refuser|rentrer|ouvrir|voir|montre|amene/.test(text)) {
    if (!pending.length) {
      return { answer: "Emery, aucun CV ni candidat n'attend votre validation en ce moment. Tout est à jour. Dès qu'un candidat dépose un document, je vous l'affiche ici avec son nom et le bouton pour vérifier et décider.", proposals: proposals.filter((p) => !p.id.startsWith("cv-attente-")) };
    }
    const list = pending.slice(0, 10).map((d, i) => `${i + 1}. ${d.candidateName} — ${d.docType} (${d.fileName}, reçu le ${d.receivedAt})`).join("\n");
    return {
      answer: `Emery, ${pending.length} document(s) candidat attendent votre validation :\n${list}\nCliquez le bouton sous le nom : vous arrivez sur sa carte, vous ouvrez sa fiche complète et l'aperçu du document, puis ✅ Accepter ou Refuser avec motif. Rien n'est partagé avant votre décision.`,
      proposals: proposals.filter((p) => p.id.startsWith("cv-attente-")),
    };
  }
  const direct: { test: RegExp; answer: string; href: string; title: string }[] = [
    { test: /trouvaille|offre.*(trouve|accepter|refuser)|profil.*(trouve|accepter)/, answer: `Emery, ${snapshot.trouvaillesPending ?? 0} trouvaille(s) à décider. Cliquez le bouton : chaque offre/profil a Accepter — créer le dossier, ou Refuser.`, href: "/espace/owner/ines/trouvailles", title: "Décider les trouvailles" },
    { test: /proposition|proposer|anonymis|envoyer.*candidat|candidat.*envoyer/, answer: "Emery, pas à pas : 1) cliquez le bouton, 2) ouvrez l'offre, 3) choisissez un candidat rapproché, 4) cliquez le gros bouton vert « Envoyer ce candidat anonymisé », 5) vérifiez le mail affiché, 6) cliquez « Valider et envoyer ». La réponse se suit dans le dossier de l'offre, étape 5. L'identité du candidat n'apparaît jamais dans le mail.", href: "/espace/owner/offres-vivier", title: "Étape 1 : ouvrir les offres" },
    { test: /factur|honoraire|prix|tarif/, answer: "Emery, présélection 3 candidats : 99 € + 80 € + 70 €, plafond 249 € TTC, imputé sur les honoraires si embauche. Contrats et facturation sont dans Documents & contrats, cliquez le bouton.", href: "/espace/owner/documents-contrats", title: "Contrats et facturation" },
    { test: /reponse|relance|envoi/, answer: "Emery, les envois et réponses se suivent offre par offre dans chaque dossier, étape 5 Suivi des réponses. Cliquez le bouton, puis l'offre concernée. Si ça ne convient pas, envoyez le candidat suivant, garantie remplacement.", href: "/espace/owner/offres-vivier", title: "Suivre les réponses par offre" },
    { test: /alerte|decision|nouveau|inscription/, answer: `Emery, ${snapshot.unreadNotifications} alerte(s) non lue(s). Cliquez le bouton : chaque alerte nomme la personne ou l'offre et mène directement à l'action.`, href: "/espace/owner/alertes-ines", title: "Ouvrir les alertes et décisions" },
    { test: /entreprise|client|prospect/, answer: `Emery, ${snapshot.pole1.companies} entreprise(s) au total. Cliquez le bouton, puis le nom de l'entreprise pour sa fiche complète.`, href: "/espace/owner/crm", title: "Ouvrir les entreprises" },
    { test: /dossier|suivre|avancement|ou en est/, answer: "Emery, chaque offre a son dossier suivi : propositions, envois, réponses et prochaine action. Cliquez le bouton, puis l'offre concernée.", href: "/espace/owner/offres-vivier", title: "Suivre les dossiers par offre" },
    { test: /contrat|document.*agence|cdi|cdd|alternance/, answer: "Emery, tous les modèles de contrats sont dans Documents & contrats, prêts à remplir avec nom, coordonnées, heures et type de contrat.", href: "/espace/owner/documents-contrats", title: "Ouvrir Documents & contrats" },
  ];
  for (const item of direct) {
    if (item.test.test(text)) {
      return { answer: item.answer, proposals: [{ id: `ines-direct-${item.href}`, pole: 1, title: item.title, detail: "Cliquez Ouvrir : vous arrivez directement à l'action.", href: item.href, requiresOwnerValidation: true }] };
    }
  }

  if (overview || wants(1)) {
    lines.push(
      `Pôle 1 recrutement : ${snapshot.pole1.candidates} candidats, ${snapshot.pole1.companies} entreprises, ${snapshot.pole1.openJobs} offres ouvertes, ${snapshot.pole1.applications} candidatures, ${snapshot.pole1.cvIntakesPending} CV en attente.`,
    );
  }
  if (overview || wants(2)) {
    lines.push(
      `Pôle 2 solutions tech : ${snapshot.pole2.prospects} prospects, ${snapshot.pole2.projects} projets, ${snapshot.pole2.proposals} propositions.`,
    );
  }
  if (overview || wants(3)) {
    lines.push(`Pôle 3 formation IA : ${snapshot.pole3.requests} demandes enregistrées.`);
  }
  if (overview || wants(4)) {
    lines.push(`Pôle 4 apport d'affaires : ${snapshot.pole4.opportunities} opportunités enregistrées.`);
  }
  if (snapshot.unreadNotifications > 0) {
    lines.push(`${snapshot.unreadNotifications} notifications OWNER non lues.`);
  }
  if (/rentab|branchement|encaiss|test|fonctionnel|termin/.test(text) && snapshot.readiness) {
    lines.push(inesReadinessSummary(snapshot.readiness));
  }
  lines.push(
    proposals.length
      ? "Je vous ai préparé des propositions ci-dessous : rien ne sera exécuté sans votre validation, et chaque décision sera journalisée."
      : "Aucune action en attente détectée sur les données réelles actuelles.",
  );
  return { answer: lines.join("\n"), proposals };
}

export type InesDecision = "VALIDATED" | "REJECTED";

export function buildInesDecisionJournal(proposalId: string, decision: InesDecision) {
  return {
    action: decision === "VALIDATED" ? "INES_PROPOSAL_VALIDATED" : "INES_PROPOSAL_REJECTED",
    targetType: "InesProposal",
    targetId: proposalId.slice(0, 120),
    details: { assistant: INES_NAME, decision, executedByAssistant: false },
  };
}

export function parseInesDecisionInput(input: unknown): { proposalId: string; decision: InesDecision } | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  const proposalId = typeof record.proposalId === "string" ? record.proposalId.trim() : "";
  const decision = record.decision;
  if (!proposalId || proposalId.length > 120) return null;
  if (decision !== "VALIDATED" && decision !== "REJECTED") return null;
  return { proposalId, decision };
}

import { prisma } from "@/lib/prisma";
import { PENDING_OFFER_STATUSES, PENDING_PROFILE_STATUSES } from "@/lib/owner/ines-trouvailles";
import { REGISTRATION_ALERT_PREFIX, registrationHref } from "@/lib/owner/registration-alerts";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";

// Centre d'alertes Ines (OWNER seul) : toute évolution, trouvaille et
// décision de la plateforme en ligne, réutilisant OwnerNotification
// existante, aucune migration. Aucune alerte vide : la banderole ne
// s'affiche que s'il y a au moins une alerte non lue ou une décision
// en attente (trouvailles Ines, CV en quarantaine).
export const OWNER_ALERT_PREFIX = "ALERTE INES — ";
export const ALERTES_INES_HREF = "/espace/owner/alertes-ines";

export type OwnerAlertCategory =
  | "TROUVAILLE" | "DOSSIER" | "MATCHING" | "PROPOSITION"
  | "INSCRIPTION" | "DOCUMENT" | "DECISION" | "EVOLUTION";

export const OWNER_ALERT_CATEGORY_LABELS: Record<OwnerAlertCategory, string> = {
  TROUVAILLE: "Trouvaille Ines",
  DOSSIER: "Dossier créé",
  MATCHING: "Matching",
  PROPOSITION: "Proposition",
  INSCRIPTION: "Nouvelle inscription",
  DOCUMENT: "Document à contrôler",
  DECISION: "Décision à prendre",
  EVOLUTION: "Évolution plateforme",
};

const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

/** Classement déterministe d'une notification existante, sans donnée inventée. */
export function classifyOwnerAlert(title: string, message = ""): OwnerAlertCategory {
  const text = `${title} ${message}`.toLowerCase();
  if (title.startsWith(REGISTRATION_ALERT_PREFIX)) return "INSCRIPTION";
  if (/trouvaille|offre trouvée|profil trouvé|sourcing|proactive/.test(text)) return "TROUVAILLE";
  if (/dossier créé|dossier profil|processus lancé/.test(text)) return "DOSSIER";
  if (/proposition|présentation candidat/.test(text)) return "PROPOSITION";
  if (/matching|rapproché|compatibilité/.test(text)) return "MATCHING";
  if (/cv|document|quarantaine|antivirus|attestation|diplôme/.test(text)) return "DOCUMENT";
  if (/décision|valider|accepter|refuser|rgpd|demande/.test(text)) return "DECISION";
  return "EVOLUTION";
}

/** Lien direct interne connu selon la catégorie, jamais d'URL externe. */
export function ownerAlertHref(category: OwnerAlertCategory, senderRole: string | null, documentId: string | null): string {
  const id = documentId && ID_PATTERN.test(documentId) ? encodeURIComponent(documentId) : null;
  switch (category) {
    case "INSCRIPTION": return registrationHref(senderRole ?? "", documentId);
    case "TROUVAILLE": return "/espace/owner/ines/trouvailles";
    case "DOSSIER": return id ? `/espace/owner/offres-vivier/${id}/dossier` : "/espace/owner/ines/trouvailles";
    case "MATCHING": return "/espace/owner/cv-matching";
    case "PROPOSITION": return "/espace/presentations";
    case "DOCUMENT": return "/espace/owner/cv-en-attente";
    case "DECISION": return ALERTES_INES_HREF;
    default: return ALERTES_INES_HREF;
  }
}

export function ownerAlertData(category: OwnerAlertCategory, title: string, message: string, targetId?: string) {
  const cleanTitle = title.replace(/\s+/g, " ").trim().slice(0, 140);
  const cleanMessage = message.replace(/\s+/g, " ").trim().slice(0, 500);
  return {
    title: `${OWNER_ALERT_PREFIX}${OWNER_ALERT_CATEGORY_LABELS[category]} — ${cleanTitle}`,
    message: cleanMessage,
    senderName: "Ines",
    senderRole: category,
    documentId: targetId && ID_PATTERN.test(targetId) ? targetId : null,
    status: "UNREAD",
  };
}

/** Crée une alerte, dédupliquée tant qu'une identique non lue existe. */
export async function createOwnerAlert(category: OwnerAlertCategory, title: string, message: string, targetId?: string) {
  const data = ownerAlertData(category, title, message, targetId);
  const existing = await prisma.ownerNotification.findFirst({
    where: { title: data.title, documentId: data.documentId, status: "UNREAD" },
    select: { id: true },
  }).catch(() => null);
  if (existing) return existing.id;
  const created = await prisma.ownerNotification.create({ data, select: { id: true } }).catch(() => null);
  return created?.id ?? null;
}

export async function listOwnerAlerts(take = 100) {
  const rows = await prisma.ownerNotification.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, title: true, message: true, senderName: true, senderRole: true, documentId: true, status: true, createdAt: true },
  });
  return rows.map((row) => {
    const category = (row.title.startsWith(OWNER_ALERT_PREFIX) && row.senderRole && row.senderRole in OWNER_ALERT_CATEGORY_LABELS
      ? row.senderRole
      : classifyOwnerAlert(row.title, row.message)) as OwnerAlertCategory;
    return { ...row, category, href: ownerAlertHref(category, row.senderRole, row.documentId) };
  });
}

/** Décisions en attente même sans notification : trouvailles + quarantaine. */
export async function pendingDecisionCounts() {
  const [offers, profiles, documents] = await Promise.all([
    prisma.externalJobOpportunity.count({ where: { status: { in: [...PENDING_OFFER_STATUSES] } } }),
    prisma.sourcedCandidate.count({ where: { status: { in: [...PENDING_PROFILE_STATUSES] } } }),
    prisma.candidateDocument.count({ where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } } }),
  ]);
  return { offers, profiles, documents, total: offers + profiles + documents };
}

export async function ownerAlertsSummary() {
  const [unread, pending] = await Promise.all([
    prisma.ownerNotification.count({ where: { status: "UNREAD" } }),
    pendingDecisionCounts(),
  ]);
  return { unread, pending, total: unread + pending.total };
}

export type OwnerAlertAction = { label: string; href: string; primary?: boolean };

/** Étape actuelle + prochaine action en français simple, selon le statut
 *  réel de l'offre liée à l'alerte. Jamais seulement « marquer comme lu ». */
export function ownerAlertStep(category: OwnerAlertCategory, offerStatus: string | null): { step: string; next: string } {
  if (offerStatus && ["DETECTED", "A_QUALIFIER", "QUALIFYING", "QUALIFIED", "MATCHING"].includes(offerStatus)) {
    return {
      step: "Étape actuelle : offre trouvée, en attente de votre décision.",
      next: "Prochaine action : Accepter / refuser cette offre directement sur cette alerte, boutons « Accepter — créer le dossier » ou « Refuser ». Acceptée = dossier créé et processus lancé directement par Ines.",
    };
  }
  if (offerStatus === "INTEGRATED_DRAFT") {
    return {
      step: "Étape actuelle : dossier créé, processus lancé (matching et propositions anonymisées).",
      next: "Prochaine action : cliquez « Voir les propositions » pour accepter ou refuser chaque proposition candidat, ou « Suivre le dossier » pour l'avancement complet.",
    };
  }
  if (offerStatus === "REJECTED") {
    return { step: "Étape actuelle : offre refusée, motif journalisé.", next: "Prochaine action : aucune, aucun contact n'a été pris." };
  }
  switch (category) {
    case "TROUVAILLE":
      return { step: "Étape actuelle : trouvaille en attente de votre décision.", next: "Prochaine action : cliquez « Accepter — créer le dossier » ou « Refuser » dans Décisions à prendre maintenant, en haut de cette page." };
    case "DOSSIER":
      return { step: "Étape actuelle : dossier créé, processus lancé.", next: "Prochaine action : voir les propositions ou suivre le dossier." };
    case "MATCHING":
      return { step: "Étape actuelle : matching en cours.", next: "Prochaine action : voir les profils rapprochés et les propositions." };
    case "PROPOSITION":
      return { step: "Étape actuelle : proposition candidat à décider.", next: "Prochaine action : acceptez ou refusez la proposition dans les présentations." };
    case "DOCUMENT":
      return { step: "Étape actuelle : document en attente de votre contrôle.", next: "Prochaine action : cliquez directement « Accepter — valider ce document » ou « Refuser » sur cette alerte." };
    case "INSCRIPTION":
      return { step: "Étape actuelle : nouvelle inscription arrivée.", next: "Prochaine action : ouvrez la fiche de l'inscrit." };
    default:
      return { step: "Étape actuelle : évolution de la plateforme.", next: "Prochaine action : ouvrez l'action liée." };
  }
}

/** Boutons directs d'une alerte dossier/offre : propositions, suivi, décision. */
export function ownerAlertActions(
  category: OwnerAlertCategory,
  documentId: string | null,
  offerStatus: string | null,
): OwnerAlertAction[] {
  const id = documentId && ID_PATTERN.test(documentId) ? encodeURIComponent(documentId) : null;
  const actions: OwnerAlertAction[] = [];
  if (offerStatus && ["DETECTED", "A_QUALIFIER", "QUALIFYING", "QUALIFIED", "MATCHING"].includes(offerStatus)) {
    actions.push({ label: "👁️ Voir l'offre", href: id ? `/espace/owner/offres-vivier/${id}` : "/espace/owner/ines/trouvailles" });
    if (id) actions.push({ label: "📂 Suivre le dossier", href: `/espace/owner/offres-vivier/${id}/dossier` });
    actions.push({ label: "👥 Voir les propositions", href: id ? `/espace/owner/offres-vivier/${id}/propositions` : "/espace/presentations" });
    return actions;
  }
  if (offerStatus === "INTEGRATED_DRAFT" || category === "DOSSIER" || category === "MATCHING" || category === "PROPOSITION") {
    actions.push({ label: "👥 Voir les propositions", href: id ? `/espace/owner/offres-vivier/${id}/propositions` : "/espace/presentations", primary: true });
    if (id) actions.push({ label: "📂 Suivre le dossier", href: `/espace/owner/offres-vivier/${id}/dossier` });
    actions.push({ label: "✅ Accepter / refuser une proposition", href: "/espace/presentations" });
    return actions;
  }
  const clear: Partial<Record<OwnerAlertCategory, OwnerAlertAction>> = {
    TROUVAILLE: { label: "✅ Décider maintenant ↑", href: "/espace/owner/alertes-ines", primary: true },
    DOCUMENT: { label: "✅ Valider les CV en attente →", href: "/espace/owner/cv-en-attente", primary: true },
    INSCRIPTION: { label: "👁️ Voir les nouvelles inscriptions →", href: "/espace/owner/nouvelles-inscriptions", primary: true },
    DECISION: { label: "✅ Décider maintenant ↑", href: "/espace/owner/alertes-ines", primary: true },
    EVOLUTION: { label: "📂 Suivre les dossiers →", href: "/espace/owner/offres-vivier", primary: true },
  };
  actions.push(clear[category] ?? { label: "📂 Suivre les dossiers →", href: "/espace/owner/offres-vivier", primary: true });
  return actions;
}

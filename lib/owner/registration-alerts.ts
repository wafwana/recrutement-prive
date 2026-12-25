import { prisma } from "@/lib/prisma";

// Alerte OWNER « nouvelles inscriptions » : réutilise OwnerNotification
// existante, aucune migration. Le préfixe de titre identifie la famille,
// senderRole porte le type, documentId (sans FK) porte l'identifiant de la
// fiche, senderName le libellé affichable. Aucun e-mail/téléphone/CV dedans.
export const REGISTRATION_ALERT_PREFIX = "NOUVELLE INSCRIPTION — ";

export type RegistrationKind =
  | "CANDIDAT" | "ENTREPRISE" | "PARTENAIRE" | "FORMATEUR" | "APPORTEUR" | "FORMATION_ENTREPRISE";

export const REGISTRATION_KIND_LABELS: Record<RegistrationKind, string> = {
  CANDIDAT: "Candidat",
  ENTREPRISE: "Entreprise",
  PARTENAIRE: "Partenaire",
  FORMATEUR: "Formateur (Pôle 3)",
  APPORTEUR: "Apporteur d'affaires (Pôle 4)",
  FORMATION_ENTREPRISE: "Demande formation entreprise (Pôle 3)",
};

const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

// Lien direct vers la fiche, uniquement des chemins internes connus.
export function registrationHref(kind: string, targetId: string | null | undefined): string {
  const id = targetId && ID_PATTERN.test(targetId) ? encodeURIComponent(targetId) : null;
  switch (kind) {
    case "CANDIDAT": return id ? `/espace/owner/candidats?fiche=${id}` : "/espace/owner/candidats";
    case "ENTREPRISE": return id ? `/espace/owner?entreprise=${id}#entreprises` : "/espace/owner#entreprises";
    case "PARTENAIRE": return id ? `/espace/owner/partenaires?fiche=${id}` : "/espace/owner/partenaires";
    case "FORMATEUR":
    case "FORMATION_ENTREPRISE": return "/espace/owner/formation-ia";
    case "APPORTEUR": return "/espace/owner/apport-affaires";
    default: return "/espace/owner/nouvelles-inscriptions";
  }
}

export function registrationAlertData(kind: RegistrationKind, label: string, targetId: string) {
  const clean = label.replace(/\s+/g, " ").trim().slice(0, 120) || REGISTRATION_KIND_LABELS[kind];
  return {
    title: `${REGISTRATION_ALERT_PREFIX}${REGISTRATION_KIND_LABELS[kind]}`,
    message: `${clean} vient de s'inscrire. Ouvrir la fiche depuis « Nouvelles inscriptions » ou le badge OWNER.`,
    senderName: clean,
    senderRole: kind,
    documentId: targetId,
    status: "UNREAD",
  };
}

type Tx = { ownerNotification: { create: (args: { data: ReturnType<typeof registrationAlertData> }) => Promise<unknown> } };

// Dans la transaction d'inscription quand elle existe (candidat/entreprise).
export async function createRegistrationAlertTx(tx: Tx, kind: RegistrationKind, label: string, targetId: string) {
  await tx.ownerNotification.create({ data: registrationAlertData(kind, label, targetId) });
}

// Hors transaction : ne bloque jamais le parcours de l'inscrit.
export async function createRegistrationAlert(kind: RegistrationKind, label: string, targetId: string) {
  await prisma.ownerNotification.create({ data: registrationAlertData(kind, label, targetId) }).catch(() => undefined);
}

export async function listRegistrationAlerts(take = 50) {
  return prisma.ownerNotification.findMany({
    where: { title: { startsWith: REGISTRATION_ALERT_PREFIX } },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, title: true, message: true, senderName: true, senderRole: true, documentId: true, status: true, createdAt: true },
  });
}

export async function countUnreadRegistrationAlerts() {
  return prisma.ownerNotification.count({
    where: { title: { startsWith: REGISTRATION_ALERT_PREFIX }, status: "UNREAD" },
  });
}

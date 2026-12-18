import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  getNotificationPreferences,
  setNotificationPreference,
} from "@/lib/notifications/service";
import {
  RGPD_AUDIT_ACTIONS,
  isAccountSettingsRole,
  type AccountSession,
  type AccountSettingsStore,
} from "@/lib/account/settings";

/**
 * Session du compte connecté, limitée aux rôles candidat/entreprise.
 * Fail-closed : tout autre rôle (OWNER, ADMIN, CONSULTANT, inconnu) ou
 * l'absence de session renvoie null. L'identifiant vient uniquement de la
 * session serveur, jamais du corps de la requête.
 */
export async function getAccountSession(): Promise<AccountSession | null> {
  const session = getActiveSessionContext() ?? (await auth());
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !isAccountSettingsRole(role)) return null;
  // Vérification en base : le rôle de session doit toujours correspondre au
  // compte réel et actif (un JWT ancien ne suffit pas).
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE" || user.role !== role) return null;
  return { userId, role };
}

/**
 * Branchement sur les mécanismes existants, sans migration :
 * - préférences : service notifications (SystemSetting) ;
 * - audit : AuditLog ;
 * - demande RGPD : AuditLog + OwnerNotification dans une même transaction,
 *   pour un traitement humain tracé. Aucune suppression automatique.
 */
export const accountSettingsStore: AccountSettingsStore = {
  getPreferences: (userId) => getNotificationPreferences(userId),
  setPreference: (userId, category, enabled) => setNotificationPreference(userId, category, enabled),
  async recordAudit(entry) {
    await prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId,
        actorRole: entry.actorRole,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        details: entry.details as never,
      },
    });
  },
  async findRecentRgpdRequest(userId, type, since) {
    const row = await prisma.auditLog.findFirst({
      where: {
        actorUserId: userId,
        action: RGPD_AUDIT_ACTIONS[type],
        targetType: "USER",
        targetId: userId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
    });
    return row;
  },
  async createRgpdRequest(entry) {
    const action = RGPD_AUDIT_ACTIONS[entry.type];
    const label = entry.type === "export" ? "d'export de données" : "de suppression de compte/données";
    return prisma.$transaction(async (tx) => {
      const audit = await tx.auditLog.create({
        data: {
          actorUserId: entry.userId,
          actorRole: entry.role,
          action,
          targetType: "USER",
          targetId: entry.userId,
          details: {
            type: entry.type,
            reason: entry.reason,
            processing: "HUMAN_REVIEW_REQUIRED",
            automaticDeletion: false,
          },
        },
        select: { id: true, createdAt: true },
      });
      await tx.ownerNotification.create({
        data: {
          title: `Demande RGPD ${label} à traiter`,
          message:
            `Un compte ${entry.role === "CANDIDAT" ? "candidat" : "entreprise"} a enregistré une demande RGPD ${label} ` +
            `(référence d'audit ${audit.id}). Traitement humain requis : vérifier l'identité du demandeur avant tout export ou suppression, ` +
            `délai cible d'un mois, tenir compte des obligations légales de conservation. Aucune action automatique n'a été effectuée.`,
          senderRole: entry.role,
          status: "UNREAD",
        },
      });
      return audit;
    });
  },
  async listRgpdRequests(userId) {
    return prisma.auditLog.findMany({
      where: {
        actorUserId: userId,
        targetType: "USER",
        targetId: userId,
        action: { in: [RGPD_AUDIT_ACTIONS.export, RGPD_AUDIT_ACTIONS.suppression] },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, action: true, createdAt: true },
    });
  },
};

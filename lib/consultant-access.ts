import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

export type ConsultantAccess = {
  userId: string;
};

/**
 * Accès consultant strict, fail-closed : session CONSULTANT revérifiée en
 * base (rôle et statut ACTIVE), pour qu'une session périmée ou un compte
 * désactivé/rétrogradé ne conserve aucun accès. Aucun droit OWNER/ADMIN
 * n'est accordé ni modifié ici.
 */
export async function requireConsultantAccess(): Promise<ConsultantAccess> {
  let session = getActiveSessionContext();
  if (!session) {
    try {
      session = await auth();
    } catch {
      // Fail closed hors contexte de requête authentifié valide.
    }
  }
  if (!session?.user?.id || session.user.role !== "CONSULTANT") {
    throw new Error("Accès consultant requis");
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, status: true },
  });
  if (!user || user.role !== "CONSULTANT" || user.status !== "ACTIVE") {
    throw new Error("Accès consultant requis");
  }
  return { userId: user.id };
}

/**
 * Permission métier du consultant, selon le modèle existant
 * (`lib/auth/permissions.ts`, permissions accordées par l'OWNER).
 * Sans permission accordée : refus, jamais d'élargissement implicite
 * du seul fait du rôle CONSULTANT.
 */
export async function consultantHasPermission(
  access: ConsultantAccess,
  permission: Permission,
): Promise<boolean> {
  return hasPermission(access.userId, "CONSULTANT", permission);
}

export async function requireConsultantPermission(
  permission: Permission,
): Promise<ConsultantAccess> {
  const access = await requireConsultantAccess();
  if (!(await consultantHasPermission(access, permission))) {
    throw new Error("Permission consultant non accordée par l'OWNER.");
  }
  return access;
}

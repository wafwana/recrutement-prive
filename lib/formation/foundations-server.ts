import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FOUNDATIONS_UNAVAILABLE, aggregateAvailabilityPossibilities, isFoundationsTableMissing } from "./foundations";

// Accès serveur aux fondations Pôle 3. Permissions fail-closed revérifiées
// en base : le rôle de session ne suffit jamais, le compte est relu en base
// (rôle + statut ACTIVE) et le profil complémentaire formateur, l'appartenance
// entreprise ou le lien salarié sont contrôlés sur les tables elles-mêmes.
// Aucun nouveau rôle : OWNER/ADMIN sont exclus du profil formateur, et la
// vérification des justificatifs est strictement OWNER (jamais ADMIN).

export type FoundationsActor = { userId: string; role: string };

export async function getFoundationsActor(): Promise<FoundationsActor | null> {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, status: true } });
  if (!user || user.status !== "ACTIVE") return null;
  return { userId: user.id, role: user.role };
}

export function foundationsUnavailableResponse() {
  return NextResponse.json({ ...FOUNDATIONS_UNAVAILABLE }, { status: 503, headers: { "Retry-After": "3600" } });
}

// Enveloppe fail-closed : tables absentes (code déployé avant la migration
// OWNER) → état explicite indisponible, jamais d'erreur opaque ni de repli.
export async function withFoundations<T>(run: () => Promise<T>): Promise<T | NextResponse> {
  try {
    return await run();
  } catch (error) {
    if (isFoundationsTableMissing(error)) return foundationsUnavailableResponse();
    throw error;
  }
}

export async function auditFoundation(
  actor: FoundationsActor, action: string, targetType: string, targetId: string,
  details?: Record<string, unknown>,
) {
  await prisma.auditLog.create({
    data: { actorUserId: actor.userId, actorRole: actor.role, action, targetType, targetId, details: details as object | undefined },
  }).catch(() => undefined);
}

// Notification OWNER sans donnée personnelle superflue : identifiants et
// codes uniquement, jamais nom, e-mail, contenu de document ou calendrier.
export async function notifyOwnerFoundation(title: string, message: string, senderRole: string) {
  await prisma.ownerNotification.create({ data: { title, message, senderRole } }).catch(() => undefined);
}

export async function getOwnTrainerProfile(userId: string) {
  return prisma.trainerProfile.findUnique({ where: { userId } });
}

// Possibilités agrégées visibles par les entreprises : seuls les formateurs
// VERIFIE comptent, seuls des compteurs par jour sortent du serveur.
export async function companyAvailabilityPossibilities(days = 30) {
  const from = new Date();
  const until = new Date(from.getTime() + days * 24 * 3600 * 1000);
  const slots = await prisma.trainerAvailability.findMany({
    where: {
      startsAt: { lt: until }, endsAt: { gt: from },
      trainerProfile: { verificationStatus: "VERIFIE" },
    },
    select: { trainerProfileId: true, startsAt: true, endsAt: true, kind: true },
  });
  return aggregateAvailabilityPossibilities(slots, from, days);
}

export const trainerProfileSelect = {
  id: true, userId: true, applicationRecordId: true, displayCode: true, category: true,
  verificationStatus: true, presentation: true, expertise: true, zones: true, modality: true,
  languages: true, publicHeadline: true, verifiedAt: true, createdAt: true, updatedAt: true,
} as const;

export const trainerDocumentMetaSelect = {
  id: true, trainerProfileId: true, kind: true, name: true, mimeType: true, size: true,
  sha256: true, scanStatus: true, reviewStatus: true, reviewedAt: true, createdAt: true, updatedAt: true,
} as const;

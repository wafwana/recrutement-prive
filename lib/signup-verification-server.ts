import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/password-crypto";
import {
  isLoginBlockedPendingEmailVerification,
  issueEmailVerificationToken,
  sendEmailVerificationEmail,
  sendExistingAccountNoticeEmail,
  type EmailVerificationStore,
} from "@/lib/signup-verification";

/** Adaptateur Prisma du magasin de jetons de vérification (voir lib/signup-verification.ts). */
export const prismaEmailVerificationStore: EmailVerificationStore = {
  async invalidateUnusedTokens(email, now) {
    await prisma.emailVerificationToken.updateMany({
      where: { email, usedAt: null },
      data: { usedAt: now },
    });
  },
  async createToken(data) {
    await prisma.emailVerificationToken.create({ data });
  },
  async consumeToken(tokenHash, now) {
    // Consommation atomique à usage unique, comme la réinitialisation de mot de passe.
    const consumed = await prisma.emailVerificationToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (consumed.count === 0) return null;
    return prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
  },
  async markEmailVerified(email, now) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, emailVerified: true },
    });
    if (!user) return false;
    if (!user.emailVerified) {
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: now },
        select: { id: true },
      });
      await prisma.auditLog.create({
        data: {
          actorUserId: user.id,
          actorRole: user.role,
          action: "EMAIL_VERIFIED",
          targetType: "USER",
          targetId: user.id,
          details: { method: "EMAIL_VERIFICATION_LINK" },
        },
      });
    }
    return true;
  },
};

/**
 * Tentative d'inscription avec une adresse déjà inscrite (anti-énumération :
 * la réponse HTTP reste générique). Le titulaire est informé par e-mail :
 * nouveau lien de vérification si son compte du nouveau flux est encore en
 * attente, sinon avis de tentative. Ne crée ni ne modifie aucun compte.
 */
export async function notifyExistingAccountSignupAttempt(email: string): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { role: true, emailVerified: true, consentAcceptedAt: true },
    });
    if (!user) return;
    if (isLoginBlockedPendingEmailVerification(user)) {
      const rawToken = await issueEmailVerificationToken(prismaEmailVerificationStore, email);
      await sendEmailVerificationEmail(email, rawToken);
    } else {
      await sendExistingAccountNoticeEmail(email);
    }
  } catch {
    console.error("[notifyExistingAccountSignupAttempt] notification failed");
  }
}

/** Jeton factice déjà consommé : égalise comptage et comportement pour les adresses inconnues (même patron que le reset). */
export async function createDummyEmailVerificationToken(email: string): Promise<void> {
  const now = new Date();
  await prisma.emailVerificationToken.create({
    data: {
      email,
      tokenHash: hashToken(`dummy-${randomBytes(32).toString("hex")}`),
      expiresAt: now,
      usedAt: now,
    },
  });
}

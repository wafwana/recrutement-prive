"use server";

import { prisma } from "@/lib/prisma";
import {
  checkSignupRateLimit,
  currentClientIp,
  GENERIC_RESEND_MESSAGE,
  GENERIC_VERIFICATION_ERROR,
  isLoginBlockedPendingEmailVerification,
  issueEmailVerificationToken,
  sendEmailVerificationEmail,
  SIGNUP_RATE_LIMITS,
  verifyEmailToken,
} from "@/lib/signup-verification";
import {
  createDummyEmailVerificationToken,
  prismaEmailVerificationStore,
} from "@/lib/signup-verification-server";

/**
 * Validation du lien reçu par e-mail. Déclenchée par un clic explicite sur la
 * page (POST via action serveur), jamais par le simple chargement GET, pour
 * que les scanners de liens des messageries ne consomment pas le jeton.
 */
export async function verifyEmailAddress(token: string) {
  try {
    const ip = await currentClientIp();
    if (!checkSignupRateLimit("verify", ip)) {
      return { ok: false, error: GENERIC_VERIFICATION_ERROR };
    }
    const result = await verifyEmailToken(prismaEmailVerificationStore, String(token ?? ""));
    if (!result.ok) return { ok: false, error: result.error };
    return { ok: true, message: "Votre adresse e-mail est vérifiée. Vous pouvez maintenant vous connecter." };
  } catch {
    console.error("[verifyEmailAddress] error");
    return { ok: false, error: GENERIC_VERIFICATION_ERROR };
  }
}

/**
 * Renvoi d'un lien de vérification. Réponse toujours générique
 * (anti-énumération), rate-limit mémoire IP/e-mail + comptage persistant des
 * jetons émis dans l'heure, comme la réinitialisation de mot de passe.
 * Seuls les comptes du nouveau flux en attente reçoivent un vrai lien ; les
 * adresses inconnues, déjà vérifiées ou antérieures au mécanisme reçoivent un
 * jeton factice consommé et aucun e-mail.
 */
export async function resendEmailVerification(formData: FormData) {
  const generic = { ok: true, message: GENERIC_RESEND_MESSAGE };
  try {
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return generic;

    const ip = await currentClientIp();
    if (!checkSignupRateLimit("resend", ip, email)) return generic;

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentTokenCount = await prisma.emailVerificationToken.count({
      where: { email, createdAt: { gte: oneHourAgo } },
    });
    if (recentTokenCount >= SIGNUP_RATE_LIMITS.resendPerEmail) return generic;

    const user = await prisma.user.findUnique({
      where: { email },
      select: { role: true, emailVerified: true, consentAcceptedAt: true },
    });

    if (!user || !isLoginBlockedPendingEmailVerification(user)) {
      await createDummyEmailVerificationToken(email);
      return generic;
    }

    const rawToken = await issueEmailVerificationToken(prismaEmailVerificationStore, email);
    await sendEmailVerificationEmail(email, rawToken);
    return generic;
  } catch {
    console.error("[resendEmailVerification] error");
    return generic;
  }
}

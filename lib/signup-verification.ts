import { randomBytes } from "crypto";
import { hashToken } from "@/lib/password-crypto";
import { rateLimit } from "@/lib/security/rate-limit";
import { sendEmail } from "@/lib/email/service";
import { getAppBaseUrl } from "@/lib/url";

/**
 * Consentement explicite à l'inscription + vérification d'adresse e-mail.
 *
 * Choix de conception (prototype P0, voir rapport de préparation) :
 * - Le consentement d'inscription est tracé sur `User.consentAcceptedAt` /
 *   `User.consentVersion` (+ entrée AuditLog dans la même transaction).
 *   Il ne réutilise PAS `CandidateProfile.preferences.consentStatus`, qui
 *   porte déjà le consentement de partage/matching (AUTHORIZED/REVOKED) :
 *   cocher les CGU à l'inscription ne doit jamais autoriser le partage du CV.
 * - La vérification d'e-mail réutilise `User.emailVerified` (existant, jamais
 *   renseigné jusqu'ici) et une table dédiée `EmailVerificationToken`,
 *   calquée sur `PasswordResetToken` (hash SHA-256, expiration, usage unique
 *   atomique) sans en réutiliser les jetons : un lien de vérification ne doit
 *   jamais pouvoir réinitialiser un mot de passe, et inversement.
 * - Aucune page CGU n'existe dans le dépôt : les documents visés sont les
 *   mentions légales et la politique de confidentialité existantes. La
 *   version ci-dessous doit être incrémentée si ces textes (ou de futures
 *   CGU) changent, pour garder une preuve de ce qui a été accepté.
 */
export const SIGNUP_CONSENT_VERSION = "2026-12-16";
export const SIGNUP_CONSENT_DOCUMENTS = [
  "/mentions-legales",
  "/politique-confidentialite",
] as const;

export const SIGNUP_CONSENT_ERROR =
  "Vous devez accepter les mentions légales et la politique de confidentialité pour créer un compte.";

/** Réponse unique, que l'adresse soit nouvelle ou déjà inscrite (anti-énumération). */
export const GENERIC_SIGNUP_MESSAGE =
  "Si cette adresse e-mail peut être inscrite, un e-mail de vérification vient de vous être envoyé. Cliquez sur le lien qu’il contient pour activer votre compte, puis connectez-vous.";

export const GENERIC_RESEND_MESSAGE =
  "Si un compte en attente de vérification est associé à cette adresse e-mail, un nouveau lien de vérification vient de vous être envoyé.";

export const GENERIC_VERIFICATION_ERROR =
  "Ce lien de vérification est invalide, expiré ou déjà utilisé. Demandez un nouveau lien ci-dessous.";

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

const RATE_WINDOW_MS = 60 * 60 * 1000;
export const SIGNUP_RATE_LIMITS = {
  /** Tentatives d'inscription par adresse IP et par heure. */
  registrationPerIp: 10,
  /** Tentatives d'inscription par adresse e-mail (hashée) et par heure. */
  registrationPerEmail: 5,
  /** Renvois de lien de vérification par adresse IP et par heure. */
  resendPerIp: 10,
  /** Renvois de lien de vérification par adresse e-mail (hashée) et par heure. */
  resendPerEmail: 3,
  /** Tentatives de validation de jeton par adresse IP et par heure. */
  verifyPerIp: 20,
} as const;

/** Le consentement doit être un acte explicite : case cochée, jamais pré-cochée ni implicite. */
export function hasExplicitSignupConsent(value: FormDataEntryValue | null | undefined): boolean {
  return value === "on" || value === "true";
}

export type PendingVerificationUser = {
  role: string;
  emailVerified: Date | null;
  consentAcceptedAt: Date | null;
};

/**
 * Blocage de connexion réservé aux comptes créés par le nouveau flux
 * (consentement horodaté présent) dont l'e-mail n'est pas encore vérifié.
 * Les comptes existants (consentAcceptedAt null, emailVerified null car le
 * champ n'était jamais renseigné) restent connectables : pas de verrouillage
 * rétroactif. OWNER/ADMIN ne s'inscrivent pas en libre-service et ne sont
 * jamais bloqués par ce mécanisme (gouvernance intacte).
 */
export function isLoginBlockedPendingEmailVerification(user: PendingVerificationUser): boolean {
  return (
    (user.role === "CANDIDAT" || user.role === "ENTREPRISE") &&
    user.consentAcceptedAt !== null &&
    user.emailVerified === null
  );
}

export function createEmailVerificationToken(email: string, now = new Date()) {
  const rawToken = randomBytes(32).toString("hex");
  return {
    rawToken,
    data: {
      email,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS),
    },
  };
}

export type EmailVerificationTokenRecord = {
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
};

export function isEmailVerificationTokenUsable(
  record: EmailVerificationTokenRecord | null | undefined,
  now = new Date(),
): boolean {
  return Boolean(record && record.usedAt === null && record.expiresAt > now);
}

/**
 * Magasin minimal injectable : les actions serveur le branchent sur Prisma,
 * les tests comportementaux sur une implémentation en mémoire synthétique.
 * `consumeToken` doit être atomique (un seul gagnant en cas de double clic /
 * requêtes concurrentes) : côté Prisma, updateMany conditionnel sur
 * usedAt=null et expiresAt>now, comme la réinitialisation de mot de passe.
 */
export interface EmailVerificationStore {
  invalidateUnusedTokens(email: string, now: Date): Promise<void>;
  createToken(data: { email: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  consumeToken(tokenHash: string, now: Date): Promise<EmailVerificationTokenRecord | null>;
  markEmailVerified(email: string, now: Date): Promise<boolean>;
}

/** Émet un jeton (les anciens liens inutilisés sont invalidés) et retourne le jeton brut, jamais stocké. */
export async function issueEmailVerificationToken(
  store: EmailVerificationStore,
  email: string,
  now = new Date(),
): Promise<string> {
  const { rawToken, data } = createEmailVerificationToken(email, now);
  await store.invalidateUnusedTokens(email, now);
  await store.createToken(data);
  return rawToken;
}

/**
 * Valide un jeton : consommation atomique à usage unique, puis marquage
 * emailVerified. Toute erreur (inconnu, expiré, déjà utilisé, compte absent)
 * donne le même message générique.
 */
export async function verifyEmailToken(
  store: EmailVerificationStore,
  rawToken: string,
  now = new Date(),
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const token = rawToken.trim();
  if (!/^[a-f0-9]{64}$/.test(token)) return { ok: false, error: GENERIC_VERIFICATION_ERROR };

  const consumed = await store.consumeToken(hashToken(token), now);
  if (!consumed) return { ok: false, error: GENERIC_VERIFICATION_ERROR };

  const marked = await store.markEmailVerified(consumed.email, now);
  if (!marked) return { ok: false, error: GENERIC_VERIFICATION_ERROR };
  return { ok: true, email: consumed.email };
}

type SendEmailFn = typeof sendEmail;

/**
 * Envoi via le service Resend existant. En non-production, `sendEmail`
 * simule l'envoi (aucun e-mail réel). Un échec d'envoi ne détruit pas le
 * compte : l'utilisateur peut demander un nouveau lien (renvoi limité).
 */
export async function sendEmailVerificationEmail(
  email: string,
  rawToken: string,
  send: SendEmailFn = sendEmail,
): Promise<{ ok: boolean; simulated?: boolean }> {
  const verificationUrl = `${getAppBaseUrl()}/verification-email?token=${rawToken}`;
  const result = await send({
    to: email,
    subject: "[Recrutement Privé] Vérifiez votre adresse e-mail",
    html: [
      "<p>Bonjour,</p>",
      "<p>Vous venez de créer un compte Recrutement Privé. Pour l’activer, confirmez votre adresse e-mail en cliquant sur le lien ci-dessous (valable 24 heures, utilisable une seule fois) :</p>",
      `<p><a href="${verificationUrl}">Vérifier mon adresse e-mail</a></p>`,
      `<p>${verificationUrl}</p>`,
      "<p>Si vous n’êtes pas à l’origine de cette inscription, ignorez ce message : le compte ne pourra pas être utilisé sans cette vérification.</p>",
      "<p>L’équipe Recrutement Privé</p>",
    ].join("\n"),
  });
  if (!result.ok) {
    console.error("[sendEmailVerificationEmail] delivery failed");
  }
  return { ok: result.ok, simulated: result.simulated };
}

/** Avis au titulaire d'un compte existant lors d'une tentative d'inscription avec son adresse. */
export async function sendExistingAccountNoticeEmail(
  email: string,
  send: SendEmailFn = sendEmail,
): Promise<{ ok: boolean; simulated?: boolean }> {
  const result = await send({
    to: email,
    subject: "[Recrutement Privé] Tentative d’inscription avec votre adresse e-mail",
    html: [
      "<p>Bonjour,</p>",
      "<p>Une inscription a été tentée avec votre adresse e-mail, alors qu’un compte Recrutement Privé y est déjà associé. Aucun nouveau compte n’a été créé et votre mot de passe n’a pas changé.</p>",
      `<p>Si c’était vous, connectez-vous directement : <a href="${getAppBaseUrl()}/connexion">Se connecter</a>. Mot de passe oublié : <a href="${getAppBaseUrl()}/mot-de-passe-oublie">réinitialiser mon mot de passe</a>.</p>`,
      "<p>Si ce n’était pas vous, vous pouvez ignorer ce message.</p>",
      "<p>L’équipe Recrutement Privé</p>",
    ].join("\n"),
  });
  return { ok: result.ok, simulated: result.simulated };
}

export function clientIpFromHeaders(headers: { get(name: string): string | null }): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/** IP de la requête courante ; "unknown" hors contexte requête (tests directs des actions). */
export async function currentClientIp(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    return clientIpFromHeaders(await headers());
  } catch {
    return "unknown";
  }
}

/**
 * Première ligne de rate-limit (en mémoire, par instance — même limite que
 * lib/security/rate-limit existant). La clé e-mail est hashée pour ne pas
 * conserver d'adresses en clair dans la map. Le renvoi de lien ajoute un
 * comptage persistant en base (voir app/verification-email/actions.ts),
 * comme la réinitialisation de mot de passe.
 */
export function checkSignupRateLimit(
  scope: "registration" | "resend" | "verify",
  ip: string,
  email?: string,
): boolean {
  const perIp =
    scope === "registration"
      ? SIGNUP_RATE_LIMITS.registrationPerIp
      : scope === "resend"
        ? SIGNUP_RATE_LIMITS.resendPerIp
        : SIGNUP_RATE_LIMITS.verifyPerIp;
  if (!rateLimit(`signup:${scope}:ip:${ip}`, perIp, RATE_WINDOW_MS).allowed) return false;
  if (email) {
    const perEmail =
      scope === "registration" ? SIGNUP_RATE_LIMITS.registrationPerEmail : SIGNUP_RATE_LIMITS.resendPerEmail;
    if (!rateLimit(`signup:${scope}:email:${hashToken(email)}`, perEmail, RATE_WINDOW_MS).allowed) return false;
  }
  return true;
}

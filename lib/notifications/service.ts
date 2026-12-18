import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/service";

/**
 * Notifications candidat / entreprise (email, via le service Resend existant).
 *
 * Principes :
 * - aucun contenu sensible superflu : jamais de CV en pièce jointe, jamais les
 *   coordonnées ni l'identité de l'autre partie (présentation anonyme incluse),
 *   jamais le corps d'un message ;
 * - préférences par catégorie + lien de désinscription signé dans chaque email
 *   non transactionnel ;
 * - anti-spam : plafond par destinataire et par catégorie, déduplication par
 *   clé d'événement ;
 * - échec d'envoi non bloquant : une notification ne fait jamais échouer
 *   l'action métier qui l'a déclenchée.
 * L'in-app générique n'existe pas encore (seul OwnerNotification existe) :
 * il exigerait une migration, décision OWNER séparée.
 */

export type NotificationCategory =
  | "inscription"
  | "candidature"
  | "matching"
  | "presentation"
  | "decision"
  | "message"
  | "apport";

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  "inscription",
  "candidature",
  "matching",
  "presentation",
  "decision",
  "message",
  "apport",
];

/** Plafonds anti-spam par destinataire : [max envois, fenêtre ms]. */
const RATE_LIMITS: Record<NotificationCategory, { max: number; windowMs: number }> = {
  inscription: { max: 2, windowMs: 24 * 60 * 60 * 1000 },
  candidature: { max: 10, windowMs: 24 * 60 * 60 * 1000 },
  matching: { max: 1, windowMs: 24 * 60 * 60 * 1000 },
  presentation: { max: 10, windowMs: 24 * 60 * 60 * 1000 },
  decision: { max: 10, windowMs: 24 * 60 * 60 * 1000 },
  message: { max: 4, windowMs: 60 * 60 * 1000 },
  apport: { max: 10, windowMs: 24 * 60 * 60 * 1000 },
};

export type NotificationPreferences = Partial<Record<NotificationCategory, boolean>>;

export function isNotificationEnabled(
  preferences: NotificationPreferences | null | undefined,
  category: NotificationCategory,
): boolean {
  // L'inscription est transactionnelle (confirmation de compte) : toujours envoyée.
  if (category === "inscription") return true;
  return preferences?.[category] !== false;
}

/** Décision anti-spam pure : horodatages d'envois récents -> envoi autorisé ? */
export function withinRateLimit(
  recentSendTimestamps: number[],
  category: NotificationCategory,
  now: number,
): boolean {
  const { max, windowMs } = RATE_LIMITS[category];
  const recent = recentSendTimestamps.filter((ts) => now - ts < windowMs);
  return recent.length < max;
}

function unsubscribeSecret(): string | null {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  return secret?.trim() ? secret : null;
}

export function signUnsubscribeToken(userId: string, category: NotificationCategory | "all"): string | null {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  const payload = Buffer.from(JSON.stringify({ u: userId, c: category }), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyUnsubscribeToken(
  token: string,
): { userId: string; category: NotificationCategory | "all" } | null {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { u?: unknown; c?: unknown };
    if (typeof parsed.u !== "string" || !parsed.u) return null;
    if (parsed.c !== "all" && !NOTIFICATION_CATEGORIES.includes(parsed.c as NotificationCategory)) return null;
    return { userId: parsed.u, category: parsed.c as NotificationCategory | "all" };
  } catch {
    return null;
  }
}

export function appBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  return (configured?.trim() || "https://www.recrutement-prive.com").replace(/\/$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export type NotificationContent = { subject: string; heading: string; paragraphs: string[]; ctaLabel: string; ctaPath: string };

export function buildNotificationHtml(content: NotificationContent, unsubscribeUrl: string | null): string {
  const paragraphs = content.paragraphs
    .map((paragraph) => `<p style="font-size:14px;line-height:1.6;">${escapeHtml(paragraph)}</p>`)
    .join("");
  const unsubscribe = unsubscribeUrl
    ? `<p style="font-size:11px;color:#888;">Vous recevez cet email car vous avez un compte Recrutement Privé. <a href="${escapeHtml(unsubscribeUrl)}" style="color:#0b1b2b;">Ne plus recevoir ce type de notification</a>.</p>`
    : "";
  return `
    <div style="font-family: Arial, sans-serif; color: #111; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0;">
      <h2 style="color: #0b1b2b; font-size: 18px; border-bottom: 2px solid #c7a15a; padding-bottom: 10px;">${escapeHtml(content.heading)}</h2>
      ${paragraphs}
      <p style="margin: 24px 0;"><a href="${escapeHtml(appBaseUrl() + content.ctaPath)}" style="background:#0b1b2b;color:#fff;padding:10px 18px;text-decoration:none;border-radius:4px;font-size:14px;">${escapeHtml(content.ctaLabel)}</a></p>
      <div style="margin-top: 25px; padding-top: 15px; border-top: 1px solid #eee;">
        ${unsubscribe}
        <p style="font-size:11px;color:#888;">Recrutement Privé — vos coordonnées et votre CV ne sont jamais transmis par email.</p>
      </div>
    </div>`;
}

const prefsKey = (userId: string) => `notifications:prefs:${userId}`;
const rateKey = (userId: string, category: NotificationCategory) => `notifications:rate:${userId}:${category}`;
const dedupeKey = (key: string) => `notifications:dedupe:${key}`;

async function readSetting<T>(key: string): Promise<T | null> {
  try {
    const record = await prisma.systemSetting.findUnique({ where: { key }, select: { value: true } });
    return (record?.value as T) ?? null;
  } catch {
    return null;
  }
}

async function writeSetting(key: string, value: unknown): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key },
    create: { key, value: value as never },
    update: { value: value as never },
  });
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  return (await readSetting<NotificationPreferences>(prefsKey(userId))) ?? {};
}

export async function setNotificationPreference(
  userId: string,
  category: NotificationCategory | "all",
  enabled: boolean,
): Promise<NotificationPreferences> {
  const current = await getNotificationPreferences(userId);
  const next: NotificationPreferences = { ...current };
  if (category === "all") {
    for (const item of NOTIFICATION_CATEGORIES) if (item !== "inscription") next[item] = enabled;
  } else {
    next[category] = enabled;
  }
  await writeSetting(prefsKey(userId), next);
  return next;
}

export type SendNotificationResult =
  | { sent: true }
  | { sent: false; reason: "disabled" | "rate-limited" | "duplicate" | "no-recipient" | "error" };

/**
 * Envoie une notification à un utilisateur de la plateforme.
 * Ne lève jamais : le résultat est journalisé en cas d'échec.
 */
export async function notifyUser(
  userId: string,
  category: NotificationCategory,
  content: NotificationContent,
  options?: { dedupeKey?: string },
): Promise<SendNotificationResult> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, status: true },
    });
    if (!user?.email || user.status !== "ACTIVE") return { sent: false, reason: "no-recipient" };

    const preferences = await getNotificationPreferences(userId);
    if (!isNotificationEnabled(preferences, category)) return { sent: false, reason: "disabled" };

    if (options?.dedupeKey) {
      const already = await readSetting<{ at: string }>(dedupeKey(options.dedupeKey));
      if (already) return { sent: false, reason: "duplicate" };
    }

    const now = Date.now();
    const recent = (await readSetting<number[]>(rateKey(userId, category))) ?? [];
    if (!withinRateLimit(recent, category, now)) return { sent: false, reason: "rate-limited" };

    const token = category === "inscription" ? null : signUnsubscribeToken(userId, category);
    const unsubscribeUrl = token ? `${appBaseUrl()}/api/notifications/unsubscribe?token=${encodeURIComponent(token)}` : null;
    const delivery = await sendEmail({
      to: user.email,
      subject: content.subject,
      html: buildNotificationHtml(content, unsubscribeUrl),
    });
    if (!delivery.ok) {
      console.warn(JSON.stringify({ event: "notification.failed", category, reason: "email" }));
      return { sent: false, reason: "error" };
    }

    const { windowMs } = RATE_LIMITS[category];
    await writeSetting(rateKey(userId, category), [...recent.filter((ts) => now - ts < windowMs), now]);
    if (options?.dedupeKey) await writeSetting(dedupeKey(options.dedupeKey), { at: new Date(now).toISOString() });
    return { sent: true };
  } catch (error) {
    console.warn(JSON.stringify({ event: "notification.failed", category, error: error instanceof Error ? error.name : "UnknownError" }));
    return { sent: false, reason: "error" };
  }
}

/** Notification sans attendre le résultat (fire-and-forget sûr). */
export function notifyUserAsync(
  userId: string,
  category: NotificationCategory,
  content: NotificationContent,
  options?: { dedupeKey?: string },
): void {
  void notifyUser(userId, category, content, options).catch(() => undefined);
}

// --- Contenus métier (sans données personnelles de l'autre partie) ---

export function registrationCandidateContent(): NotificationContent {
  return {
    subject: "Bienvenue sur Recrutement Privé — compte candidat créé",
    heading: "Votre compte candidat est créé",
    paragraphs: [
      "Bonjour, votre inscription candidat est confirmée et votre CV a bien été reçu.",
      "Notre équipe examine votre profil avant toute présentation à une entreprise. Vos coordonnées ne sont jamais transmises sans votre accord.",
    ],
    ctaLabel: "Accéder à mon espace candidat",
    ctaPath: "/espace/candidat",
  };
}

export function registrationCompanyContent(): NotificationContent {
  return {
    subject: "Bienvenue sur Recrutement Privé — compte entreprise créé",
    heading: "Votre compte entreprise est créé",
    paragraphs: [
      "Bonjour, votre inscription entreprise est confirmée.",
      "Vous pouvez déposer vos offres ; les profils candidats vous sont présentés de façon anonyme par notre équipe avant tout échange direct.",
    ],
    ctaLabel: "Accéder à mon espace entreprise",
    ctaPath: "/espace/entreprise",
  };
}

export function applicationSubmittedContent(jobTitle: string): NotificationContent {
  return {
    subject: `Candidature reçue — ${jobTitle}`,
    heading: "Votre candidature est bien reçue",
    paragraphs: [
      `Votre candidature pour le poste « ${jobTitle} » a bien été enregistrée.`,
      "Notre équipe l'examine ; vous serez informé de chaque étape importante depuis votre espace candidat.",
    ],
    ctaLabel: "Suivre ma candidature",
    ctaPath: "/espace/candidat",
  };
}

export function matchingContent(): NotificationContent {
  return {
    subject: "Une opportunité correspond à votre profil",
    heading: "Nouvelle correspondance avec votre profil",
    paragraphs: [
      "Une opportunité suivie par Recrutement Privé correspond à votre profil.",
      "Notre équipe vérifie la pertinence avant toute présentation ; aucun échange direct n'a lieu sans votre accord.",
    ],
    ctaLabel: "Voir mon espace candidat",
    ctaPath: "/espace/candidat",
  };
}

export function presentationCandidateContent(jobTitle: string): NotificationContent {
  return {
    subject: `Votre profil est présenté — ${jobTitle}`,
    heading: "Votre profil est présenté à une entreprise",
    paragraphs: [
      `Votre profil anonyme a été présenté pour le poste « ${jobTitle} ».`,
      "Votre identité et vos coordonnées restent protégées tant que les conditions de mise en relation ne sont pas réunies.",
    ],
    ctaLabel: "Suivre cette présentation",
    ctaPath: "/espace/candidat",
  };
}

export function presentationCompanyContent(jobTitle: string): NotificationContent {
  return {
    subject: `Nouveau profil présenté — ${jobTitle}`,
    heading: "Un profil vous est présenté",
    paragraphs: [
      `Un profil candidat anonyme vous a été présenté pour le poste « ${jobTitle} ».`,
      "Consultez la présentation depuis votre espace entreprise ; l'identité du candidat reste protégée à ce stade.",
    ],
    ctaLabel: "Consulter la présentation",
    ctaPath: "/espace/entreprise",
  };
}

const DECISION_LABELS: Record<string, string> = {
  REVIEWING: "en cours d'examen",
  INTERVIEW: "retenue pour un entretien",
  SHORTLISTED: "présélectionnée",
  REJECTED: "non retenue pour ce poste",
  HIRED: "retenue — félicitations",
};

export function decisionContent(jobTitle: string, status: string): NotificationContent | null {
  const label = DECISION_LABELS[status];
  if (!label) return null;
  return {
    subject: `Mise à jour de votre candidature — ${jobTitle}`,
    heading: "Votre candidature avance",
    paragraphs: [
      `Votre candidature pour le poste « ${jobTitle} » est désormais ${label}.`,
      "Retrouvez le détail et les prochaines étapes dans votre espace candidat.",
    ],
    ctaLabel: "Voir ma candidature",
    ctaPath: "/espace/candidat",
  };
}

const COMPANY_DECISION_LABELS: Record<string, string> = {
  REVIEWING: "en étude",
  INTERVIEW: "en entretien",
  SHORTLISTED: "présélectionnée",
  REJECTED: "non retenue",
  HIRED: "recrutée",
};

/**
 * Confirmation de décision aux membres de l'entreprise.
 * Aucune identité ni coordonnée candidat : seul le poste et le statut.
 */
export function companyDecisionContent(jobTitle: string, status: string): NotificationContent | null {
  const label = COMPANY_DECISION_LABELS[status];
  if (!label) return null;
  return {
    subject: `Décision enregistrée — ${jobTitle}`,
    heading: "Décision de pipeline enregistrée",
    paragraphs: [
      `Une candidature présentée pour le poste « ${jobTitle} » est désormais ${label}.`,
      "Le candidat est informé de l'évolution de sa candidature, sans transmission de vos coordonnées. Retrouvez le dossier anonymisé dans votre espace entreprise.",
    ],
    ctaLabel: "Ouvrir le pipeline",
    ctaPath: "/espace/entreprise#candidatures",
  };
}

export function newMessageContent(): NotificationContent {
  return {
    subject: "Nouveau message sur Recrutement Privé",
    heading: "Vous avez reçu un nouveau message",
    paragraphs: [
      "Un nouveau message vous attend dans votre messagerie Recrutement Privé.",
      "Pour votre confidentialité, son contenu n'est pas inclus dans cet email.",
    ],
    ctaLabel: "Lire le message",
    ctaPath: "/espace",
  };
}

/**
 * Notifications de présentation : candidat + interlocuteurs entreprise actifs.
 * Ne divulgue ni l'identité du candidat à l'entreprise, ni celle de
 * l'entreprise au candidat.
 */
export async function notifyPresentationCreated(presentationId: string): Promise<void> {
  try {
    const presentation = await prisma.missionPresentation.findUnique({
      where: { id: presentationId },
      select: {
        id: true,
        companyId: true,
        mission: { select: { title: true } },
        candidate: { select: { userId: true } },
        company: { select: { members: { select: { userId: true, user: { select: { status: true } } } } } },
      },
    });
    if (!presentation) return;
    const jobTitle = presentation.mission.title;
    await notifyUser(presentation.candidate.userId, "presentation", presentationCandidateContent(jobTitle), {
      dedupeKey: `presentation:candidate:${presentation.id}`,
    });
    const companyUserIds = [...new Set(
      presentation.company.members.filter((member) => member.user.status === "ACTIVE").map((member) => member.userId),
    )].slice(0, 5);
    for (const userId of companyUserIds) {
      await notifyUser(userId, "presentation", presentationCompanyContent(jobTitle), {
        dedupeKey: `presentation:company:${presentation.id}:${userId}`,
      });
    }
  } catch (error) {
    console.warn(JSON.stringify({ event: "notification.presentation.failed", error: error instanceof Error ? error.name : "UnknownError" }));
  }
}

export function notifyPresentationCreatedAsync(presentationId: string): void {
  void notifyPresentationCreated(presentationId).catch(() => undefined);
}

// Pôle 4 apport d'affaires : aucun montant détaillé, aucune coordonnée,
// aucune identité de l'autre partie dans l'email.
export function apportContent(event: string, reference?: string): NotificationContent {
  const ref = reference ? ` (dossier ${reference})` : "";
  return {
    subject: `Recrutement Privé — apport d'affaires : ${event}`,
    heading: "Votre espace apporteur évolue",
    paragraphs: [
      `Événement : ${event}${ref}.`,
      "Connectez-vous à votre espace apporteur pour le détail. Aucune coordonnée ni aucun montant détaillé ne transite par email.",
    ],
    ctaLabel: "Accéder à mon espace apporteur",
    ctaPath: "/espace/apporteur",
  };
}

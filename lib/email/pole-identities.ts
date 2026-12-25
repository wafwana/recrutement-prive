// Identités mail par pôle — Recrutement Privé.
//
// Pôle 1 déjà configuré : contact@recrutement-prive.com (inchangé).
// Pôles 2, 3 et 4 : adresses contact.<pôle>@ sur le domaine existant, aucun achat.
// Redirections Namecheap créées par l'OWNER le 19/12/2026 vers la
// boîte OWNER recrutement.prive@hotmail.com ; Ines trie par provenance
// exacte et prépare la réponse sous l'identité du pôle concerné.
//
// Aucun envoi n'est prétendu avant branchement prouvé : une identité
// Pôle 2/3/4 n'est « active » que si l'OWNER a posé la variable
// POLE_MAIL_<n>_ACTIVE=true après vérification DNS (MX/SPF/DKIM/DMARC)
// et test réel de réception + réponse. Sinon fail-closed : l'adresse
// n'est ni affichée publiquement ni utilisée comme expéditeur.

export const OWNER_INBOX = "recrutement.prive@hotmail.com";

export type PoleMailId = 1 | 2 | 3 | 4;

export interface PoleMailIdentity {
  pole: PoleMailId;
  label: string;
  address: string;
  displayName: string;
  /** Variable OWNER attestant le branchement prouvé (Pôles 2-4). */
  activationEnv: string | null;
}

export const POLE_MAIL_IDENTITIES: readonly PoleMailIdentity[] = [
  {
    pole: 1,
    label: "Recrutement Privé",
    address: "contact@recrutement-prive.com",
    displayName: "Recrutement Privé",
    activationEnv: null, // déjà configuré
  },
  {
    pole: 2,
    label: "Solutions technologiques",
    address: "contact.solutions-technologiques@recrutement-prive.com",
    displayName: "Recrutement Privé — Solutions technologiques",
    activationEnv: "POLE_MAIL_2_ACTIVE",
  },
  {
    pole: 3,
    label: "Formation IA",
    address: "contact.formation-ia@recrutement-prive.com",
    displayName: "Recrutement Privé — Formation IA",
    activationEnv: "POLE_MAIL_3_ACTIVE",
  },
  {
    pole: 4,
    label: "Apporteur d'affaires",
    address: "contact.apporteur-affaires@recrutement-prive.com",
    displayName: "Recrutement Privé — Apporteur d'affaires",
    activationEnv: "POLE_MAIL_4_ACTIVE",
  },
] as const;

export function poleMailIdentity(pole: PoleMailId): PoleMailIdentity {
  return POLE_MAIL_IDENTITIES[pole - 1];
}

/** Active = Pôle 1, ou branchement OWNER prouvé via variable dédiée. */
export function isPoleMailActive(
  pole: PoleMailId,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const identity = poleMailIdentity(pole);
  if (!identity.activationEnv) return true;
  return env[identity.activationEnv]?.trim().toLowerCase() === "true";
}

/** Adresses affichables publiquement : actives uniquement. */
export function publicPoleMailAddresses(
  env: Record<string, string | undefined> = process.env,
): PoleMailIdentity[] {
  return POLE_MAIL_IDENTITIES.filter((i) => isPoleMailActive(i.pole, env));
}

function normalizeAddress(value: string): string {
  // "Nom <a@b>" ou "a@b", insensible casse/espaces ; +tag retiré.
  const match = value.match(/<([^>]+)>/) ?? [null, value];
  const raw = (match[1] ?? "").trim().toLowerCase();
  const [local, domain] = raw.split("@");
  if (!local || !domain) return raw;
  return `${local.split("+")[0]}@${domain}`;
}

/**
 * Triage Ines : provenance exacte d'un mail reçu dans la boîte OWNER,
 * d'après l'adresse destinataire d'origine (To / Delivered-To /
 * X-Original-To). Inconnu = null, jamais deviné.
 */
export function poleFromRecipient(
  recipients: readonly (string | null | undefined)[],
): PoleMailIdentity | null {
  for (const recipient of recipients) {
    if (!recipient) continue;
    for (const part of recipient.split(",")) {
      const normalized = normalizeAddress(part);
      const found = POLE_MAIL_IDENTITIES.find((i) => i.address === normalized);
      if (found) return found;
    }
  }
  return null;
}

export interface InesMailTriage {
  pole: PoleMailIdentity | null;
  /** Boîte de réception commune. */
  inbox: string;
  /** Identité de réponse préparée pour Ines, null si provenance inconnue. */
  replyFrom: string | null;
  /** Étiquette de classement, ex. "[Pôle 4 · Apporteur d'affaires]". */
  tag: string;
}

export function triageIncomingMail(
  recipients: readonly (string | null | undefined)[],
): InesMailTriage {
  const pole = poleFromRecipient(recipients);
  return {
    pole,
    inbox: OWNER_INBOX,
    replyFrom: pole ? `${pole.displayName} <${pole.address}>` : null,
    tag: pole ? `[Pôle ${pole.pole} · ${pole.label}]` : "[Provenance à déterminer]",
  };
}

/**
 * Expéditeur utilisable pour répondre : identité du pôle si active,
 * sinon null (fail-closed, aucun faux envoi sous une adresse non
 * branchée ; Ines signale le branchement manquant à l'OWNER).
 */
export function replySenderForPole(
  pole: PoleMailId,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (!isPoleMailActive(pole, env)) return null;
  const identity = poleMailIdentity(pole);
  return `${identity.displayName} <${identity.address}>`;
}

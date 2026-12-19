import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { POLE4_UNAVAILABLE, isPole4TableMissing } from "./business";
import { getPole4CommercialEmail } from "./contact";
import { sendEmail } from "@/lib/email/service";

// Accès serveur Pôle 4. Permissions fail-closed revérifiées en base : le rôle
// de session ne suffit jamais. Le cockpit, le réseau, l'arbitrage des
// commissions et la validation des mises en relation sont strictement OWNER
// (jamais ADMIN). L'apporteur externe n'accède qu'à son profil et à ses
// propres dossiers : aucun accès aux affaires OWNER ni aux autres apporteurs.

export type Pole4Actor = { userId: string; role: string };

export async function getPole4Actor(): Promise<Pole4Actor | null> {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { id: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return null;
  return { userId: user.id, role: user.role };
}

export function pole4UnavailableResponse() {
  return NextResponse.json({ ...POLE4_UNAVAILABLE }, { status: 503, headers: { "Retry-After": "3600" } });
}

// Tables absentes (code déployé avant la migration OWNER) → 503 explicite
// fail-closed, jamais d'erreur opaque ni de repli silencieux.
export async function withPole4<T>(run: () => Promise<T>): Promise<T | NextResponse> {
  try {
    return await run();
  } catch (error) {
    if (isPole4TableMissing(error)) return pole4UnavailableResponse();
    throw error;
  }
}

export async function requireOwnerActor(): Promise<Pole4Actor | NextResponse> {
  const actor = await getPole4Actor();
  if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (actor.role !== "OWNER") {
    return NextResponse.json({ error: "Cockpit Pôle 4 réservé à l'OWNER." }, { status: 403 });
  }
  return actor;
}

export async function auditPole4(
  actor: Pole4Actor, action: string, targetType: string, targetId: string,
  details?: Record<string, unknown>,
) {
  await prisma.auditLog.create({
    data: {
      actorUserId: actor.userId, actorRole: actor.role, action, targetType, targetId,
      details: details as object | undefined,
    },
  }).catch(() => undefined);
}

// Notification OWNER sans donnée superflue : référence et domaine uniquement,
// jamais coordonnées, montants détaillés ni contenu d'échange.
export async function notifyOwnerPole4(title: string, message: string, senderRole: string) {
  await prisma.ownerNotification.create({ data: { title, message, senderRole } }).catch(() => undefined);
}

// Mail commercial Pôle 4 (si l'OWNER a configuré POLE4_COMMERCIAL_EMAIL) :
// notification sobre, référence et domaine uniquement, jamais le contenu
// de la demande ni l'identité de l'entreprise. Non bloquant.
export async function notifyCommercialPole4(reference: string, domain: string) {
  const to = getPole4CommercialEmail();
  if (!to) return;
  await sendEmail({
    to,
    subject: `Pôle 4 — nouvelle demande discrète ${reference}`,
    html: `<p>Nouvelle demande entreprise Pôle 4 (domaine ${domain}), référence <strong>${reference}</strong>.</p><p>À qualifier dans le cockpit Pôle 4. Aucun détail de la demande ne transite par email, par discrétion.</p>`,
  }).catch(() => undefined);
}

export function newOpportunityReference(): string {
  return `P4-${randomBytes(4).toString("hex").toUpperCase()}`;
}
export function newReferrerCode(): string {
  return `APPORTEUR-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export const opportunitySelect = {
  id: true, reference: true, title: true, kind: true, domain: true, sector: true,
  country: true, partnershipType: true, description: true, needOrOffer: true, keywords: true,
  origin: true, ownerKind: true, ownerUserId: true, referrerProfileId: true,
  networkCompanyId: true, contactId: true, companyNameSnapshot: true, qualification: true,
  potentialAmount: true, potentialCurrency: true, potentialBasis: true, status: true,
  outcome: true, resultNote: true, nextAction: true, nextActionAt: true,
  diagnosticSummary: true, diagnosticBasis: true, sourceType: true, sourceRef: true,
  sourceCollectedAt: true, verificationStatus: true, verifiedAt: true,
  createdAt: true, updatedAt: true, closedAt: true,
} as const;

export { POLE4_JSON_MAX_BYTES, pole4RateGuard, readPole4Json } from "./security";

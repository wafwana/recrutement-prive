import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  CONTACT_IMPORT_CAMPAIGN_PREFIX,
  CONTACT_IMPORT_MAX_LOT,
} from "@/lib/outreach/contact-import";

// Validation OWNER d'un lot importé (25 maximum) après aperçu exact.
// QUEUED -> APPROVED uniquement : cette route n'envoie rien. L'envoi reste
// un geste séparé, après preuve de l'identité d'envoi (Resend).
export async function POST(request: Request) {
  const session = getActiveSessionContext() || (await auth());
  const actorUserId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json(
      { error: "La validation d'un lot est réservée à l'OWNER." },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const value = (await request.json()) as unknown;
    body =
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const campaignKey = typeof body.campaignKey === "string" ? body.campaignKey.trim() : "";
  if (!campaignKey.startsWith(CONTACT_IMPORT_CAMPAIGN_PREFIX) || campaignKey.length > 128) {
    return NextResponse.json({ error: "Lot invalide." }, { status: 400 });
  }

  const queued = await prisma.outreachContact.findMany({
    where: { campaignKey, status: "QUEUED", optedOutAt: null, complainedAt: null },
    select: { id: true, recipientEmail: true },
    take: CONTACT_IMPORT_MAX_LOT + 1,
  });
  if (!queued.length) {
    return NextResponse.json({ error: "Aucun contact en file pour ce lot." }, { status: 409 });
  }
  if (queued.length > CONTACT_IMPORT_MAX_LOT) {
    return NextResponse.json(
      { error: `Lot supérieur au plafond de ${CONTACT_IMPORT_MAX_LOT} : validation refusée.` },
      { status: 409 },
    );
  }

  const suppressed = await prisma.outreachContact.findFirst({
    where: {
      recipientEmail: { in: queued.map((row) => row.recipientEmail) },
      OR: [{ optedOutAt: { not: null } }, { complainedAt: { not: null } }],
    },
    select: { id: true },
  });
  if (suppressed) {
    return NextResponse.json(
      { error: "Un destinataire du lot s'est opposé ou a porté plainte : lot bloqué." },
      { status: 409 },
    );
  }

  const approved = await prisma.outreachContact.updateMany({
    where: { id: { in: queued.map((row) => row.id) }, status: "QUEUED" },
    data: { status: "APPROVED" },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "OWNER",
      action: "CONTACT_LOT_APPROVED",
      targetType: "OUTREACH_CONTACT",
      targetId: campaignKey,
      details: { approved: approved.count, sent: false },
    },
  });

  return NextResponse.json(
    {
      ok: true,
      approved: approved.count,
      message: "Lot validé par l'OWNER. Aucun e-mail envoyé à ce stade.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

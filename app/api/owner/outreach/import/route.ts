import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { planContactImport } from "@/lib/outreach/contact-import";

// Import OWNER de contacts classés : mise en file QUEUED par lots de 25
// maximum et par pôle. Aucun envoi, aucun compte créé pour un prospect.
// Opposition transversale (toutes campagnes) et déjà-envoyés sont exclus.
export async function POST(request: Request) {
  const session = getActiveSessionContext() || (await auth());
  const actorUserId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json(
      { error: "L'import de contacts est réservé à l'OWNER." },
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

  const csv = typeof body.csv === "string" ? body.csv : "";
  const legalBasis = typeof body.legalBasis === "string" ? body.legalBasis.trim() : "";
  if (!csv || csv.length > 2_000_000) {
    return NextResponse.json({ error: "Fichier CSV absent ou trop volumineux." }, { status: 400 });
  }
  if (legalBasis.length < 10 || legalBasis.length > 500) {
    return NextResponse.json(
      { error: "Base légale à documenter avant import (10 à 500 caractères)." },
      { status: 400 },
    );
  }

  const campaignDate = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const plan = planContactImport(csv, campaignDate);
  if (!plan.contacts.length) {
    return NextResponse.json(
      { ok: false, queued: 0, skipped: plan.skipped.slice(0, 100), message: "Aucun contact importable." },
      { status: 422 },
    );
  }

  const emails = plan.contacts.map((contact) => contact.email);
  const existing = await prisma.outreachContact.findMany({
    where: { recipientEmail: { in: emails } },
    select: { recipientEmail: true, campaignKey: true, status: true, optedOutAt: true, complainedAt: true },
  });
  const suppressed = new Set(
    existing
      .filter((row) => row.optedOutAt || row.complainedAt)
      .map((row) => row.recipientEmail),
  );
  const alreadyQueued = new Set(
    existing.map((row) => `${row.recipientEmail}|${row.campaignKey}`),
  );
  const alreadySent = new Set(
    existing
      .filter((row) => ["SENT", "DELIVERED", "BOUNCED", "SENDING"].includes(row.status))
      .map((row) => row.recipientEmail),
  );

  let queued = 0;
  let excluded = 0;
  const lots = new Map<string, number>();
  for (const contact of plan.contacts) {
    if (
      suppressed.has(contact.email) ||
      alreadySent.has(contact.email) ||
      alreadyQueued.has(`${contact.email}|${contact.campaignKey}`)
    ) {
      excluded += 1;
      continue;
    }
    await prisma.outreachContact.create({
      data: {
        recipientType: "COMPANY",
        recipientEmail: contact.email,
        recipientName: contact.company
          ? `${contact.name || "Contact"} — ${contact.company}`
          : contact.name || null,
        source: `import-owner:${contact.destination}|${contact.role}|base-legale:${legalBasis}`,
        campaignKey: contact.campaignKey,
        subject: contact.subject,
        bodySnapshot: contact.html,
        status: "QUEUED",
      },
    });
    queued += 1;
    lots.set(contact.campaignKey, (lots.get(contact.campaignKey) || 0) + 1);
  }

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "OWNER",
      action: "CONTACT_IMPORT_QUEUED",
      targetType: "OUTREACH_CONTACT",
      targetId: `contacts-owner-${campaignDate}`,
      details: {
        queued,
        excluded,
        skipped: plan.skipped.length,
        lots: Object.fromEntries(lots),
        legalBasis,
        sent: false,
      },
    },
  });

  return NextResponse.json(
    {
      ok: true,
      queued,
      excluded,
      skipped: plan.skipped.slice(0, 100),
      lots: [...lots.entries()].map(([campaignKey, count]) => ({ campaignKey, count })),
      message:
        "Contacts mis en file par lots de 25 maximum. Aucun e-mail envoyé : aperçu puis validation OWNER lot par lot.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

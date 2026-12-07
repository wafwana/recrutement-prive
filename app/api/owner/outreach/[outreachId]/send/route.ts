import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/service";

type RouteParams = { params: Promise<{ outreachId: string }> };

function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function POST(_request: Request, { params }: RouteParams) {
  const session = getActiveSessionContext() || (await auth());
  const actorUserId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json({ error: "L’envoi de contacts depuis un matching est réservé à l’OWNER." }, { status: 403 });
  }

  const { outreachId } = await params;
  if (!outreachId || outreachId.length > 128) return NextResponse.json({ error: "Référence de contact invalide." }, { status: 400 });

  const contact = await prisma.outreachContact.findUnique({ where: { id: outreachId } });
  if (!contact) return NextResponse.json({ error: "Brouillon de contact introuvable." }, { status: 404 });
  if (contact.status !== "QUEUED" || contact.optedOutAt || contact.complainedAt || !contact.subject || !contact.bodySnapshot) {
    return NextResponse.json({ error: "Ce brouillon n’est plus envoyable. Vérifie son statut dans les contacts sécurisés." }, { status: 409 });
  }
  if (contact.recipientType !== "CANDIDATE" && contact.recipientType !== "COMPANY") {
    return NextResponse.json({ error: "Type de destinataire non pris en charge." }, { status: 400 });
  }

  const [suppression, relation] = await Promise.all([
    prisma.outreachContact.findFirst({ where: { recipientEmail: contact.recipientEmail, optedOutAt: { not: null } }, select: { id: true } }),
    prisma.candidateIntelligenceRelation.findUnique({ where: { relationKey: contact.source || "" }, select: { id: true, candidateProfileId: true, companyId: true, jobId: true, reviewStatus: true, score: true } }),
  ]);
  if (suppression) return NextResponse.json({ error: "Le destinataire a exercé son droit d’opposition depuis la préparation du brouillon." }, { status: 409 });
  if (!relation || relation.reviewStatus !== "CONFIRMED" || relation.score < 25 || !relation.jobId || !relation.companyId) {
    return NextResponse.json({ error: "Le rapprochement n’est plus confirmé ou l’offre n’est plus associée à une entreprise." }, { status: 409 });
  }

  const [candidate, job, company] = await Promise.all([
    prisma.candidateProfile.findFirst({ where: { id: relation.candidateProfileId, status: "ACTIVE", user: { role: "CANDIDAT", status: "ACTIVE" } }, select: { id: true, userId: true, user: { select: { email: true, status: true } } } }),
    prisma.job.findFirst({ where: { id: relation.jobId, status: "OPEN" }, select: { id: true, companyId: true } }),
    prisma.company.findUnique({ where: { id: relation.companyId }, select: { id: true, status: true, contactEmail: true, contactEmailSourceUrl: true, contactEmailCollectedAt: true } }),
  ]);
  if (!candidate || !job || !company || company.status !== "ACTIVE" || job.companyId !== company.id) {
    return NextResponse.json({ error: "Le candidat, l’offre ou l’entreprise a changé depuis la préparation du message." }, { status: 409 });
  }

  if (contact.recipientType === "CANDIDATE" && (contact.candidateUserId !== candidate.userId || candidate.user.email.toLowerCase() !== contact.recipientEmail.toLowerCase())) {
    return NextResponse.json({ error: "L’adresse e-mail du candidat a changé depuis la préparation du message." }, { status: 409 });
  }
  if (contact.recipientType === "COMPANY" && (!contact.companyId || contact.companyId !== company.id || (company.contactEmail || "").trim().toLowerCase() !== contact.recipientEmail.toLowerCase() || !safeHttpUrl(company.contactEmailSourceUrl) || !company.contactEmailCollectedAt)) {
    return NextResponse.json({ error: "L’adresse professionnelle de l’entreprise ou sa provenance a changé. Prépare à nouveau le message après vérification." }, { status: 409 });
  }

  const claimed = await prisma.outreachContact.updateMany({
    where: { id: contact.id, status: "QUEUED", optedOutAt: null, complainedAt: null },
    data: { status: "SENDING", updatedAt: new Date() },
  });
  if (!claimed.count) return NextResponse.json({ error: "Ce message a déjà été pris en charge ou modifié." }, { status: 409 });

  const delivery = await sendEmail({
    to: contact.recipientEmail,
    subject: contact.subject,
    html: contact.bodySnapshot,
  });

  if (!delivery.ok) {
    await prisma.outreachContact.update({
      where: { id: contact.id },
      data: { status: "FAILED", lastError: delivery.error || "Échec du fournisseur e-mail" },
    });
    await prisma.auditLog.create({
      data: { actorUserId, actorRole: "OWNER", action: "MATCH_OUTREACH_FAILED", targetType: "OUTREACH_CONTACT", targetId: contact.id, details: { audience: contact.recipientType, candidateId: candidate.id, jobId: job.id, companyId: company.id, reason: delivery.error || "EMAIL_DELIVERY_FAILED" } },
    });
    return NextResponse.json({ error: delivery.error || "Le service e-mail n’a pas confirmé l’envoi." }, { status: 502 });
  }

  const sentAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.outreachContact.update({
      where: { id: contact.id },
      data: { status: "SENT", sentAt, providerMessageId: delivery.id || null, lastError: null },
    });
    await tx.auditLog.create({
      data: { actorUserId, actorRole: "OWNER", action: "MATCH_OUTREACH_SENT", targetType: "OUTREACH_CONTACT", targetId: contact.id, details: { audience: contact.recipientType, candidateId: candidate.id, jobId: job.id, companyId: company.id, providerMessageId: delivery.id || null, simulated: delivery.simulated === true, identityShared: false } },
    });
  });

  return NextResponse.json({
    ok: true,
    status: "SENT",
    simulated: delivery.simulated === true,
    message: delivery.simulated ? "Envoi simulé hors production ; aucun e-mail réel n’a été transmis." : "E-mail transmis au fournisseur. La livraison reste à confirmer par le suivi de délivrabilité.",
  }, { headers: { "Cache-Control": "no-store" } });
}

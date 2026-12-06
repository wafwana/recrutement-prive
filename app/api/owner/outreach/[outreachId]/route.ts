import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/url";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email/service";

type RouteParams = { params: Promise<{ outreachId: string }> };
type Audience = "CANDIDATE" | "COMPANY";

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function PUT(request: Request, { params }: RouteParams) {
  const session = getActiveSessionContext() || (await auth());
  const actorUserId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json({ error: "La modification des brouillons de matching est réservée à l’OWNER." }, { status: 403 });
  }

  const { outreachId } = await params;
  if (!outreachId || outreachId.length > 128) return NextResponse.json({ error: "Référence de contact invalide." }, { status: 400 });

  let body: Record<string, unknown>;
  try {
    const value = await request.json() as unknown;
    body = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const subject = asString(body.subject);
  const bodyText = asString(body.bodyText);
  if (subject.length < 5 || subject.length > 180) return NextResponse.json({ error: "L’objet doit contenir de 5 à 180 caractères." }, { status: 400 });
  if (bodyText.length < 40 || bodyText.length > 12000) return NextResponse.json({ error: "Le message doit contenir de 40 à 12 000 caractères." }, { status: 400 });

  const contact = await prisma.outreachContact.findUnique({ where: { id: outreachId } });
  if (!contact) return NextResponse.json({ error: "Brouillon introuvable." }, { status: 404 });
  if (contact.status !== "QUEUED" || contact.optedOutAt || contact.complainedAt || (contact.recipientType !== "CANDIDATE" && contact.recipientType !== "COMPANY")) {
    return NextResponse.json({ error: "Seul un brouillon en attente, sans opposition ni plainte, peut être modifié." }, { status: 409 });
  }

  const relation = await prisma.candidateIntelligenceRelation.findUnique({
    where: { relationKey: contact.source || "" },
    select: { candidateProfileId: true, companyId: true, jobId: true, reviewStatus: true, score: true },
  });
  if (!relation || relation.reviewStatus !== "CONFIRMED" || relation.score < 25 || !relation.companyId || !relation.jobId) {
    return NextResponse.json({ error: "Le matching n’est plus confirmé ou n’a plus de score exploitable." }, { status: 409 });
  }

  const [candidate, job, company] = await Promise.all([
    prisma.candidateProfile.findFirst({
      where: { id: relation.candidateProfileId, status: "ACTIVE", user: { role: "CANDIDAT", status: "ACTIVE" } },
      select: { id: true, userId: true, user: { select: { name: true, email: true, status: true } } },
    }),
    prisma.job.findFirst({
      where: { id: relation.jobId, status: "OPEN" },
      select: { id: true, companyId: true },
    }),
    prisma.company.findUnique({
      where: { id: relation.companyId },
      select: { id: true, status: true, contactEmail: true, contactEmailSourceUrl: true, contactEmailCollectedAt: true },
    }),
  ]);

  if (!candidate || !job || !company || company.status !== "ACTIVE" || job.companyId !== company.id || company.id !== relation.companyId) {
    return NextResponse.json({ error: "Le candidat, l’offre ou l’entreprise a changé depuis la préparation du brouillon." }, { status: 409 });
  }

  let renderedFooter = "";
  let finalHtml = "";
  const safeBody = escapeHtml(bodyText).replace(/\r?\n/g, "<br/>");
  const baseUrl = getAppBaseUrl().replace(/\/$/, "");
  const safeContactEmail = escapeHtml(PUBLIC_CONTACT_EMAIL);

  if (contact.recipientType === "CANDIDATE") {
    if (
      contact.candidateUserId !== candidate.userId ||
      candidate.user.email.toLowerCase() !== contact.recipientEmail.toLowerCase()
    ) {
      return NextResponse.json({ error: "L’adresse e-mail du candidat a changé depuis la préparation du brouillon." }, { status: 409 });
    }
    const requiredNotice = "Aucune présentation nominative à l’entreprise";
    if (!bodyText.toLowerCase().includes(requiredNotice.toLowerCase())) {
      return NextResponse.json({ error: "Le message doit conserver l’information indiquant que l’identité ne sera pas présentée sans autorisation distincte." }, { status: 400 });
    }
    renderedFooter = `<p><a href="${baseUrl}/espace/candidat" style="display:inline-block;background:#0b1b2b;color:#fff;padding:12px 18px;text-decoration:none">Consulter mon espace candidat</a></p><p>Vous ne souhaitez pas être recontacté pour cette recherche ? Répondez simplement à ce message.</p><p style="font-size:12px;color:#64748b">Recrutement Privé · <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p>`;
  } else {
    if (
      contact.companyId !== company.id ||
      (company.contactEmail || "").trim().toLowerCase() !== contact.recipientEmail.toLowerCase() ||
      !safeHttpUrl(company.contactEmailSourceUrl) ||
      !company.contactEmailCollectedAt
    ) {
      return NextResponse.json({ error: "L’adresse professionnelle ou sa provenance a changé. Prépare à nouveau le message après vérification." }, { status: 409 });
    }
    const candidateName = (candidate.user.name || "").trim().toLocaleLowerCase("fr-FR");
    const lowered = bodyText.toLocaleLowerCase("fr-FR");
    const loweredSubject = subject.toLocaleLowerCase("fr-FR");
    const identityTokens = candidateName.split(/[\\s,.;:()\\-]+/).filter((token) => token.length >= 3);
    if (identityTokens.some((token) => lowered.includes(token) || loweredSubject.includes(token))) {
      return NextResponse.json({ error: "L’objet ou le message à l’entreprise contient un élément du nom du candidat. Conserve une présentation strictement anonymisée." }, { status: 400 });
    }
    if (lowered.includes(candidate.user.email.toLocaleLowerCase("fr-FR")) || loweredSubject.includes(candidate.user.email.toLocaleLowerCase("fr-FR"))) {
      return NextResponse.json({ error: "L’objet ou le message à l’entreprise contient l’adresse du candidat. Conserve une présentation anonymisée." }, { status: 400 });
    }
    const requiredNotice = "L’identité et les coordonnées du candidat restent confidentielles";
    const requiredOptOut = "vous opposer simplement et gratuitement";
    if (!lowered.includes(requiredNotice.toLocaleLowerCase("fr-FR")) || !lowered.includes(requiredOptOut.toLocaleLowerCase("fr-FR"))) {
      return NextResponse.json({ error: "Le message à l’entreprise doit conserver la confidentialité du candidat et l’information sur le droit d’opposition." }, { status: 400 });
    }
    const sourceUrl = escapeHtml(safeHttpUrl(company.contactEmailSourceUrl) || "");
    renderedFooter = `<p>Souhaitez-vous échanger sur ce rapprochement et sur les modalités d’accompagnement de Recrutement Privé ?</p><p><a href="${baseUrl}" style="display:inline-block;background:#0b1b2b;color:#fff;padding:12px 18px;text-decoration:none">Découvrir Recrutement Privé</a></p><p style="font-size:11px;color:#64748b">Adresse professionnelle utilisée dans le cadre de votre activité. Source de collecte : <a href="${sourceUrl}">${sourceUrl}</a>. Vous pouvez vous opposer simplement et gratuitement à toute nouvelle sollicitation en répondant à cet e-mail.</p><p style="font-size:12px;color:#64748b">Recrutement Privé · <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p>`;
  }

  finalHtml = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#172033;line-height:1.6"><h2 style="color:#0b1b2b">Recrutement Privé</h2><div>${safeBody}</div>${renderedFooter}</div>`;

  const updated = await prisma.outreachContact.updateMany({
    where: {
      id: contact.id,
      status: "QUEUED",
      optedOutAt: null,
      complainedAt: null,
      source: relation ? contact.source : undefined,
    },
    data: { subject, bodySnapshot: finalHtml, updatedAt: new Date(), lastError: null },
  });
  if (!updated.count) return NextResponse.json({ error: "Le brouillon a été modifié ou pris en charge entre-temps. Recharge la fiche." }, { status: 409 });

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "OWNER",
      action: "MATCH_OUTREACH_UPDATED",
      targetType: "OUTREACH_CONTACT",
      targetId: contact.id,
      details: { audience: contact.recipientType, candidateId: candidate.id, jobId: job.id, companyId: company.id, subjectUpdated: true, bodyUpdated: true, status: "QUEUED", identityShared: false },
    },
  });

  return NextResponse.json({
    ok: true,
    id: contact.id,
    subject,
    bodyText,
    status: "QUEUED",
    message: "Brouillon enregistré. Aucun e-mail n’a été envoyé.",
  }, { headers: { "Cache-Control": "no-store" } });
}

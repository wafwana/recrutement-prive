import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/url";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/email/service";

type Audience = "CANDIDATE" | "COMPANY";

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (value && typeof value === "object") return Object.values(value).filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return [];
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

export async function POST(request: Request) {
  const session = getActiveSessionContext() || (await auth());
  const actorUserId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json({ error: "La préparation des contacts depuis un matching est réservée à l’OWNER." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const value = await request.json() as unknown;
    body = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const audience = body.audience;
  const candidateId = typeof body.candidateId === "string" ? body.candidateId.trim() : "";
  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  if ((audience !== "CANDIDATE" && audience !== "COMPANY") || !candidateId || !jobId || candidateId.length > 128 || jobId.length > 128) {
    return NextResponse.json({ error: "Destinataire ou rapprochement invalide." }, { status: 400 });
  }

  const [candidate, job] = await Promise.all([
    prisma.candidateProfile.findFirst({
      where: { id: candidateId, status: "ACTIVE", user: { role: "CANDIDAT", status: "ACTIVE" } },
      select: { id: true, userId: true, headline: true, experienceYears: true, skills: true, user: { select: { id: true, name: true, email: true, role: true, status: true } } },
    }),
    prisma.job.findFirst({
      where: { id: jobId, status: "OPEN", company: { status: "ACTIVE" } },
      select: { id: true, title: true, companyId: true, location: true, requiredSkills: true, requiredExperienceYears: true, company: { select: { id: true, name: true, contactEmail: true, contactEmailSourceUrl: true, contactEmailCollectedAt: true } } },
    }),
  ]);

  if (!candidate || !job || candidate.user.role !== "CANDIDAT" || candidate.user.status !== "ACTIVE" || job.companyId !== job.company.id) {
    return NextResponse.json({ error: "Le candidat ou l’offre n’est plus disponible pour ce rapprochement." }, { status: 404 });
  }

  const relationKey = `${candidate.id}:PLATFORM_JOB:${job.id}`;
  const relation = await prisma.candidateIntelligenceRelation.findUnique({
    where: { relationKey },
    select: { id: true, candidateProfileId: true, companyId: true, jobId: true, reviewStatus: true, score: true, evidence: true },
  });
  if (!relation || relation.reviewStatus !== "CONFIRMED" || relation.score < 25 || relation.candidateProfileId !== candidate.id || relation.companyId !== job.companyId || relation.jobId !== job.id) {
    return NextResponse.json({ error: "Le rapprochement doit être enregistré puis confirmé par l’OWNER avant toute prise de contact." }, { status: 409 });
  }

  const email = audience === "CANDIDATE"
    ? candidate.user.email.trim().toLowerCase()
    : (job.company.contactEmail || "").trim().toLowerCase();
  if (!email || !validEmail(email)) {
    return NextResponse.json({ error: audience === "CANDIDATE" ? "Aucune adresse e-mail valide n’est associée au compte candidat." : "Aucune adresse e-mail professionnelle vérifiée n’est disponible pour cette entreprise." }, { status: 409 });
  }
  const companySourceUrl = safeHttpUrl(job.company.contactEmailSourceUrl);
  if (audience === "COMPANY" && (!companySourceUrl || !job.company.contactEmailCollectedAt)) {
    return NextResponse.json({ error: "La provenance HTTP(S) et la date de collecte de l’adresse entreprise doivent être renseignées avant toute sollicitation." }, { status: 409 });
  }

  const suppression = await prisma.outreachContact.findFirst({
    where: { recipientEmail: email, optedOutAt: { not: null } },
    select: { id: true },
  });
  if (suppression) return NextResponse.json({ error: "Ce destinataire a déjà exercé son droit d’opposition. Aucun message ne peut être préparé." }, { status: 409 });

  const campaignKey = `candidate-match-${audience.toLowerCase()}-${candidate.id}-${job.id}`;
  const existing = await prisma.outreachContact.findUnique({
    where: { recipientEmail_campaignKey: { recipientEmail: email, campaignKey } },
  });
  if (existing?.optedOutAt || ["SENT", "DELIVERED", "BOUNCED", "COMPLAINED", "SENDING"].includes(existing?.status || "")) {
    return NextResponse.json({ error: "Un contact existe déjà pour ce rapprochement. Son statut existant est conservé.", status: existing?.status ?? null }, { status: 409 });
  }

  const evidence = relation.evidence && typeof relation.evidence === "object" && !Array.isArray(relation.evidence)
    ? relation.evidence as Record<string, unknown>
    : {};
  const matchedSkills = asStringList(evidence.matchedSkills).slice(0, 8);
  const score = relation.score;
  const name = candidate.user.name || "Bonjour";
  const safeName = escapeHtml(name);
  const safeJobTitle = escapeHtml(job.title);
  const safeContactEmail = escapeHtml(PUBLIC_CONTACT_EMAIL);
  const appUrl = getAppBaseUrl().replace(/\/$/, "");
  const alias = `Profil #${candidate.id.slice(-6).toUpperCase()}`;

  let subject: string;
  let previewText: string;
  let html: string;

  if (audience === "CANDIDATE") {
    subject = `Une opportunité pourrait correspondre à votre parcours — Recrutement Privé`;
    previewText = [
      `Bonjour ${name},`,
      `Votre parcours présente plusieurs points de correspondance avec une recherche suivie par Recrutement Privé : ${job.title}.`,
      `Le rapprochement est indicatif et ne constitue ni une promesse d’entretien ni une promesse d’embauche.`,
      "Vous pouvez consulter votre espace, vérifier vos informations et nous indiquer si cette opportunité vous intéresse. Aucune présentation nominative à l’entreprise ne sera faite sans votre autorisation distincte.",
      "Vous ne souhaitez pas être recontacté pour cette recherche ? Répondez simplement à ce message.",
    ].join("\n\n");
    html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#172033;line-height:1.6"><h2 style="color:#0b1b2b">Recrutement Privé</h2><p>Bonjour ${safeName},</p><p>Votre parcours présente plusieurs points de correspondance avec une recherche de recrutement suivie par Recrutement Privé : <strong>${safeJobTitle}</strong>.</p><p>Ce rapprochement est indicatif. Il ne constitue ni une promesse d’entretien ni une promesse d’embauche.</p><p>Vous pouvez consulter votre espace, vérifier les informations de votre profil et nous indiquer si cette opportunité vous intéresse.</p><p><strong>Aucune présentation nominative à l’entreprise ne sera réalisée sans votre autorisation distincte.</strong></p><p><a href="${appUrl}/espace/candidat" style="display:inline-block;background:#0b1b2b;color:#fff;padding:12px 18px;text-decoration:none">Consulter mon espace candidat</a></p><p>Vous ne souhaitez pas être recontacté pour cette recherche ? Répondez simplement à ce message.</p><p style="font-size:12px;color:#64748b">Recrutement Privé · <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p></div>`;
  } else {
    subject = `Un profil anonymisé pourrait correspondre à votre recherche — Recrutement Privé`;
    previewText = [
      `Bonjour,`,
      `Dans le cadre de votre recherche « ${job.title} », Recrutement Privé a identifié un profil anonymisé présentant une adéquation indicative de ${score}/100.`,
      `Profil : ${alias}; fonction : ${candidate.headline || "à préciser"}; expérience : ${candidate.experienceYears ?? "non renseignée"} an(s).`,
      matchedSkills.length ? `Compétences correspondantes : ${matchedSkills.join(", ")}.` : "Les compétences doivent être confirmées lors de la qualification.",
      "L’identité et les coordonnées du candidat restent confidentielles. Une présentation nominative ne pourra intervenir qu’après autorisation distincte du candidat.",
      `Source de l’adresse professionnelle : ${job.company.contactEmailSourceUrl}`,
      "Vous pouvez vous opposer simplement et gratuitement à toute nouvelle sollicitation en répondant à ce message.",
    ].join("\n\n");
    const safeHeadline = escapeHtml(candidate.headline || "Fonction à préciser");
    const safeSkills = escapeHtml(matchedSkills.length ? matchedSkills.join(", ") : "À confirmer lors de la qualification");
    const safeSourceUrl = escapeHtml(companySourceUrl || "");
    html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#172033;line-height:1.6"><h2 style="color:#0b1b2b">Recrutement Privé</h2><p>Bonjour,</p><p>Dans le cadre de votre recherche <strong>${safeJobTitle}</strong>, nous avons identifié un profil anonymisé présentant une adéquation indicative de <strong>${score}/100</strong>.</p><div style="background:#f8fafc;padding:16px;border-left:3px solid #c7a15a"><p><strong>Référence :</strong> ${escapeHtml(alias)}</p><p><strong>Fonction :</strong> ${safeHeadline}</p><p><strong>Expérience :</strong> ${candidate.experienceYears ?? "Non renseignée"} an(s)</p><p><strong>Compétences correspondantes :</strong> ${safeSkills}</p></div><p>L’identité et les coordonnées du candidat restent confidentielles. Une présentation nominative ne pourra intervenir qu’après autorisation distincte du candidat.</p><p>Souhaitez-vous échanger sur ce rapprochement et sur les modalités d’accompagnement de Recrutement Privé ?</p><p><a href="${appUrl}" style="display:inline-block;background:#0b1b2b;color:#fff;padding:12px 18px;text-decoration:none">Découvrir Recrutement Privé</a></p><p style="font-size:11px;color:#64748b">Adresse professionnelle utilisée dans le cadre de votre activité. Source de collecte : <a href="${safeSourceUrl}">${safeSourceUrl}</a>. Vous pouvez vous opposer simplement et gratuitement à toute nouvelle sollicitation en répondant à cet e-mail.</p><p style="font-size:12px;color:#64748b">Recrutement Privé · <a href="mailto:${safeContactEmail}">${safeContactEmail}</a></p></div>`;
  }

  const record = existing
    ? await prisma.outreachContact.update({
        where: { id: existing.id },
        data: { recipientType: audience, recipientName: audience === "CANDIDATE" ? name : null, companyId: audience === "COMPANY" ? job.companyId : null, candidateUserId: audience === "CANDIDATE" ? candidate.userId : null, source: relationKey, subject, bodySnapshot: html, status: "QUEUED", lastError: null },
      })
    : await prisma.outreachContact.create({
        data: { recipientType: audience, recipientEmail: email, recipientName: audience === "CANDIDATE" ? name : null, companyId: audience === "COMPANY" ? job.companyId : null, candidateUserId: audience === "CANDIDATE" ? candidate.userId : null, source: relationKey, campaignKey, subject, bodySnapshot: html, status: "QUEUED" },
      });

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "OWNER",
      action: "MATCH_OUTREACH_PREPARED",
      targetType: "OUTREACH_CONTACT",
      targetId: record.id,
      details: { audience, candidateId: candidate.id, jobId: job.id, companyId: job.companyId, relationKey, status: "QUEUED", identityShared: false },
    },
  });

  return NextResponse.json({
    ok: true,
    id: record.id,
    status: record.status,
    audience,
    subject,
    recipientEmail: record.recipientEmail,
    previewText,
    bodyText: previewText,
    message: "Brouillon enregistré dans les contacts sortants. Aucun e-mail n’a été envoyé.",
  }, { headers: { "Cache-Control": "no-store" } });
}

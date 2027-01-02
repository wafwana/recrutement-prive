import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/service";
import { apercuEnvoiAnonymise, deciderStatutEnvoi, statutEnvoiFr } from "@/lib/owner/envoi-anonymise";
import { createOwnerAlert } from "@/lib/owner/alertes-ines";

type RouteParams = { params: Promise<{ id: string }> };
function asRecord(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; }
function esc(s: string) { return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); }

// Étape 4 du parcours novice : envoyer ce candidat anonymisé.
// Aperçu validé par l'OWNER avant cet appel. Jamais de faux envoi :
// sans contact officiel, en pause mail ou sans consentement, la proposition
// est enregistrée « prête » avec le geste exact restant.
export async function POST(request: Request, { params }: RouteParams) {
  const session = getActiveSessionContext() || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : null;
  if (!userId || session?.user?.role !== "OWNER") {
    return NextResponse.json({ error: "Seul l'OWNER peut envoyer une proposition anonymisée." }, { status: 403 });
  }
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const candidateId = typeof body.candidateId === "string" ? body.candidateId : "";
  if (!candidateId) return NextResponse.json({ error: "Choisissez d'abord un candidat dans la liste." }, { status: 422 });
  const { id } = await params;
  const offer = await prisma.externalJobOpportunity.findUnique({ where: { id } });
  if (!offer) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 });
  const raw = asRecord(offer.rawData);
  const integration = asRecord(raw.integration);
  const jobId = typeof integration.jobId === "string" ? integration.jobId : null;
  const companyId = typeof integration.companyId === "string" ? integration.companyId : null;
  if (!jobId || !companyId) {
    return NextResponse.json({ error: "Étape 1 d'abord : acceptez l'offre pour créer le dossier, puis revenez envoyer le candidat." }, { status: 409 });
  }
  const preparees = Array.isArray(raw.propositionsPreparees) ? raw.propositionsPreparees as Record<string, unknown>[] : [];
  const topMatches = Array.isArray(asRecord(raw.matching).topMatches) ? asRecord(raw.matching).topMatches as Record<string, unknown>[] : [];
  const prep = preparees.find((p) => p.candidateId === candidateId) || topMatches.find((m) => m.candidateId === candidateId);
  if (!prep) return NextResponse.json({ error: "Ce candidat n'est pas dans les propositions préparées de ce dossier. Relancez la recherche de candidats." }, { status: 422 });
  const candidateType = typeof prep.candidateType === "string" ? prep.candidateType : "PLATFORM_CANDIDATE";
  const alias = typeof prep.alias === "string" ? prep.alias : "Candidat anonymisé";
  const score = typeof prep.score === "number" ? prep.score : 0;
  const matchedSkills = Array.isArray(prep.matchedSkills) ? prep.matchedSkills.filter((s): s is string => typeof s === "string") : [];
  const missingSkills = Array.isArray(prep.missingSkills) ? prep.missingSkills.filter((s): s is string => typeof s === "string") : [];

  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { contactEmail: true, name: true } });
  const destinataire = company?.contactEmail?.trim() || null;
  const decision = deciderStatutEnvoi({ destinataire, candidateType });
  const apercu = apercuEnvoiAnonymise({ offerTitle: offer.title, companyName: offer.companyName, alias, score, matchedSkills, missingSkills, destinataire });

  // Anti-doublon : déjà envoyé = on ne renvoie jamais.
  let presentationId: string | null = null;
  if (candidateType !== "SOURCED_CANDIDATE") {
    const profile = await prisma.candidateProfile.findUnique({ where: { id: candidateId }, select: { id: true, userId: true, status: true } });
    if (!profile) return NextResponse.json({ error: "Fiche candidat introuvable. Relancez la recherche de candidats." }, { status: 422 });
    const application = await prisma.application.upsert({
      where: { candidateId_jobId: { candidateId: profile.id, jobId } },
      update: { status: "SHORTLISTED" },
      create: { candidateId: profile.id, userId: profile.userId, jobId, status: "SHORTLISTED", notes: "Proposition anonymisée préparée par Ines, validée par l'OWNER." },
      select: { id: true },
    });
    const existing = await prisma.missionPresentation.findUnique({
      where: { applicationId_companyId: { applicationId: application.id, companyId } },
      select: { id: true, securityDetails: true },
    });
    if (existing && asRecord(existing.securityDetails).status === "MAIL_ENVOYE_ATTENTE_REPONSE") {
      return NextResponse.json({ ok: true, dejaEnvoye: true, statut: "MAIL_ENVOYE_ATTENTE_REPONSE", message: "✅ Déjà envoyé : en attente de réponse, ne pas renvoyer. Suivez la réponse dans le dossier." });
    }
    const presentation = await prisma.missionPresentation.upsert({
      where: { applicationId_companyId: { applicationId: application.id, companyId } },
      update: { state: "CANDIDAT_ANONYME", candidateAlias: alias, securityDetails: { status: decision.statut, identityProtected: true, directCoordinatesBlocked: true, presentedByOwner: true, objet: apercu.objet, destinataire } },
      create: { missionId: jobId, applicationId: application.id, candidateId: profile.id, companyId, state: "CANDIDAT_ANONYME", anonymousMessagingEnabled: true, candidateAlias: alias, candidateUserId: profile.userId, securityDetails: { status: decision.statut, identityProtected: true, directCoordinatesBlocked: true, presentedByOwner: true, objet: apercu.objet, destinataire } },
      select: { id: true },
    });
    presentationId = presentation.id;
  }

  let statut: string = decision.statut;
  let message: string;
  if (decision.peutEnvoyerMail && destinataire) {
    const sent = await sendEmail({ to: destinataire, subject: apercu.objet, html: `<div style="font-family:Arial,sans-serif;line-height:1.6">${esc(apercu.corps).replaceAll("\n", "<br>")}</div>` });
    if (sent.ok && !sent.simulated) {
      statut = "MAIL_ENVOYE_ATTENTE_REPONSE";
      message = `✅ Envoyé à ${destinataire}. En attente de réponse : suivez-la dans le dossier, section Suivi des réponses.`;
    } else {
      statut = "ECHEC_ENVOI_A_REESSAYER";
      message = "⚠️ Le mail n'est pas parti (service mail non configuré ou refusé). La proposition anonymisée est enregistrée et prête : réessayez avec le même bouton.";
    }
    if (presentationId) {
      await prisma.missionPresentation.update({ where: { id: presentationId }, data: { securityDetails: { status: statut, identityProtected: true, directCoordinatesBlocked: true, presentedByOwner: true, objet: apercu.objet, destinataire, mailEnvoyeLe: statut === "MAIL_ENVOYE_ATTENTE_REPONSE" ? new Date().toISOString() : null } } }).catch(() => undefined);
    }
  } else {
    message = `✅ Proposition anonymisée enregistrée : ${statutEnvoiFr(statut)}. ${decision.geste}`;
  }

  const envois = Array.isArray(raw.envoisAnonymises) ? raw.envoisAnonymises as Record<string, unknown>[] : [];
  const entry = { candidateId, candidateType, alias, score, statut, destinataire, objet: apercu.objet, presentationId, enregistreLe: new Date().toISOString(), prochaineAction: decision.geste };
  await prisma.externalJobOpportunity.update({
    where: { id },
    data: { rawData: { ...raw, envoisAnonymises: [...envois.filter((e) => e.candidateId !== candidateId), entry], dossierSuivi: { ...asRecord(raw.dossierSuivi), statut, prochaineAction: decision.geste } } as never },
  }).catch(() => undefined);
  await prisma.auditLog.create({ data: { actorUserId: userId, actorRole: "OWNER", action: "OWNER_PROPOSITION_ANONYMISEE_ENVOYEE", targetType: "EXTERNAL_JOB_OPPORTUNITY", targetId: id, details: { candidateId, candidateType, statut, presentationId } as never } }).catch(() => undefined);
  await createOwnerAlert("PROPOSITION", `Proposition anonymisée : ${offer.title}`, message, id).catch(() => undefined);
  return NextResponse.json({ ok: true, statut, message, apercu });
}

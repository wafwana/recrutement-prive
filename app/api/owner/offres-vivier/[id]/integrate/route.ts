import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { normalizeTaxonomyPair } from "@/lib/taxonomy/normalize-pair";
import { runDossierRematching } from "@/lib/owner/dossier-rematching";

type RouteParams = { params: Promise<{ id: string }> };

// Décision OWNER 26-27/12 : la qualification ne bloque jamais l'acceptation.
// Une offre détectée/à qualifier se qualifie dans le dossier créé.
const ACCEPTABLE_OFFER_STATUSES = ["DETECTED", "A_QUALIFIER", "QUALIFYING", "QUALIFIED", "MATCHING"];

// Candidature OWNER déjà envoyée hors plateforme (mail anonymisé confirmé
// Outlook le 26/12/2026 à 08h57, réf. e112647) : on l'enregistre dans le
// dossier, on ne renvoie jamais le mail.
const ACTION_OWNER_CANDIDATURE = {
  reference: "e112647",
  recipient: "info@action.fr",
  sentAt: "2026-12-26T08:57:00+01:00",
  candidateAlias: "Candidat RH sénior — Nord-Est (anonymisé)",
  status: "MAIL_ENVOYE_ATTENTE_REPONSE",
  doNotResend: true,
} as const;

function isActionRrhOffer(offer: { companyName: string | null; title: string; description: string | null; city: string | null }) {
  const company = (offer.companyName || "").trim().toLowerCase();
  const haystack = `${offer.title} ${offer.description || ""} ${offer.city || ""}`.toLowerCase();
  return company === "action" && (haystack.includes("responsable ressources humaines") || haystack.includes("responsable rh") || haystack.includes("rrh")) && haystack.includes("lille");
}

async function ensureOwnerActionCandidature(userId: string, offerId: string, jobId: string, companyId: string) {
  return prisma.$transaction(async (tx) => {
    const offer = await tx.externalJobOpportunity.findUnique({ where: { id: offerId } });
    if (!offer) throw new Error("OFFER_NOT_FOUND");
    const profile = await tx.candidateProfile.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        headline: "Responsable Ressources Humaines sénior — management multisites, recrutement, formation",
        bio: "Manager senior, plus de 30 ans d'expérience en gestion d'établissements, événementiel et recrutement. Diplômé en Ressources Humaines (2021), fondateur d'une agence de recrutement / chasse de tête, certifié pilotage de projet IA (2026). Anglais en montée en compétence avec plan 3/6/12 mois, annoncé en toute honnêteté dans la candidature anonymisée.",
        location: "Lille, Hauts-de-France",
        country: "France",
        skills: ["management", "recrutement", "formation", "relations sociales", "gestion de crise", "multisites", "leadership", "IA et automatisation"],
        experienceYears: 30,
        status: "SUSPENDED",
      },
      select: { id: true },
    });
    const application = await tx.application.upsert({
      where: { candidateId_jobId: { candidateId: profile.id, jobId } },
      update: { status: "REVIEWING", notes: `Candidature anonymisée envoyée le 26/12/2026 à 08h57 à ${ACTION_OWNER_CANDIDATURE.recipient} (réf. ${ACTION_OWNER_CANDIDATURE.reference}), confirmation Outlook. En attente de réponse/transfert DRH. Ne pas renvoyer.` },
      create: { candidateId: profile.id, userId, jobId, status: "REVIEWING", notes: `Candidature anonymisée envoyée le 26/12/2026 à 08h57 à ${ACTION_OWNER_CANDIDATURE.recipient} (réf. ${ACTION_OWNER_CANDIDATURE.reference}), confirmation Outlook. En attente de réponse/transfert DRH. Ne pas renvoyer.` },
      select: { id: true },
    });
    const presentation = await tx.missionPresentation.upsert({
      where: { applicationId_companyId: { applicationId: application.id, companyId } },
      update: { state: "CANDIDAT_ANONYME", candidateAlias: ACTION_OWNER_CANDIDATURE.candidateAlias, securityDetails: { ...ACTION_OWNER_CANDIDATURE } },
      create: {
        missionId: jobId,
        applicationId: application.id,
        candidateId: profile.id,
        companyId,
        state: "CANDIDAT_ANONYME",
        candidateAlias: ACTION_OWNER_CANDIDATURE.candidateAlias,
        candidateUserId: userId,
        presentedAt: new Date(ACTION_OWNER_CANDIDATURE.sentAt),
        securityDetails: { ...ACTION_OWNER_CANDIDATURE },
      },
      select: { id: true },
    });
    const raw = asRecord(offer.rawData);
    await tx.externalJobOpportunity.update({
      where: { id: offerId },
      data: {
        categoryCode: "RH",
        subCategoryCode: "HRBP",
        salary: offer.salary || "46 480 € à 66 400 € brut annuel",
        experienceYears: offer.experienceYears ?? 5,
        language: offer.language || "Français",
        rawData: {
          ...raw,
          qualification: { inPlatformScope: true, categoryCode: "RH", subCategoryCode: "HRBP", qualifiedBy: "OWNER", reference: ACTION_OWNER_CANDIDATURE.reference },
          propositionOwner: { ...ACTION_OWNER_CANDIDATURE, presentationId: presentation.id, applicationId: application.id },
          dossierSuivi: { statut: ACTION_OWNER_CANDIDATURE.status, reference: ACTION_OWNER_CANDIDATURE.reference, destinataire: ACTION_OWNER_CANDIDATURE.recipient, mailEnvoyeLe: ACTION_OWNER_CANDIDATURE.sentAt, prochaineAction: "Attendre la réponse / le transfert DRH Action. Ne pas renvoyer le mail." },
        },
      },
    });
    const notifTitle = "Action e112647 — candidature anonymisée en attente de réponse";
    const existingNotif = await tx.ownerNotification.findFirst({ where: { title: notifTitle }, select: { id: true } });
    if (!existingNotif) {
      await tx.ownerNotification.create({ data: { title: notifTitle, message: "Dossier suivi Action RRH Sénior Lille : proposition candidat anonymisée enregistrée, mail déjà envoyé le 26/12/2026 à 08h57 à info@action.fr, en attente de réponse. Aucun renvoi.", senderName: "Ines", senderRole: "OWNER" } });
    }
    await tx.auditLog.create({ data: { actorUserId: userId, actorRole: "OWNER", action: "OWNER_CANDIDATURE_ACTION_E112647_ENREGISTREE", targetType: "JOB", targetId: jobId, details: { externalOfferId: offerId, presentationId: presentation.id, reference: ACTION_OWNER_CANDIDATURE.reference, recipient: ACTION_OWNER_CANDIDATURE.recipient, sentAt: ACTION_OWNER_CANDIDATURE.sentAt, doNotResend: true } } });
    return { presentationId: presentation.id, applicationId: application.id };
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function POST(request: Request, { params }: RouteParams) {
  const active = getActiveSessionContext();
  const session = active || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : null;
  const role = typeof session?.user?.role === "string" ? session.user.role : null;
  if (!userId || role !== "OWNER") {
    return NextResponse.json({ error: "Seul l’OWNER peut intégrer une offre externe au vivier interne." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const ownerCandidatureAction = body.ownerCandidature === "ACTION_E112647";
  const { id } = await params;
  const offer = await prisma.externalJobOpportunity.findUnique({ where: { id } });
  if (!offer) return NextResponse.json({ error: "Offre externe introuvable." }, { status: 404 });

  const rawData = asRecord(offer.rawData);
  const integration = asRecord(rawData.integration);
  const previousJobId = typeof integration.jobId === "string" ? integration.jobId : null;
  if (previousJobId) {
    const existingJob = await prisma.job.findUnique({ where: { id: previousJobId }, select: { id: true, status: true, title: true } });
    if (existingJob) {
      if (ownerCandidatureAction) {
        if (!isActionRrhOffer(offer)) return NextResponse.json({ error: "Cette candidature OWNER concerne uniquement l’offre Action RRH Sénior Lille (réf. e112647)." }, { status: 422 });
        const jobFull = await prisma.job.findUnique({ where: { id: existingJob.id }, select: { companyId: true } });
        const candidature = await ensureOwnerActionCandidature(userId, id, existingJob.id, jobFull!.companyId);
        return NextResponse.json({ ok: true, alreadyIntegrated: true, job: existingJob, candidature, message: "Candidature anonymisée enregistrée dans le dossier suivi. Mail déjà envoyé le 26/12/2026, en attente de réponse, aucun renvoi." });
      }
      const rematching = await runDossierRematching(id, userId).catch(() => null);
      return NextResponse.json({ ok: true, alreadyIntegrated: true, job: existingJob, rematching });
    }
    return NextResponse.json({ error: "Une référence d’intégration existe, mais l’offre interne est introuvable. Vérification Owner requise." }, { status: 409 });
  }

  if (!ACCEPTABLE_OFFER_STATUSES.includes(offer.status)) {
    return NextResponse.json({ error: "Cette offre ne peut plus être acceptée dans son état actuel." }, { status: 409 });
  }
  if (ownerCandidatureAction && !isActionRrhOffer(offer)) {
    return NextResponse.json({ error: "Cette candidature OWNER concerne uniquement l’offre Action RRH Sénior Lille (réf. e112647)." }, { status: 422 });
  }
  // Décision OWNER = autorité : qualification/catégorie absentes ou non
  // confirmées ne bloquent jamais l'acceptation. Le dossier naît avec
  // « métier à préciser », visible et complétable ensuite.
  const qualification = asRecord(rawData.qualification);
  const qualificationConfirmed = ownerCandidatureAction || (qualification.inPlatformScope === true && Boolean(offer.categoryCode));
  const companyName = offer.companyName?.trim();
  if (!companyName) return NextResponse.json({ error: "Le nom de l’entreprise source est absent. Complète et vérifie la provenance avant intégration." }, { status: 422 });

  // Réparation des paires déjà stockées incohérentes (ex. OPERATIONS +
  // SUPPLY_CHAIN) : la sous-catégorie précise détermine sa catégorie parente.
  // L'acceptation OWNER ne doit jamais être bloquée par ce mapping.
  const taxonomyRows = await prisma.jobCategory.findMany({
    where: { isActive: true },
    select: { id: true, code: true, parentId: true },
  });
  const pair = ownerCandidatureAction ? normalizeTaxonomyPair(taxonomyRows, "RH", "HRBP") : normalizeTaxonomyPair(taxonomyRows, offer.categoryCode, offer.subCategoryCode);
  const metierAPreciser = !pair.categoryCode || !qualificationConfirmed;

  const staleLockBefore = new Date(Date.now() - 5 * 60 * 1000);
  const lock = await prisma.externalJobOpportunity.updateMany({
    where: {
      id,
      updatedAt: offer.updatedAt,
      OR: [
        { status: { in: ACCEPTABLE_OFFER_STATUSES } },
        { status: "INTEGRATING", updatedAt: { lt: staleLockBefore } },
      ],
    },
    data: { status: "INTEGRATING" },
  });
  if (lock.count !== 1) return NextResponse.json({ error: "Cette offre est déjà en cours d’intégration. Réessaie après vérification." }, { status: 409 });
  const lockedOffer = await prisma.externalJobOpportunity.findUnique({ where: { id }, select: { updatedAt: true } });
  if (!lockedOffer) return NextResponse.json({ error: "Offre introuvable après verrouillage." }, { status: 404 });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.externalJobOpportunity.findUnique({ where: { id } });
      if (!current || current.status !== "INTEGRATING") throw new Error("INTEGRATION_LOCK_LOST");
      const currentRaw = asRecord(current.rawData);
      const currentIntegration = asRecord(currentRaw.integration);
      if (typeof currentIntegration.jobId === "string") throw new Error("ALREADY_INTEGRATED");

      const existingCompany = await tx.company.findFirst({
        where: { name: companyName, country: offer.country || null, sourceType: "EXTERNAL_OFFER", status: "SUSPENDED" },
        select: { id: true },
      });
      const company = existingCompany || await tx.company.create({
        data: {
          name: companyName,
          country: offer.country || null,
          sourceType: "EXTERNAL_OFFER",
          sourceUrl: offer.sourceUrl?.startsWith("https://") ? offer.sourceUrl : null,
          sourceCollectedAt: offer.sourceCollectedAt || offer.createdAt,
          status: "SUSPENDED",
          description: "Entreprise issue d’une offre externe. Fiche interne en attente de vérification Owner ; aucune exposition publique ni prise de contact automatique.",
        },
        select: { id: true },
      });
      const skills = Array.isArray(offer.skills) ? offer.skills.filter((value): value is string => typeof value === "string") : [];
      const job = await tx.job.create({
        data: {
          companyId: company.id,
          title: offer.title,
          location: [offer.city, offer.country].filter(Boolean).join(", ") || null,
          description: offer.description,
          requiredSkills: skills,
          requiredExperienceYears: offer.experienceYears,
          status: "DRAFT",
          jobCategoryId: pair.categoryId,
          subCategoryId: pair.subCategoryId,
          translations: offer.translations ?? undefined,
        },
        select: { id: true, title: true, status: true },
      });
      const integratedAt = new Date().toISOString();
      await tx.externalJobOpportunity.update({
        where: { id },
        data: {
          status: "INTEGRATED_DRAFT",
          ...(ownerCandidatureAction ? { salary: offer.salary || "46 480 € à 66 400 € brut annuel", experienceYears: offer.experienceYears ?? 5, language: offer.language || "Français" } : {}),
          categoryCode: pair.categoryCode,
          subCategoryCode: pair.subCategoryCode,
          rawData: {
            ...currentRaw,
            integration: {
              sourceOfferId: id,
              companyId: company.id,
              jobId: job.id,
              integratedAt,
              integratedByUserId: userId,
              companyVerificationStatus: "PENDING_OWNER_REVIEW",
              jobPublicationStatus: "DRAFT",
              humanValidationRequired: true,
              metierAPreciser,
            },
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          actorRole: "OWNER",
          action: "EXTERNAL_OFFER_INTEGRATED_AS_DRAFT",
          targetType: "JOB",
          targetId: job.id,
          details: { externalOfferId: id, companyId: company.id, source: offer.source, status: "DRAFT", companyStatus: "SUSPENDED", publicExposure: false, categoryCode: pair.categoryCode, subCategoryCode: pair.subCategoryCode, taxonomyCorrected: pair.corrected, metierAPreciser },
        },
      });
      return { job, companyId: company.id, integratedAt };
    });
    const candidature = ownerCandidatureAction ? await ensureOwnerActionCandidature(userId, id, result.job.id, result.companyId) : undefined;
    // Acceptation = processus lancé : rematching + propositions préparées.
    const rematching = await runDossierRematching(id, userId).catch(() => null);
    return NextResponse.json({ ok: true, alreadyIntegrated: false, ...result, candidature, metierAPreciser, rematching, message: metierAPreciser ? "Dossier créé : métier à préciser, à compléter dans le dossier. L’entreprise reste suspendue et l’offre n’est pas publiée." : "Brouillon interne créé. L’entreprise reste suspendue et l’offre n’est pas publiée." });
  } catch (error) {
    await prisma.externalJobOpportunity.updateMany({
      where: { id, status: "INTEGRATING", updatedAt: lockedOffer.updatedAt },
      data: { status: offer.status },
    }).catch(() => null);
    if (error instanceof Error && error.message === "ALREADY_INTEGRATED") {
      const refreshed = await prisma.externalJobOpportunity.findUnique({ where: { id } });
      const linkedId = asRecord(asRecord(refreshed?.rawData).integration).jobId;
      if (typeof linkedId === "string") {
        const existingJob = await prisma.job.findUnique({ where: { id: linkedId }, select: { id: true, title: true, status: true } });
        if (existingJob) {
      if (ownerCandidatureAction) {
        if (!isActionRrhOffer(offer)) return NextResponse.json({ error: "Cette candidature OWNER concerne uniquement l’offre Action RRH Sénior Lille (réf. e112647)." }, { status: 422 });
        const jobFull = await prisma.job.findUnique({ where: { id: existingJob.id }, select: { companyId: true } });
        const candidature = await ensureOwnerActionCandidature(userId, id, existingJob.id, jobFull!.companyId);
        return NextResponse.json({ ok: true, alreadyIntegrated: true, job: existingJob, candidature, message: "Candidature anonymisée enregistrée dans le dossier suivi. Mail déjà envoyé le 26/12/2026, en attente de réponse, aucun renvoi." });
      }
      const rematching = await runDossierRematching(id, userId).catch(() => null);
      return NextResponse.json({ ok: true, alreadyIntegrated: true, job: existingJob, rematching });
    }
      }
    }
    console.error("[external-offer-integration] Failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "L’intégration a échoué. Aucun brouillon n’a été confirmé ; l’offre peut être réexaminée." }, { status: 500 });
  }
}
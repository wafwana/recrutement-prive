import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/security/rate-limit";
import { isInesAvailableForRole } from "@/lib/ai/ines-owner";
import { createOwnerAlert } from "@/lib/owner/alertes-ines";
import {
  INDEED_OFFERS,
  INDEED_SOURCE,
  indeedOfferStillValid,
  indeedRawData,
} from "@/lib/owner/indeed-dossiers";

// Import des dossiers Indeed triés transmis par l'OWNER : offres mises à
// traiter sur la banderole Alertes Ines / Trouvailles à valider, statut
// QUALIFIED (décidable). Dédupliqué par source + externalId, idempotent,
// une offre déjà décidée (acceptée/refusée) n'est jamais rouverte.
// Aucun contact automatique, pause mail jusqu'au 04/01/2027 respectée :
// l'acceptation OWNER lance le processus existant, l'envoi reste séparé.
async function requireOwner() {
  const session = getActiveSessionContext() || (await auth());
  const actorId = typeof session?.user?.id === "string" ? session.user.id : "";
  if (!actorId || !isInesAvailableForRole(session?.user?.role)) return null;
  const user = await prisma.user.findUnique({ where: { id: actorId }, select: { role: true } });
  if (!user || !isInesAvailableForRole(user.role)) return null;
  return actorId;
}

export async function POST() {
  const actorId = await requireOwner();
  if (!actorId) {
    return NextResponse.json({ error: "Ines est réservée au compte OWNER." }, { status: 403 });
  }
  const limit = rateLimit(`ines-indeed-import:${actorId}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Limite temporaire atteinte." }, { status: 429 });
  }

  const now = new Date();
  let created = 0;
  let alreadyPresent = 0;
  let alreadyDecided = 0;
  let expired = 0;

  for (const offer of INDEED_OFFERS) {
    if (!indeedOfferStillValid(offer, now)) {
      expired += 1;
      continue;
    }
    const existing = await prisma.externalJobOpportunity.findUnique({
      where: { source_externalId: { source: INDEED_SOURCE, externalId: offer.externalId } },
      select: { id: true, status: true },
    });
    if (existing) {
      if (existing.status === "QUALIFIED" || existing.status === "MATCHING") alreadyPresent += 1;
      else alreadyDecided += 1;
      continue;
    }
    // Anti-doublon transversal : même intitulé + entreprise déjà au vivier
    // depuis une autre source = pas de seconde fiche à décider.
    const duplicate = await prisma.externalJobOpportunity.findFirst({
      where: {
        title: offer.title,
        companyName: offer.companyName,
        status: { in: ["QUALIFIED", "MATCHING", "INTEGRATED_DRAFT"] },
      },
      select: { id: true },
    });
    if (duplicate) {
      alreadyPresent += 1;
      continue;
    }
    await prisma.externalJobOpportunity.create({
      data: {
        externalId: offer.externalId,
        source: INDEED_SOURCE,
        sourceUrl: offer.sourceUrl,
        sourceType: "INDEED_OWNER_PDF",
        sourceCollectedAt: now,
        title: offer.title,
        companyName: offer.companyName,
        country: offer.country,
        city: offer.city,
        categoryCode: offer.categoryCode,
        subCategoryCode: offer.subCategoryCode,
        skills: offer.skills,
        language: "fr",
        publishedAt: new Date(`${offer.publishedAt}T00:00:00.000Z`),
        closingAt: null,
        description: offer.description,
        rawData: indeedRawData(offer),
        status: "QUALIFIED",
      },
    });
    created += 1;
  }

  await prisma.auditLog.create({
    data: {
      actorUserId: actorId,
      actorRole: "OWNER",
      action: "INES_INDEED_IMPORT",
      targetType: "EXTERNAL_JOB_OPPORTUNITY",
      targetId: null,
      details: {
        assistant: "Ines",
        source: INDEED_SOURCE,
        total: INDEED_OFFERS.length,
        created,
        alreadyPresent,
        alreadyDecided,
        expired,
        automaticContact: false,
        mailPauseUntil: "2027-01-04",
      },
    },
  }).catch(() => undefined);

  if (created > 0) {
    await createOwnerAlert(
      "TROUVAILLE",
      `${created} offre(s) Indeed à traiter`,
      "Offres Indeed triées mises sur la banderole : acceptez ou refusez dans « Ines · Trouvailles à valider », l'acceptation lance directement le processus. Aucun envoi avant le 04/01/2027 et votre validation.",
    ).catch(() => undefined);
  }

  return NextResponse.json(
    {
      ok: true,
      created,
      alreadyPresent,
      alreadyDecided,
      expired,
      total: INDEED_OFFERS.length,
      message:
        created > 0
          ? `${created} offre(s) Indeed mise(s) à traiter ci-dessous : cliquez « Accepter — créer le dossier », Ines lance directement le processus.`
          : "Offres Indeed déjà présentes ou déjà décidées : aucun doublon créé, elles sont dans la liste ci-dessous ou dans les dossiers en cours.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

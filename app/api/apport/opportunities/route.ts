import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseOpportunityInput } from "@/lib/apport-affaires/business";
import {
  auditPole4, getPole4Actor, newOpportunityReference, notifyOwnerPole4,
  opportunitySelect, withPole4,
  pole4RateGuard, readPole4Json,
} from "@/lib/apport-affaires/server";

// Espace apporteur cloisonné : chaque apporteur ne voit et ne déclare que ses
// propres dossiers (ownerUserId = son compte, ownerKind = EXTERNE). Aucun
// accès aux affaires personnelles OWNER ni aux dossiers des autres apporteurs,
// aucun contact du réseau, aucune coordonnée exposée.

async function ownValidatedProfile(userId: string) {
  const profile = await prisma.referrerProfile.findUnique({ where: { userId } });
  return profile && profile.status === "VALIDE" ? profile : null;
}

export async function GET() {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Utilisez le cockpit OWNER Pôle 4." }, { status: 403 });
    }
    const profile = await prisma.referrerProfile.findUnique({ where: { userId: actor.userId } });
    if (!profile) return NextResponse.json({ available: true, profile: null, opportunities: [], commissions: [], payments: [] });
    const [opportunities, commissions, payments] = await Promise.all([
      prisma.businessOpportunity.findMany({
        where: { ownerUserId: actor.userId, ownerKind: "EXTERNE" },
        orderBy: { createdAt: "desc" }, take: 100, select: {
          ...opportunitySelect,
          exchanges: {
            where: { visibility: "PARTAGE_APPORTEUR" },
            orderBy: { createdAt: "desc" }, take: 20,
            select: { id: true, kind: true, title: true, body: true, status: true, dueAt: true, createdAt: true },
          },
        },
      }),
      prisma.businessCommission.findMany({
        where: { referrerProfileId: profile.id },
        orderBy: { createdAt: "desc" }, take: 100,
        select: {
          id: true, opportunityId: true, type: true, amount: true, ratePercent: true,
          baseAmount: true, baseDescription: true, trigger: true, currency: true,
          status: true, dueAt: true, createdAt: true,
        },
      }),
      prisma.businessPayment.findMany({
        where: { opportunity: { ownerUserId: actor.userId, ownerKind: "EXTERNE" }, direction: "REVERSEMENT" },
        orderBy: { createdAt: "desc" }, take: 100,
        select: { id: true, opportunityId: true, amount: true, currency: true, status: true, dueAt: true, paidAt: true },
      }),
    ]);
    await auditPole4(actor, "POLE4_REFERRER_DASHBOARD_READ", "ReferrerProfile", profile.id, {});
    return NextResponse.json({
      available: true,
      profile: { id: profile.id, displayCode: profile.displayCode, status: profile.status },
      opportunities, commissions, payments,
    });
  });
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN ne déclarent pas via l'espace apporteur." }, { status: 403 });
    }
    const profile = await ownValidatedProfile(actor.userId);
    if (!profile) {
      return NextResponse.json(
        { error: "Profil apporteur non validé : la déclaration s'ouvre après validation par le cabinet." },
        { status: 403 },
      );
    }
    const input = parseOpportunityInput(await readPole4Json(request));
    if (!input) return NextResponse.json({ error: "Déclaration incomplète ou invalide." }, { status: 400 });
    const opportunity = await prisma.businessOpportunity.create({
      data: {
        reference: newOpportunityReference(),
        title: input.title, kind: input.kind, domain: input.domain, sector: input.sector,
        country: input.country, partnershipType: input.partnershipType,
        description: input.description, needOrOffer: input.needOrOffer, keywords: input.keywords,
        origin: "APPORTEUR_EXTERNE", ownerKind: "EXTERNE", ownerUserId: actor.userId,
        referrerProfileId: profile.id, companyNameSnapshot: input.companyNameSnapshot,
        qualification: "A_QUALIFIER", potentialAmount: input.potentialAmount,
        potentialCurrency: input.potentialCurrency, potentialBasis: input.potentialBasis,
        status: "DECLARATION", outcome: "EN_COURS", nextAction: input.nextAction,
        nextActionAt: input.nextActionAt, sourceType: "APPORTEUR", sourceRef: input.sourceRef,
        sourceCollectedAt: new Date(), verificationStatus: "DECLARE",
        createdByUserId: actor.userId,
      },
      select: opportunitySelect,
    });
    await auditPole4(actor, "POLE4_OPPORTUNITY_DECLARED", "BusinessOpportunity", opportunity.id,
      { reference: opportunity.reference, domain: opportunity.domain, kind: opportunity.kind });
    await notifyOwnerPole4(
      "Pôle 4 — nouvelle déclaration d'apporteur",
      `Dossier ${opportunity.reference} (domaine ${opportunity.domain}) à qualifier dans le cockpit Pôle 4.`,
      actor.role,
    );
    return NextResponse.json({ available: true, opportunity }, { status: 201 });
  });
}

// L'apporteur peut compléter son dossier et y ajouter un échange partagé ;
// les transitions de cycle, la qualification et l'arbitrage restent OWNER.
export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await getPole4Actor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const profile = await ownValidatedProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Profil apporteur non validé." }, { status: 403 });
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const id = typeof body?.id === "string" ? body.id : "";
    const opportunity = await prisma.businessOpportunity.findFirst({
      where: { id, ownerUserId: actor.userId, ownerKind: "EXTERNE" },
    });
    if (!opportunity) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    if (["CONCLUE", "PERDUE", "ABANDONNEE"].includes(opportunity.outcome)) {
      return NextResponse.json({ error: "Dossier clos : plus de modification possible." }, { status: 409 });
    }
    if (body?.action === "exchange") {
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
      if (!title) return NextResponse.json({ error: "Titre d'échange requis." }, { status: 400 });
      const exchange = await prisma.businessExchange.create({
        data: {
          opportunityId: opportunity.id, kind: "ECHANGE", title,
          body: typeof body.body === "string" ? body.body.trim().slice(0, 3000) || null : null,
          status: "FAIT", visibility: "PARTAGE_APPORTEUR", actorUserId: actor.userId,
        },
      });
      await auditPole4(actor, "POLE4_EXCHANGE_ADDED", "BusinessOpportunity", opportunity.id, { exchangeId: exchange.id });
      return NextResponse.json({ available: true, exchange }, { status: 201 });
    }
    const input = parseOpportunityInput(body);
    if (!input) return NextResponse.json({ error: "Dossier incomplet ou invalide." }, { status: 400 });
    const updated = await prisma.businessOpportunity.update({
      where: { id: opportunity.id },
      data: {
        title: input.title, sector: input.sector, country: input.country,
        partnershipType: input.partnershipType, description: input.description,
        needOrOffer: input.needOrOffer, keywords: input.keywords,
        companyNameSnapshot: input.companyNameSnapshot, potentialAmount: input.potentialAmount,
        potentialCurrency: input.potentialCurrency, potentialBasis: input.potentialBasis,
        nextAction: input.nextAction, nextActionAt: input.nextActionAt,
      },
      select: opportunitySelect,
    });
    await auditPole4(actor, "POLE4_OPPORTUNITY_UPDATED_BY_REFERRER", "BusinessOpportunity", updated.id, {});
    return NextResponse.json({ available: true, opportunity: updated });
  });
}

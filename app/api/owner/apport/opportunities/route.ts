import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  canChangeOutcome, canTransition, computeBusinessIndicators, parseOpportunityInput,
  
} from "@/lib/apport-affaires/business";
import {
  auditPole4, newOpportunityReference, opportunitySelect, requireOwnerActor, withPole4,
  pole4RateGuard, readPole4Json,
} from "@/lib/apport-affaires/server";
import { apportContent, notifyUserAsync } from "@/lib/notifications/service";
import { rankBusinessMatchesTaxonomy } from "@/lib/apport-affaires/passerelles";

// Cockpit OWNER Pôle 4 : données personnelles et externes distinguées,
// indicateurs séparés, actions du jour. Strictement OWNER (jamais ADMIN).

export async function GET() {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const [opportunities, companies, contacts, commissions, contracts, invoices, payments, referrers, matches, exchanges] =
      await Promise.all([
        prisma.businessOpportunity.findMany({
          orderBy: [{ nextActionAt: "asc" }, { createdAt: "desc" }], take: 300, select: opportunitySelect,
        }),
        prisma.businessNetworkCompany.findMany({
          orderBy: { createdAt: "desc" }, take: 300,
          include: { _count: { select: { contacts: true, opportunities: true } } },
        }),
        prisma.businessContact.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
        prisma.businessCommission.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
        prisma.businessContract.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.businessInvoice.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.businessPayment.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.referrerProfile.findMany({
          orderBy: { createdAt: "desc" }, take: 200,
          select: {
            id: true, displayCode: true, status: true, activity: true, presentation: true,
            sectors: true, zones: true, validatedAt: true, createdAt: true,
            _count: { select: { opportunities: true, commissions: true } },
          },
        }),
        prisma.businessMatch.findMany({ orderBy: { score: "desc" }, take: 100 }),
        prisma.businessExchange.findMany({
          where: { status: "A_FAIRE" }, orderBy: { dueAt: "asc" }, take: 100,
        }),
      ]);
    const indicators = computeBusinessIndicators({ opportunities, commissions, contracts, invoices, payments });
    const suggestedMatches = rankBusinessMatchesTaxonomy(opportunities).map((pair) => ({
      sourceId: pair.source.id, sourceReference: pair.source.reference, sourceTitle: pair.source.title,
      targetId: pair.target.id, targetReference: pair.target.reference, targetTitle: pair.target.title,
      score: pair.score, reasons: pair.reasons, gaps: pair.gaps,
      alreadyDecided: matches.some((m) =>
        (m.sourceOpportunityId === pair.source.id && m.targetOpportunityId === pair.target.id)),
    }));
    await auditPole4(actor, "POLE4_COCKPIT_READ", "BusinessOpportunity", "cockpit", {
      opportunities: opportunities.length,
    });
    return NextResponse.json({
      available: true, opportunities, companies, contacts, commissions, contracts,
      invoices, payments, referrers, matches, exchanges, indicators, suggestedMatches,
    });
  });
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const input = parseOpportunityInput(body);
    if (!input) return NextResponse.json({ error: "Opportunité incomplète ou invalide." }, { status: 400 });
    const networkCompanyId = typeof body?.networkCompanyId === "string" && body.networkCompanyId ? body.networkCompanyId : null;
    const contactId = typeof body?.contactId === "string" && body.contactId ? body.contactId : null;
    if (networkCompanyId) {
      const company = await prisma.businessNetworkCompany.findUnique({ where: { id: networkCompanyId } });
      if (!company) return NextResponse.json({ error: "Entreprise du réseau introuvable." }, { status: 404 });
    }
    if (contactId) {
      const contact = await prisma.businessContact.findUnique({ where: { id: contactId } });
      if (!contact || (networkCompanyId && contact.networkCompanyId !== networkCompanyId)) {
        return NextResponse.json({ error: "Contact introuvable pour cette entreprise." }, { status: 404 });
      }
    }
    const opportunity = await prisma.businessOpportunity.create({
      data: {
        reference: newOpportunityReference(),
        title: input.title, kind: input.kind, domain: input.domain, sector: input.sector,
        country: input.country, partnershipType: input.partnershipType,
        description: input.description, needOrOffer: input.needOrOffer, keywords: input.keywords,
        origin: "OWNER_PERSONNEL", ownerKind: "OWNER", ownerUserId: actor.userId,
        networkCompanyId, contactId, companyNameSnapshot: input.companyNameSnapshot,
        qualification: "A_QUALIFIER", potentialAmount: input.potentialAmount,
        potentialCurrency: input.potentialCurrency, potentialBasis: input.potentialBasis,
        status: "RECHERCHE", outcome: "EN_COURS", nextAction: input.nextAction,
        nextActionAt: input.nextActionAt, sourceType: input.sourceType, sourceRef: input.sourceRef,
        sourceCollectedAt: new Date(), verificationStatus: "DECLARE",
        createdByUserId: actor.userId,
      },
      select: opportunitySelect,
    });
    await auditPole4(actor, "POLE4_OPPORTUNITY_CREATED_OWNER", "BusinessOpportunity", opportunity.id,
      { reference: opportunity.reference, domain: opportunity.domain, kind: opportunity.kind });
    return NextResponse.json({ available: true, opportunity }, { status: 201 });
  });
}

// Transitions de cycle fermées, résultat, qualification, diagnostic, échanges
// et relances : chaque action est journalisée.
export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const id = typeof body?.id === "string" ? body.id : "";
    const opportunity = await prisma.businessOpportunity.findUnique({ where: { id } });
    if (!opportunity) return NextResponse.json({ error: "Opportunité introuvable." }, { status: 404 });
    const action = body?.action;

    if (action === "transition") {
      const to = typeof body?.to === "string" ? body.to : "";
      if (!canTransition(opportunity.status, to)) {
        return NextResponse.json(
          { error: `Transition interdite : ${opportunity.status} → ${to || "?"}. Le cycle avance étape par étape.` },
          { status: 409 },
        );
      }
      const updated = await prisma.businessOpportunity.update({
        where: { id }, data: { status: to, closedAt: to === "CLOTURE" ? new Date() : opportunity.closedAt },
        select: opportunitySelect,
      });
      await auditPole4(actor, "POLE4_OPPORTUNITY_TRANSITION", "BusinessOpportunity", id,
        { from: opportunity.status, to });
      if (opportunity.ownerKind === "EXTERNE") {
        notifyUserAsync(opportunity.ownerUserId, "apport",
          apportContent("votre dossier avance", opportunity.reference),
          { dedupeKey: `pole4:opp:${id}:${to}` });
      }
      return NextResponse.json({ available: true, opportunity: updated });
    }

    if (action === "outcome") {
      const to = typeof body?.to === "string" ? body.to : "";
      if (!canChangeOutcome(opportunity.outcome, to)) {
        return NextResponse.json({ error: `Résultat non modifiable : ${opportunity.outcome} → ${to || "?"}.` }, { status: 409 });
      }
      const resultNote = typeof body?.resultNote === "string" ? body.resultNote.trim().slice(0, 2000) || null : null;
      const terminal = ["CONCLUE", "PERDUE", "ABANDONNEE"].includes(to);
      const updated = await prisma.businessOpportunity.update({
        where: { id },
        data: { outcome: to, resultNote, closedAt: terminal ? new Date() : opportunity.closedAt },
        select: opportunitySelect,
      });
      await auditPole4(actor, "POLE4_OPPORTUNITY_OUTCOME", "BusinessOpportunity", id,
        { from: opportunity.outcome, to });
      if (opportunity.ownerKind === "EXTERNE") {
        notifyUserAsync(opportunity.ownerUserId, "apport",
          apportContent(`résultat du dossier : ${to.toLowerCase()}`, opportunity.reference),
          { dedupeKey: `pole4:opp-outcome:${id}:${to}` });
      }
      return NextResponse.json({ available: true, opportunity: updated });
    }

    if (action === "qualify") {
      const qualification = typeof body?.qualification === "string" ? body.qualification : "";
      if (!["A_QUALIFIER", "EN_QUALIFICATION", "QUALIFIE", "NON_QUALIFIE"].includes(qualification)) {
        return NextResponse.json({ error: "Qualification invalide." }, { status: 400 });
      }
      const verificationStatus = typeof body?.verificationStatus === "string" ? body.verificationStatus : opportunity.verificationStatus;
      if (!["NON_VERIFIE", "DECLARE", "VERIFIE"].includes(verificationStatus)) {
        return NextResponse.json({ error: "Niveau de vérification invalide." }, { status: 400 });
      }
      const diagnosticSummary = typeof body?.diagnosticSummary === "string"
        ? body.diagnosticSummary.trim().slice(0, 5000) || null : opportunity.diagnosticSummary;
      const diagnosticBasis = typeof body?.diagnosticBasis === "string" ? body.diagnosticBasis : opportunity.diagnosticBasis;
      if (diagnosticBasis && !["CONSTATE", "DECLARE", "ESTIME", "OBJECTIF"].includes(diagnosticBasis)) {
        return NextResponse.json({ error: "Base du diagnostic invalide (constaté, déclaré, estimé ou objectif)." }, { status: 400 });
      }
      const updated = await prisma.businessOpportunity.update({
        where: { id },
        data: {
          qualification, verificationStatus,
          verifiedAt: verificationStatus === "VERIFIE" ? new Date() : opportunity.verifiedAt,
          diagnosticSummary, diagnosticBasis,
        },
        select: opportunitySelect,
      });
      await auditPole4(actor, "POLE4_OPPORTUNITY_QUALIFIED", "BusinessOpportunity", id,
        { qualification, verificationStatus });
      return NextResponse.json({ available: true, opportunity: updated });
    }

    if (action === "exchange") {
      const kind = typeof body?.kind === "string" ? body.kind : "ECHANGE";
      if (!["ECHANGE", "TACHE", "RELANCE", "RDV", "APPEL", "EMAIL_AUTORISE", "NOTE"].includes(kind)) {
        return NextResponse.json({ error: "Type d'échange invalide." }, { status: 400 });
      }
      const title = typeof body?.title === "string" ? body.title.trim().slice(0, 300) : "";
      if (!title) return NextResponse.json({ error: "Titre requis." }, { status: 400 });
      const dueAt = typeof body?.dueAt === "string" && body.dueAt ? new Date(body.dueAt) : null;
      if (dueAt && Number.isNaN(dueAt.getTime())) return NextResponse.json({ error: "Échéance invalide." }, { status: 400 });
      const exchange = await prisma.businessExchange.create({
        data: {
          opportunityId: id, kind, title,
          body: typeof body?.body === "string" ? body.body.trim().slice(0, 5000) || null : null,
          status: kind === "TACHE" || kind === "RELANCE" ? "A_FAIRE" : "FAIT",
          dueAt,
          visibility: body?.visibility === "PARTAGE_APPORTEUR" && opportunity.ownerKind === "EXTERNE"
            ? "PARTAGE_APPORTEUR" : "OWNER_ONLY",
          actorUserId: actor.userId,
        },
      });
      if (dueAt) {
        await prisma.businessOpportunity.update({
          where: { id }, data: { nextAction: title, nextActionAt: dueAt },
        });
      }
      await auditPole4(actor, "POLE4_EXCHANGE_ADDED", "BusinessOpportunity", id, { exchangeId: exchange.id, kind });
      return NextResponse.json({ available: true, exchange }, { status: 201 });
    }

    if (action === "exchange-done") {
      const exchangeId = typeof body?.exchangeId === "string" ? body.exchangeId : "";
      const exchange = await prisma.businessExchange.findFirst({ where: { id: exchangeId, opportunityId: id } });
      if (!exchange) return NextResponse.json({ error: "Tâche introuvable." }, { status: 404 });
      const updated = await prisma.businessExchange.update({
        where: { id: exchangeId }, data: { status: "FAIT", doneAt: new Date() },
      });
      await auditPole4(actor, "POLE4_EXCHANGE_DONE", "BusinessOpportunity", id, { exchangeId });
      return NextResponse.json({ available: true, exchange: updated });
    }

    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  });
}

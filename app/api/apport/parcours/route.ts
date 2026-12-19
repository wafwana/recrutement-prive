import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseQualifiedRequest, proposalView } from "@/lib/apport-affaires/parcours";
import {
  auditPole4, getPole4Actor, newOpportunityReference, notifyCommercialPole4, notifyOwnerPole4,
  opportunitySelect, withPole4,
  pole4RateGuard, readPole4Json,
} from "@/lib/apport-affaires/server";

// Parcours acteurs Pôle 4 (entreprise, fournisseur, investisseur, partenaire) :
// demande qualifiée des 7 domaines, suivi de ses seuls dossiers, propositions
// uniquement après validation OWNER, réponse tracée. Aucune coordonnée de la
// contrepartie, aucun contact direct, OWNER/ADMIN exclus (cockpit dédié).

async function requireActor() {
  const actor = await getPole4Actor();
  if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (actor.role === "OWNER" || actor.role === "ADMIN") {
    return NextResponse.json({ error: "Utilisez le cockpit OWNER Pôle 4." }, { status: 403 });
  }
  return actor;
}

export async function GET() {
  return withPole4(async () => {
    const actor = await requireActor();
    if (actor instanceof NextResponse) return actor;
    const opportunities = await prisma.businessOpportunity.findMany({
      where: { ownerUserId: actor.userId, ownerKind: "EXTERNE", origin: "ENTREPRISE" },
      orderBy: { createdAt: "desc" }, take: 100,
      select: {
        ...opportunitySelect,
        exchanges: {
          where: { visibility: "PARTAGE_APPORTEUR" }, orderBy: { createdAt: "desc" }, take: 20,
          select: { id: true, kind: true, title: true, body: true, status: true, createdAt: true },
        },
        contracts: { select: { id: true, title: true, status: true, currency: true }, orderBy: { createdAt: "desc" } },
        invoices: { select: { id: true, reference: true, kind: true, amountHt: true, currency: true, status: true, dueAt: true }, orderBy: { createdAt: "desc" } },
      },
    });
    const ids = opportunities.map((o) => o.id);
    const matches = ids.length ? await prisma.businessMatch.findMany({
      where: {
        status: "VALIDE_OWNER",
        OR: [{ sourceOpportunityId: { in: ids } }, { targetOpportunityId: { in: ids } }],
      },
      orderBy: { score: "desc" }, take: 50,
      include: {
        sourceOpportunity: { select: { id: true, reference: true, domain: true, sector: true, country: true, partnershipType: true } },
        targetOpportunity: { select: { id: true, reference: true, domain: true, sector: true, country: true, partnershipType: true } },
      },
    }) : [];
    const proposals = matches.flatMap((m) => {
      const mine = ids.includes(m.sourceOpportunityId) ? m.sourceOpportunityId : m.targetOpportunityId;
      const view = proposalView(m, mine);
      return view ? [view] : [];
    });
    return NextResponse.json({ available: true, opportunities, proposals });
  });
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const input = parseQualifiedRequest(await readPole4Json(request));
    if (!input) return NextResponse.json({ error: "Demande qualifiée incomplète ou invalide." }, { status: 400 });
    const opportunity = await prisma.businessOpportunity.create({
      data: {
        reference: newOpportunityReference(), title: input.title, kind: input.kind,
        domain: input.domain, sector: input.sector, country: input.country,
        partnershipType: input.partnershipType, description: input.description,
        needOrOffer: input.needOrOffer, keywords: input.keywords,
        origin: "ENTREPRISE", ownerKind: "EXTERNE", ownerUserId: actor.userId,
        companyNameSnapshot: input.companyNameSnapshot, qualification: "A_QUALIFIER",
        potentialAmount: input.potentialAmount, potentialCurrency: input.potentialCurrency,
        potentialBasis: input.potentialBasis, status: "DECLARATION", outcome: "EN_COURS",
        nextAction: "Qualification par le cabinet", sourceType: "DECLARATION",
        sourceCollectedAt: new Date(), verificationStatus: "DECLARE",
        createdByUserId: actor.userId,
      },
      select: opportunitySelect,
    });
    await auditPole4(actor, "POLE4_QUALIFIED_REQUEST_CREATED", "BusinessOpportunity", opportunity.id,
      { reference: opportunity.reference, domain: opportunity.domain, actorKind: input.actorKind });
    await notifyOwnerPole4("Pôle 4 — nouvelle demande qualifiée",
      `Dossier ${opportunity.reference} (domaine ${opportunity.domain}, ${input.actorKind.toLowerCase()}) à qualifier dans le cockpit Pôle 4.`,
      actor.role);
    await notifyCommercialPole4(opportunity.reference, opportunity.domain);
    return NextResponse.json({ available: true, opportunity }, { status: 201 });
  });
}

// Réponse à une proposition validée OWNER : acceptation/refus tracés en
// échange partagé + notification OWNER, sans révéler la contrepartie.
export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await requireActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const matchId = typeof body?.matchId === "string" ? body.matchId : "";
    const decision = body?.decision === "ACCEPTE" || body?.decision === "REFUSE" ? body.decision : null;
    if (!matchId || !decision) return NextResponse.json({ error: "Proposition et décision requises." }, { status: 400 });
    const match = await prisma.businessMatch.findUnique({
      where: { id: matchId },
      include: {
        sourceOpportunity: { select: { id: true, reference: true, ownerUserId: true } },
        targetOpportunity: { select: { id: true, reference: true, ownerUserId: true } },
      },
    });
    const mine = match && match.status === "VALIDE_OWNER"
      ? [match.sourceOpportunity, match.targetOpportunity].find((o) => o.ownerUserId === actor.userId)
      : null;
    if (!match || !mine) return NextResponse.json({ error: "Proposition introuvable ou non validée." }, { status: 404 });
    const exchange = await prisma.businessExchange.create({
      data: {
        opportunityId: mine.id, kind: "ECHANGE",
        title: decision === "ACCEPTE" ? "Proposition acceptée par l'acteur" : "Proposition refusée par l'acteur",
        body: typeof body?.note === "string" ? body.note.trim().slice(0, 2000) || null : null,
        status: "FAIT", visibility: "PARTAGE_APPORTEUR", actorUserId: actor.userId,
      },
    });
    await auditPole4(actor, "POLE4_PROPOSAL_ANSWERED", "BusinessMatch", match.id, { decision, reference: mine.reference });
    await notifyOwnerPole4("Pôle 4 — réponse à une proposition",
      `Dossier ${mine.reference} : proposition ${decision === "ACCEPTE" ? "acceptée" : "refusée"}, mise en relation à piloter dans le cockpit.`,
      actor.role);
    return NextResponse.json({ available: true, exchange });
  });
}

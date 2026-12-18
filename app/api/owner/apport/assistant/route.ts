import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { commercialAssistantAnswer } from "@/lib/apport-affaires/crm";
import { aggregateBusinessByCountry } from "@/lib/apport-affaires/ecosystem";
import { requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";
import { rankBusinessMatchesTaxonomy } from "@/lib/apport-affaires/passerelles";

// Assistant commercial local OWNER : réponses déterministes sur compteurs
// réels, aucun fournisseur IA, message ni journalisé ni conservé.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "assistant"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
    if (!message) return NextResponse.json({ error: "Message requis." }, { status: 400 });
    const now = new Date();
    const [opportunities, companies, overdue, commissionsToValidate] = await Promise.all([
      prisma.businessOpportunity.findMany({ take: 300, select: { id: true, title: true, kind: true, domain: true, sector: true, country: true, partnershipType: true, keywords: true, status: true, outcome: true, reference: true } }),
      prisma.businessNetworkCompany.findMany({ take: 300, select: { country: true, kind: true } }),
      prisma.businessExchange.count({ where: { status: "A_FAIRE", dueAt: { lt: now } } }),
      prisma.businessCommission.count({ where: { status: "A_VALIDER" } }),
    ]);
    const answer = commercialAssistantAnswer(message, {
      opportunities: opportunities.length,
      overdue,
      negotiations: opportunities.filter((o) => o.status === "NEGOCIATION").length,
      commissionsToValidate,
      matches: rankBusinessMatchesTaxonomy(opportunities as never).length,
      countries: aggregateBusinessByCountry(opportunities, companies).zones.length,
    }, "OWNER");
    return NextResponse.json({ available: true, ...answer });
  });
}

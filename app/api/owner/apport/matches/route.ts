import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scoreBusinessMatchTaxonomy } from "@/lib/apport-affaires/passerelles";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";

// Matching commercial : proposition déterministe expliquée, validation humaine
// OWNER obligatoire avant tout contact ou mise en relation. Aucun outreach
// automatique, aucune coordonnée transmise par ce module.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const sourceId = typeof body?.sourceId === "string" ? body.sourceId : "";
    const targetId = typeof body?.targetId === "string" ? body.targetId : "";
    const decision = body?.decision;
    if (decision !== "VALIDE_OWNER" && decision !== "REFUSE_OWNER") {
      return NextResponse.json({ error: "Décision OWNER requise (valider ou refuser)." }, { status: 400 });
    }
    const [source, target] = await Promise.all([
      prisma.businessOpportunity.findUnique({ where: { id: sourceId } }),
      prisma.businessOpportunity.findUnique({ where: { id: targetId } }),
    ]);
    if (!source || !target) return NextResponse.json({ error: "Opportunité introuvable." }, { status: 404 });
    const scored = scoreBusinessMatchTaxonomy(source, target);
    if (!scored.eligible && decision === "VALIDE_OWNER") {
      return NextResponse.json(
        { error: "Rapprochement non éligible au seuil de matching : qualifiez d'abord les dossiers.", gaps: scored.gaps },
        { status: 409 },
      );
    }
    const match = await prisma.businessMatch.upsert({
      where: { sourceOpportunityId_targetOpportunityId: { sourceOpportunityId: sourceId, targetOpportunityId: targetId } },
      create: {
        sourceOpportunityId: sourceId, targetOpportunityId: targetId,
        score: scored.score, reasons: scored.reasons, gaps: scored.gaps,
        status: decision, validatedByUserId: actor.userId, validatedAt: new Date(),
        decisionNote: typeof body?.decisionNote === "string" ? body.decisionNote.trim().slice(0, 2000) || null : null,
      },
      update: {
        score: scored.score, reasons: scored.reasons, gaps: scored.gaps,
        status: decision, validatedByUserId: actor.userId, validatedAt: new Date(),
        decisionNote: typeof body?.decisionNote === "string" ? body.decisionNote.trim().slice(0, 2000) || null : null,
      },
    });
    await auditPole4(actor, decision === "VALIDE_OWNER" ? "POLE4_MATCH_VALIDATED" : "POLE4_MATCH_REFUSED",
      "BusinessMatch", match.id, { sourceId, targetId, score: scored.score });
    return NextResponse.json({ available: true, match });
  });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { parseTrainingEvaluationInput } from "@/lib/formation/foundations";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";

// Évaluation entreprise d'une mission de sa seule entreprise.
export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role !== "ENTREPRISE") return NextResponse.json({ error: "Accès entreprise requis." }, { status: 403 });
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const missionId = typeof body?.missionId === "string" ? body.missionId : "";
    const sessionId = typeof body?.sessionId === "string" && body.sessionId ? body.sessionId : null;
    const input = parseTrainingEvaluationInput(body);
    if (!missionId || !input) return NextResponse.json({ error: "Évaluation invalide." }, { status: 400 });
    let access;
    try { access = await requireCompanyAccess(typeof body?.companyId === "string" ? body.companyId : undefined); }
    catch { return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 }); }

    const mission = await prisma.trainingMission.findFirst({
      where: { id: missionId, companyId: access.companyId }, select: { id: true },
    });
    if (!mission) return NextResponse.json({ error: "Mission introuvable pour cette entreprise." }, { status: 404 });
    if (sessionId) {
      const session = await prisma.trainingSession.findFirst({
        where: { id: sessionId, missionId }, select: { id: true },
      });
      if (!session) return NextResponse.json({ error: "Session introuvable pour cette mission." }, { status: 404 });
    }
    const evaluation = await prisma.trainingEvaluation.create({
      data: {
        missionId, sessionId, authorKind: "ENTREPRISE", authorUserId: actor.userId,
        rating: input.rating ?? null, comment: input.comment ?? null,
      },
    });
    await auditFoundation(actor, "POLE3_TRAINING_EVALUATION_CREATED", "TrainingEvaluation", evaluation.id, { missionId });
    return NextResponse.json({ available: true, evaluation }, { status: 201 });
  });
}

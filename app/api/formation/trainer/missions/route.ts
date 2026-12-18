import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseTrainingEvaluationInput } from "@/lib/formation/foundations";
import { auditFoundation, getFoundationsActor, getOwnTrainerProfile, withFoundations } from "@/lib/formation/foundations-server";

// Missions assignées au profil formateur connecté. Salariés présentés par
// nom d'affichage uniquement (jamais e-mail), entreprise par nom commercial.
export async function GET() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Aucun profil formateur pour ce compte." }, { status: 404 });
    const missions = await prisma.trainingMission.findMany({
      where: { trainerProfileId: profile.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, family: true, format: true, modality: true, level: true, headcount: true,
        objectives: true, status: true, createdAt: true,
        company: { select: { name: true } },
        sessions: { orderBy: { startsAt: "asc" } },
        learners: { select: { id: true, displayName: true }, orderBy: { createdAt: "asc" } },
      },
    });
    return NextResponse.json({ available: true, missions });
  });
}

// Évaluation formateur d'une session de sa mission assignée uniquement.
export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile || profile.verificationStatus !== "VERIFIE") {
      return NextResponse.json({ error: "Profil formateur vérifié requis." }, { status: 403 });
    }
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const missionId = typeof body?.missionId === "string" ? body.missionId : "";
    const sessionId = typeof body?.sessionId === "string" && body.sessionId ? body.sessionId : null;
    const input = parseTrainingEvaluationInput(body);
    if (!missionId || !input) return NextResponse.json({ error: "Évaluation invalide." }, { status: 400 });
    const mission = await prisma.trainingMission.findFirst({
      where: { id: missionId, trainerProfileId: profile.id }, select: { id: true },
    });
    if (!mission) return NextResponse.json({ error: "Mission introuvable pour ce formateur." }, { status: 404 });
    if (sessionId) {
      const session = await prisma.trainingSession.findFirst({
        where: { id: sessionId, missionId }, select: { id: true },
      });
      if (!session) return NextResponse.json({ error: "Session introuvable pour cette mission." }, { status: 404 });
    }
    const evaluation = await prisma.trainingEvaluation.create({
      data: {
        missionId, sessionId, authorKind: "FORMATEUR", authorUserId: actor.userId,
        rating: input.rating ?? null, comment: input.comment ?? null,
      },
    });
    await auditFoundation(actor, "POLE3_TRAINING_EVALUATION_CREATED", "TrainingEvaluation", evaluation.id, { missionId });
    return NextResponse.json({ available: true, evaluation }, { status: 201 });
  });
}

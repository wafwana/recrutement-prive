import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { anonymizedTrainer, parseTrainingEvaluationInput } from "@/lib/formation/foundations";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";

// Espace salarié isolé : uniquement les inscriptions rattachées au compte
// connecté (TrainingLearner.userId), donc de sa seule entreprise. Jamais
// les autres salariés, jamais le calendrier ni les justificatifs formateur.
export async function GET() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const enrollments = await prisma.trainingLearner.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, displayName: true, companyId: true,
        mission: {
          select: {
            id: true, family: true, format: true, modality: true, level: true, objectives: true, status: true,
            company: { select: { name: true } },
            trainerProfile: {
              select: {
                displayCode: true, category: true, verificationStatus: true, expertise: true,
                zones: true, modality: true, languages: true, publicHeadline: true,
              },
            },
            sessions: { orderBy: { startsAt: "asc" } },
          },
        },
        certificates: { select: { id: true, reference: true, status: true, issuedAt: true } },
      },
    });
    return NextResponse.json({
      available: true,
      enrollments: enrollments.map((e) => ({
        ...e,
        mission: {
          ...e.mission,
          trainer: e.mission.trainerProfile ? anonymizedTrainer(e.mission.trainerProfile) : null,
          trainerProfile: undefined,
        },
      })),
    });
  });
}

// Évaluation salarié d'une session d'une mission où il est inscrit.
export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const missionId = typeof body?.missionId === "string" ? body.missionId : "";
    const sessionId = typeof body?.sessionId === "string" && body.sessionId ? body.sessionId : null;
    const input = parseTrainingEvaluationInput(body);
    if (!missionId || !input) return NextResponse.json({ error: "Évaluation invalide." }, { status: 400 });
    const learner = await prisma.trainingLearner.findFirst({
      where: { missionId, userId: actor.userId }, select: { id: true },
    });
    if (!learner) return NextResponse.json({ error: "Inscription introuvable pour ce compte." }, { status: 404 });
    if (sessionId) {
      const session = await prisma.trainingSession.findFirst({
        where: { id: sessionId, missionId }, select: { id: true },
      });
      if (!session) return NextResponse.json({ error: "Session introuvable pour cette mission." }, { status: 404 });
    }
    const evaluation = await prisma.trainingEvaluation.create({
      data: {
        missionId, sessionId, learnerId: learner.id, authorKind: "SALARIE", authorUserId: actor.userId,
        rating: input.rating ?? null, comment: input.comment ?? null,
      },
    });
    await auditFoundation(actor, "POLE3_TRAINING_EVALUATION_CREATED", "TrainingEvaluation", evaluation.id, { missionId });
    return NextResponse.json({ available: true, evaluation }, { status: 201 });
  });
}

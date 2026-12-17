import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { parseTrainingLearnerInput } from "@/lib/formation/foundations";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";

// Inscription d'un salarié par son entreprise, sur une mission de cette
// seule entreprise. L'isolation est revérifiée en base (mission.companyId).
export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role !== "ENTREPRISE") return NextResponse.json({ error: "Accès entreprise requis." }, { status: 403 });
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const missionId = typeof body?.missionId === "string" ? body.missionId : "";
    const input = parseTrainingLearnerInput(body);
    if (!missionId || !input) return NextResponse.json({ error: "Salarié invalide." }, { status: 400 });
    let access;
    try { access = await requireCompanyAccess(typeof body?.companyId === "string" ? body.companyId : undefined); }
    catch { return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 }); }

    const mission = await prisma.trainingMission.findFirst({
      where: { id: missionId, companyId: access.companyId }, select: { id: true, companyId: true, status: true },
    });
    if (!mission) return NextResponse.json({ error: "Mission introuvable pour cette entreprise." }, { status: 404 });
    if (mission.status === "ANNULEE" || mission.status === "TERMINEE") {
      return NextResponse.json({ error: "Mission clôturée : inscription fermée." }, { status: 409 });
    }
    if (input.userId) {
      const user = await prisma.user.findUnique({
        where: { id: input.userId }, select: { id: true, role: true, status: true },
      });
      if (!user || user.status !== "ACTIVE" || user.role === "OWNER" || user.role === "ADMIN") {
        return NextResponse.json({ error: "Compte salarié introuvable ou non éligible." }, { status: 422 });
      }
      const duplicate = await prisma.trainingLearner.findFirst({
        where: { missionId, userId: input.userId }, select: { id: true },
      });
      if (duplicate) return NextResponse.json({ error: "Ce salarié est déjà inscrit à la mission." }, { status: 409 });
    }
    const learner = await prisma.trainingLearner.create({
      data: {
        missionId, companyId: mission.companyId, userId: input.userId ?? null,
        displayName: input.displayName, email: input.email ?? null,
      },
      select: { id: true, missionId: true, displayName: true, email: true, userId: true, createdAt: true },
    });
    await auditFoundation(actor, "POLE3_TRAINING_LEARNER_CREATED", "TrainingLearner", learner.id, { missionId });
    return NextResponse.json({ available: true, learner }, { status: 201 });
  });
}

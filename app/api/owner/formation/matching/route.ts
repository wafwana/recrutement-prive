import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";
import { loadTrainerMatches, matchingMissionSelect } from "@/lib/formation/matching-server";

// Matching formateur-mission strictement OWNER (rôle revérifié en base,
// ADMIN refusé), lecture auditée. Seuls les profils VERIFIE sont éligibles ;
// les non éligibles sont listés avec leur motif pour le pilotage OWNER.
// Aucune identité dans la réponse : codes anonymisés et critères seulement.
export async function GET(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role !== "OWNER") return NextResponse.json({ error: "Accès réservé à l'OWNER." }, { status: 403 });
    const missionId = new URL(request.url).searchParams.get("missionId") ?? "";
    if (!missionId) return NextResponse.json({ error: "missionId requis." }, { status: 400 });
    const mission = await prisma.trainingMission.findUnique({
      where: { id: missionId }, select: matchingMissionSelect,
    });
    if (!mission) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
    const matches = await loadTrainerMatches(mission);
    await auditFoundation(actor, "POLE3_MATCHING_OWNER_VIEWED", "TrainingMission", mission.id, {
      eligible: matches.filter((m) => m.eligible).length,
      excluded: matches.filter((m) => !m.eligible).length,
    });
    return NextResponse.json({
      available: true,
      mission: {
        id: mission.id, family: mission.family, format: mission.format,
        modality: mission.modality, status: mission.status,
      },
      matches,
    });
  });
}

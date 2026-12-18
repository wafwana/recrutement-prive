import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import {
  companyAvailabilityPossibilities, getFoundationsActor, withFoundations,
} from "@/lib/formation/foundations-server";
import { loadTrainerMatches, matchingMissionSelect } from "@/lib/formation/matching-server";

// Matching d'une mission de la seule entreprise connectée : formateurs
// VERIFIE anonymisés (code, catégorie, expertise déclarée), disponibilités
// en possibilités agrégées par jour uniquement. Jamais nom, e-mail,
// calendrier privé ni justificatifs. Mission d'une autre entreprise : 404.
export async function GET(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role !== "ENTREPRISE") return NextResponse.json({ error: "Accès entreprise requis." }, { status: 403 });
    const params = new URL(request.url).searchParams;
    const missionId = params.get("missionId") ?? "";
    if (!missionId) return NextResponse.json({ error: "missionId requis." }, { status: 400 });
    let access;
    try { access = await requireCompanyAccess(params.get("companyId") || undefined); }
    catch { return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 }); }

    const mission = await prisma.trainingMission.findFirst({
      where: { id: missionId, companyId: access.companyId }, select: matchingMissionSelect,
    });
    if (!mission) return NextResponse.json({ error: "Mission introuvable pour votre entreprise." }, { status: 404 });
    const matches = (await loadTrainerMatches(mission)).filter((m) => m.eligible);
    return NextResponse.json({
      available: true,
      companyId: access.companyId,
      mission: {
        id: mission.id, family: mission.family, format: mission.format,
        modality: mission.modality, status: mission.status,
      },
      matches,
      possibilities: await companyAvailabilityPossibilities(30),
    });
  });
}

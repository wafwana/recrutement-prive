import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { anonymizedTrainer } from "@/lib/formation/foundations";
import { companyAvailabilityPossibilities, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";

// Missions de la seule entreprise du compte connecté. Formateur anonymisé
// (code, catégorie, expertise), jamais calendrier privé ni justificatifs ;
// disponibilités uniquement en possibilités agrégées par jour.
export async function GET(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role !== "ENTREPRISE") return NextResponse.json({ error: "Accès entreprise requis." }, { status: 403 });
    const companyId = new URL(request.url).searchParams.get("companyId") || undefined;
    let access;
    try { access = await requireCompanyAccess(companyId); }
    catch { return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 }); }

    const missions = await prisma.trainingMission.findMany({
      where: { companyId: access.companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, family: true, format: true, modality: true, level: true, headcount: true,
        objectives: true, status: true, createdAt: true,
        trainerProfile: {
          select: {
            displayCode: true, category: true, verificationStatus: true, expertise: true,
            zones: true, modality: true, languages: true, publicHeadline: true,
          },
        },
        sessions: { orderBy: { startsAt: "asc" } },
        learners: {
          select: { id: true, displayName: true, email: true, userId: true },
          orderBy: { createdAt: "asc" },
        },
        certificates: { select: { id: true, learnerId: true, reference: true, status: true, issuedAt: true } },
      },
    });
    return NextResponse.json({
      available: true,
      companyId: access.companyId,
      missions: missions.map((m) => ({
        ...m,
        trainer: m.trainerProfile ? anonymizedTrainer(m.trainerProfile) : null,
        trainerProfile: undefined,
      })),
      possibilities: await companyAvailabilityPossibilities(30),
    });
  });
}

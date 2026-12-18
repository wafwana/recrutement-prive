import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FOUNDATIONS_UNAVAILABLE, isFoundationsTableMissing } from "@/lib/formation/foundations";
import { listTrainingRecords } from "@/lib/formation/request-store";
import OwnerFoundationsBoard from "./OwnerFoundationsBoard";
import TrainerMatchingPanel from "@/components/formation/TrainerMatchingPanel";
import FormationAssistantPanel from "@/components/formation/FormationAssistantPanel";

export const dynamic = "force-dynamic";

// Fondations Pôle 3 : vérification profil/justificatifs strictement OWNER,
// assignation de mission, sessions, attestations de participation.
export default async function OwnerFoundationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  if (session.user.role !== "OWNER") redirect("/espace");

  let content: React.ReactNode;
  let panels: React.ReactNode = null;
  try {
    const [profiles, missions, companies, records] = await Promise.all([
      prisma.trainerProfile.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true, displayCode: true, category: true, verificationStatus: true,
          expertise: true, zones: true, modality: true,
          user: { select: { name: true, email: true, role: true } },
          documents: {
            select: { id: true, kind: true, name: true, reviewStatus: true, scanStatus: true },
            orderBy: { createdAt: "desc" },
          },
          _count: { select: { availabilities: true, missions: true } },
        },
      }),
      prisma.trainingMission.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true, family: true, format: true, status: true, headcount: true, objectives: true,
          company: { select: { name: true } },
          trainerProfile: { select: { displayCode: true } },
          sessions: { select: { id: true, title: true, startsAt: true, status: true }, orderBy: { startsAt: "asc" } },
          learners: { select: { id: true, displayName: true } },
          certificates: { select: { id: true, learnerId: true, reference: true, status: true } },
        },
      }),
      prisma.company.findMany({
        where: { status: "ACTIVE" }, orderBy: { name: "asc" }, take: 200,
        select: { id: true, name: true },
      }),
      listTrainingRecords(),
    ]);
    const requests = records
      .filter((r) => r.kind === "ENTREPRISE" && r.companyId)
      .map((r) => ({
        id: r.id,
        label: `${String(r.payload.family).replaceAll("_", " ")} · ${r.status.replaceAll("_", " ")} · ${r.id.slice(0, 8)}`,
      }));
    content = (
      <OwnerFoundationsBoard
        profiles={profiles.map((p) => ({
          id: p.id, displayCode: p.displayCode, category: p.category,
          verificationStatus: p.verificationStatus, expertise: p.expertise, zones: p.zones,
          modality: p.modality, userName: p.user.name, userEmail: p.user.email, userRole: p.user.role,
          documents: p.documents,
          availabilitiesCount: p._count.availabilities, missionsCount: p._count.missions,
        }))}
        missions={missions.map((m) => ({
          id: m.id, companyName: m.company.name, family: m.family, format: m.format,
          status: m.status, headcount: m.headcount, objectives: m.objectives,
          trainerCode: m.trainerProfile?.displayCode ?? null,
          sessions: m.sessions.map((s) => ({ ...s, startsAt: s.startsAt.toISOString() })),
          learners: m.learners, certificates: m.certificates,
        }))}
        companies={companies}
        requests={requests}
      />
    );
    panels = (
      <div className="mt-10 space-y-10">
        <TrainerMatchingPanel
          endpoint="/api/owner/formation/matching"
          missions={missions.map((m) => ({
            id: m.id,
            label: `${m.family.replaceAll("_", " ")} · ${m.company.name} · ${m.status.replaceAll("_", " ")}`,
          }))}
        />
        <FormationAssistantPanel />
      </div>
    );
  } catch (error) {
    if (!isFoundationsTableMissing(error)) throw error;
    content = (
      <p role="status" className="border border-[#F97316]/40 bg-[#F97316]/[0.04] p-6 text-sm leading-6 text-white/70">
        {FOUNDATIONS_UNAVAILABLE.error} Ordre requis : appliquer la migration
        {" "}<code>20261217140000_pole_3_trainer_foundations</code> en production (OWNER uniquement),
        puis déployer ce code. Le cockpit demandes/candidatures reste disponible.
      </p>
    );
  }

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Cockpit OWNER · Pôle 3 · Fondations</p>
        <h1 className="mt-3 font-serif text-3xl">Formateurs, missions et sessions</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Profil complémentaire sans nouveau rôle : vérification des justificatifs, assignation des missions
          aux seuls profils vérifiés, sessions et attestations de participation. Transitions fermées et auditées.
        </p>
        <div className="mt-8">{content}</div>
        {panels}
      </div>
    </main>
  );
}

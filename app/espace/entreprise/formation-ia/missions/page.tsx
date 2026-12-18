import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { FOUNDATIONS_UNAVAILABLE, anonymizedTrainer, isFoundationsTableMissing } from "@/lib/formation/foundations";
import { companyAvailabilityPossibilities } from "@/lib/formation/foundations-server";
import CompanyMissions from "./CompanyMissions";
import TrainerMatchingPanel from "@/components/formation/TrainerMatchingPanel";
import FormationAssistantPanel from "@/components/formation/FormationAssistantPanel";

export const dynamic = "force-dynamic";

// Missions/sessions/salariés de la seule entreprise connectée, formateur
// anonymisé, possibilités agrégées uniquement.
export default async function CompanyMissionsPage({ searchParams }: { searchParams: Promise<{ companyId?: string }> }) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ENTREPRISE") redirect("/connexion");
  const { companyId } = await searchParams;
  let access;
  try { access = await requireCompanyAccess(companyId); } catch { redirect("/espace/entreprise"); }

  let content: React.ReactNode;
  let panels: React.ReactNode = null;
  try {
    const missions = await prisma.trainingMission.findMany({
      where: { companyId: access.companyId }, orderBy: { createdAt: "desc" },
      select: {
        id: true, family: true, format: true, modality: true, level: true, headcount: true,
        objectives: true, status: true,
        trainerProfile: {
          select: {
            displayCode: true, category: true, verificationStatus: true, expertise: true,
            zones: true, modality: true, languages: true, publicHeadline: true,
          },
        },
        sessions: { orderBy: { startsAt: "asc" } },
        learners: { select: { id: true, displayName: true, email: true }, orderBy: { createdAt: "asc" } },
        certificates: { select: { id: true, learnerId: true, reference: true, status: true } },
      },
    });
    content = (
      <CompanyMissions
        companyId={access.companyId}
        missions={missions.map((m) => ({
          id: m.id, family: m.family, format: m.format, modality: m.modality, level: m.level,
          headcount: m.headcount, objectives: m.objectives, status: m.status,
          trainer: m.trainerProfile ? anonymizedTrainer(m.trainerProfile) : null,
          sessions: m.sessions.map((s) => ({
            id: s.id, title: s.title, startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString(),
            modality: s.modality, location: s.location, status: s.status,
          })),
          learners: m.learners, certificates: m.certificates,
        }))}
        possibilities={await companyAvailabilityPossibilities(30)}
      />
    );
    panels = (
      <div className="mt-10 space-y-10">
        <TrainerMatchingPanel
          endpoint="/api/formation/company/matching"
          companyId={access.companyId}
          missions={missions.map((m) => ({
            id: m.id,
            label: `${m.family.replaceAll("_", " ")} · ${m.format.replaceAll("_", " ")} · ${m.status.replaceAll("_", " ")}`,
          }))}
        />
        <FormationAssistantPanel companyId={access.companyId} />
      </div>
    );
  } catch (error) {
    if (!isFoundationsTableMissing(error)) throw error;
    content = (
      <p role="status" className="border border-[#F97316]/40 bg-[#F97316]/[0.04] p-6 text-sm leading-6 text-white/70">
        {FOUNDATIONS_UNAVAILABLE.error} Votre demande de formation reste suivie depuis
        {" "}<a className="text-[#F97316] underline" href="/espace/entreprise/formation-ia">la page demande</a>.
      </p>
    );
  }

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Formation & accompagnement IA</p>
        <h1 className="mt-3 font-serif text-3xl">Vos missions et sessions</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Missions qualifiées par le cabinet, sessions planifiées et salariés inscrits de votre seule entreprise.
          Le formateur est présenté sous code anonymisé jusqu&apos;à décision du cabinet.
        </p>
        <div className="mt-8">{content}</div>
        {panels}
      </div>
    </main>
  );
}

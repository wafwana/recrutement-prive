import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FOUNDATIONS_UNAVAILABLE, isFoundationsTableMissing, profileStatusFromApplication } from "@/lib/formation/foundations";
import { listTrainingRecords } from "@/lib/formation/request-store";
import TrainerSpace from "./TrainerSpace";
import FormationAssistantPanel from "@/components/formation/FormationAssistantPanel";

export const dynamic = "force-dynamic";

// Espace formateur : profil complémentaire rattaché au compte existant,
// justificatifs privés, disponibilités privées, missions assignées.
export default async function TrainerSpacePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  if (session.user.role === "OWNER" || session.user.role === "ADMIN") redirect("/espace");

  let content: React.ReactNode;
  let panels: React.ReactNode = null;
  try {
    const profile = await prisma.trainerProfile.findUnique({ where: { userId: session.user.id } });
    const applications = (await listTrainingRecords())
      .filter((r) => r.kind === "FORMATEUR" && r.userId === session.user.id);
    const hasApplication = applications.some((r) => profileStatusFromApplication(r.status) !== null);
    const [documents, availabilities, missions] = profile
      ? await Promise.all([
        prisma.trainerDocument.findMany({
          where: { trainerProfileId: profile.id }, orderBy: { createdAt: "desc" },
          select: { id: true, kind: true, name: true, reviewStatus: true, createdAt: true },
        }),
        prisma.trainerAvailability.findMany({
          where: { trainerProfileId: profile.id }, orderBy: { startsAt: "asc" },
        }),
        prisma.trainingMission.findMany({
          where: { trainerProfileId: profile.id }, orderBy: { createdAt: "desc" },
          select: {
            id: true, family: true, format: true, status: true,
            company: { select: { name: true } },
            sessions: { orderBy: { startsAt: "asc" } },
            learners: { select: { id: true, displayName: true } },
          },
        }),
      ])
      : [[], [], []];
    content = (
      <TrainerSpace
        profile={profile ? {
          displayCode: profile.displayCode, category: profile.category,
          verificationStatus: profile.verificationStatus, presentation: profile.presentation,
          expertise: profile.expertise, zones: profile.zones, modality: profile.modality,
          languages: profile.languages, publicHeadline: profile.publicHeadline,
        } : null}
        documents={documents.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }))}
        availabilities={availabilities.map((a) => ({
          id: a.id, startsAt: a.startsAt.toISOString(), endsAt: a.endsAt.toISOString(), kind: a.kind, note: a.note,
        }))}
        missions={missions.map((m) => ({
          id: m.id, family: m.family, format: m.format, status: m.status, companyName: m.company.name,
          sessions: m.sessions.map((s) => ({
            id: s.id, title: s.title, startsAt: s.startsAt.toISOString(),
            endsAt: s.endsAt.toISOString(), modality: s.modality, status: s.status,
          })),
          learners: m.learners,
        }))}
        hasApplication={hasApplication}
      />
    );
    if (profile) panels = <div className="mt-10"><FormationAssistantPanel /></div>;
  } catch (error) {
    if (!isFoundationsTableMissing(error)) throw error;
    content = (
      <p role="status" className="border border-[#F97316]/40 bg-[#F97316]/[0.04] p-6 text-sm leading-6 text-white/70">
        {FOUNDATIONS_UNAVAILABLE.error} Votre candidature formateur reste accessible depuis
        {" "}<a className="text-[#F97316] underline" href="/espace/formateur/candidature">la page candidature</a>.
      </p>
    );
  }

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Espace formateur</p>
        <h1 className="mt-3 font-serif text-3xl">Profil formateur partenaire</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Profil complémentaire rattaché à votre compte existant : justificatifs privés vérifiés par le cabinet,
          disponibilités privées et missions assignées. Aucune validation ne vaut reconnaissance officielle.
        </p>
        <div className="mt-8">{content}</div>
        {panels}
      </div>
    </main>
  );
}

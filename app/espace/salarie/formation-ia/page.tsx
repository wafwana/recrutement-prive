import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FOUNDATIONS_UNAVAILABLE, anonymizedTrainer, isFoundationsTableMissing } from "@/lib/formation/foundations";
import LearnerEvaluation from "./LearnerEvaluation";
import FormationAssistantPanel from "@/components/formation/FormationAssistantPanel";

export const dynamic = "force-dynamic";

// Espace salarié isolé : uniquement les formations où ce compte est inscrit
// par son entreprise. Aucun autre salarié, aucun calendrier formateur.
export default async function LearnerFormationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");

  let content: React.ReactNode;
  let panels: React.ReactNode = null;
  try {
    const enrollments = await prisma.trainingLearner.findMany({
      where: { userId: session.user.id }, orderBy: { createdAt: "desc" },
      select: {
        id: true, displayName: true,
        mission: {
          select: {
            id: true, family: true, format: true, modality: true, objectives: true, status: true,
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
    content = enrollments.length === 0
      ? <p className="border border-white/10 p-5 text-sm text-white/45">
          Aucune formation rattachée à votre compte pour le moment. Votre entreprise vous inscrira aux sessions.
        </p>
      : (
        <ul className="space-y-4">{enrollments.map((e) => {
          const trainer = e.mission.trainerProfile ? anonymizedTrainer(e.mission.trainerProfile) : null;
          return (
            <li key={e.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{e.mission.family.replaceAll("_", " ")}</span>
              {" · "}{e.mission.format.replaceAll("_", " ")}{" · "}{e.mission.company.name}
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{e.mission.status.replaceAll("_", " ")}</span>
              <p className="mt-2 text-white/55">{e.mission.objectives}</p>
              {trainer && <p className="mt-2 text-white/55">Formateur : {trainer.displayCode} · {trainer.expertise}</p>}
              <ul className="mt-3 space-y-1 text-white/45">
                {e.mission.sessions.map((s) => (
                  <li key={s.id}>
                    {s.title} — {new Date(s.startsAt).toLocaleString("fr-FR")} → {new Date(s.endsAt).toLocaleString("fr-FR")}
                    {" "}({s.modality.replaceAll("_", " ")}{s.location ? `, ${s.location}` : ""}, {s.status.replaceAll("_", " ")})
                  </li>
                ))}
              </ul>
              {e.certificates.map((c) => (
                <p key={c.id} className="mt-3 text-white/55">
                  Attestation de participation {c.reference} ({c.status.replaceAll("_", " ")}).
                  Elle ne vaut pas certification officielle.
                </p>
              ))}
              <LearnerEvaluation missionId={e.mission.id} />
            </li>
          );
        })}</ul>
      );
    if (enrollments.length > 0) panels = <div className="mt-10"><FormationAssistantPanel /></div>;
  } catch (error) {
    if (!isFoundationsTableMissing(error)) throw error;
    content = (
      <p role="status" className="border border-[#F97316]/40 bg-[#F97316]/[0.04] p-6 text-sm leading-6 text-white/70">
        {FOUNDATIONS_UNAVAILABLE.error}
      </p>
    );
  }

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Espace salarié</p>
        <h1 className="mt-3 font-serif text-3xl">Mes formations IA</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Sessions auxquelles votre entreprise vous a inscrit, attestations de participation et évaluation.
        </p>
        <div className="mt-8">{content}</div>
        {panels}
      </div>
    </main>
  );
}

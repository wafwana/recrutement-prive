import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  consultantHasPermission,
  requireConsultantAccess,
} from "@/lib/consultant-access";
import { loadConsultantPipeline } from "@/lib/consultant/pipeline-server";
import ConsultantDashboard from "./ConsultantDashboard";
import ConsultantAccessNotice from "./ConsultantAccessNotice";
import SourcingQueue from "./SourcingQueue";

export default async function ConsultantPage() {
  const access = await requireConsultantAccess().catch(() => null);
  if (!access) redirect("/connexion");

  const [canView, canManage, canSource] = await Promise.all([
    consultantHasPermission(access, "CANDIDATES_VIEW"),
    consultantHasPermission(access, "CANDIDATES_MANAGE"),
    consultantHasPermission(access, "SOURCING"),
  ]);

  // Fail-closed : sans permission, les données correspondantes ne sont
  // même pas chargées côté serveur.
  const [pipeline, sourcedCandidates] = await Promise.all([
    canView ? loadConsultantPipeline() : Promise.resolve(null),
    canSource
      ? prisma.sourcedCandidate.findMany({
          where: { createdByUserId: access.userId },
          orderBy: { updatedAt: "desc" },
          take: 100,
        })
      : Promise.resolve(null),
  ]);

  const serialisedSourced = sourcedCandidates?.map((candidate) => ({
    id: candidate.id,
    source: candidate.source,
    sourceProfileUrl: candidate.sourceProfileUrl,
    name: candidate.name,
    headline: candidate.headline,
    location: candidate.location,
    skills: candidate.skills,
    experienceYears: candidate.experienceYears,
    status: candidate.status,
    matchingScore: candidate.matchingScore,
    notes: candidate.notes,
  }));

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-24">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">
        Espace consultant
      </p>
      <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif text-5xl sm:text-6xl">
            Le recrutement au centre.
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-white/50">
            Une vue opérationnelle des candidatures, des missions et des
            étapes de recrutement, dans le périmètre des permissions
            accordées par l&apos;OWNER.
          </p>
        </div>
        <span className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/40">
          Connecté
        </span>
      </div>

      {pipeline ? (
        <ConsultantDashboard
          rows={pipeline.rows}
          jobs={pipeline.jobs}
          sectors={pipeline.sectors}
          truncated={pipeline.truncated}
          canManage={canManage}
        />
      ) : (
        <ConsultantAccessNotice
          permission="CANDIDATES_VIEW"
          what="le pipeline des candidatures"
        />
      )}

      {serialisedSourced ? (
        <SourcingQueue candidates={serialisedSourced} />
      ) : (
        <ConsultantAccessNotice
          permission="SOURCING"
          what="la file de sourcing"
        />
      )}
    </section>
  );
}

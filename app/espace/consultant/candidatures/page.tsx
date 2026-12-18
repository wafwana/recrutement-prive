import { redirect } from "next/navigation";
import Link from "next/link";
import {
  consultantHasPermission,
  requireConsultantAccess,
} from "@/lib/consultant-access";
import { loadConsultantPipeline } from "@/lib/consultant/pipeline-server";
import ConsultantDashboard from "../ConsultantDashboard";
import ConsultantAccessNotice from "../ConsultantAccessNotice";

export default async function ConsultantCandidaturesPage() {
  const access = await requireConsultantAccess().catch(() => null);
  if (!access) redirect("/connexion");

  const [canView, canManage] = await Promise.all([
    consultantHasPermission(access, "CANDIDATES_VIEW"),
    consultantHasPermission(access, "CANDIDATES_MANAGE"),
  ]);
  const pipeline = canView ? await loadConsultantPipeline() : null;

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">
        Espace consultant · Candidatures
      </p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">
        Pipeline candidats.
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-white/50">
        Même pipeline actionnable que la page principale : filtres, score
        expliqué et qualification, dans le périmètre des permissions
        accordées par l&apos;OWNER. Aucune coordonnée candidat n&apos;est
        affichée.
      </p>
      <Link
        href="/espace/consultant"
        className="mt-6 inline-block border border-white/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-white/60"
      >
        ← Retour
      </Link>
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
    </section>
  );
}

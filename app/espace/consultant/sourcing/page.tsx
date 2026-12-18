import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  consultantHasPermission,
  requireConsultantAccess,
} from "@/lib/consultant-access";
import SourcingQueue from "../SourcingQueue";
import ConsultantAccessNotice from "../ConsultantAccessNotice";

export default async function ConsultantSourcingPage() {
  const access = await requireConsultantAccess().catch(() => null);
  if (!access) redirect("/connexion");

  const canSource = await consultantHasPermission(access, "SOURCING");
  const candidates = canSource
    ? await prisma.sourcedCandidate.findMany({
        where: { createdByUserId: access.userId },
        orderBy: { updatedAt: "desc" },
        take: 100,
      })
    : null;

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">
        Espace consultant · Sourcing
      </p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">
        File de sourcing.
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-white/50">
        Profils détectés par vos soins, provenance, statut et score de
        matching. Aucun contact automatique n&apos;est déclenché.
      </p>
      <Link
        href="/espace/consultant"
        className="mt-6 inline-block border border-white/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-white/60"
      >
        ← Retour
      </Link>
      {candidates ? (
        <SourcingQueue
          candidates={candidates.map((candidate) => ({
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
          }))}
        />
      ) : (
        <ConsultantAccessNotice
          permission="SOURCING"
          what="la file de sourcing"
        />
      )}
    </section>
  );
}

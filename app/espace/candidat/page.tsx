import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import ProfileForm from "./ProfileForm";
import DocumentManager from "./DocumentManager";
import { candidateCompleteness, educationFromPreferences } from "@/lib/candidate/completeness";
import ApplicationsList from "./ApplicationsList";
import CandidateJobApplication from "./CandidateJobApplication";
import CandidateJobMatches from "./CandidateJobMatches";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";
import { parseCandidateGeographyPreferences } from "@/lib/matching/candidate-geography";
import { getTaxonomyOptions } from "@/lib/taxonomy/rp-taxonomy";
import { taxonomyCodesForIds } from "@/lib/taxonomy/resolve";
import { listDismissedOffers } from "@/lib/candidate/job-search";
import { systemSettingJobFeedbackStore } from "@/lib/candidate/job-feedback-store";

type Props = {
  searchParams: Promise<{ jobId?: string }>;
};

export default async function CandidatPage({ searchParams }: Props) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/connexion");
  }

  if (session.user.role !== "CANDIDAT" && session.user.role !== "OWNER") {
    redirect("/espace");
  }

  const { jobId } = await searchParams;

  const profile = await prisma.candidateProfile.findUnique({ where: { userId: session.user.id }, include: { primaryCategory: { select: { code: true } } } });
  // Taxonomie : source unique, codes uniquement vers le formulaire.
  const categories = getTaxonomyOptions("fr");
  const profileForForm = profile
    ? {
        ...profile,
        primaryCategoryCode: profile.primaryCategory?.code ?? null,
        subCategoryCodes: await taxonomyCodesForIds(
          Array.isArray(profile.subCategoryIds)
            ? profile.subCategoryIds.filter((value): value is string => typeof value === "string")
            : [],
        ),
      }
    : null;

  const applications = profile
    ? await prisma.application.findMany({
        where: { candidateId: profile.id, userId: session.user.id },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  const documents = profile
    ? await prisma.candidateDocument.findMany({
        where: { candidateId: profile.id },
        select: { id: true, name: true, createdAt: true, docType: true, analysis: true },
        orderBy: { createdAt: "desc" },
      })
    : [];

  let selectedJob: {
    id: string;
    title: string;
    location: string | null;
    description: string | null;
    requiredSkills: unknown;
    requiredExperienceYears: number | null;
    missionType: string | null;
    jobCategory: { code: string } | null;
    subCategory: { code: string } | null;
  } | null = null;

  if (jobId) {
    selectedJob = await prisma.job.findFirst({
      where: { id: jobId, status: "OPEN" },
      select: {
        id: true,
        title: true,
        location: true,
        description: true,
        requiredSkills: true,
        requiredExperienceYears: true,
        missionType: true,
        jobCategory: { select: { code: true } },
        subCategory: { select: { code: true } },
      },
    });
  }

  const openJobs = profile
    ? await prisma.job.findMany({
        where: { status: "OPEN" },
        select: {
          id: true,
          title: true,
          location: true,
          description: true,
          requiredSkills: true,
          requiredExperienceYears: true,
          company: { select: { name: true } },
          jobCategory: { select: { code: true } },
          subCategory: { select: { code: true } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const candidateForMatching = {
    geographicPreferences: parseCandidateGeographyPreferences(profile?.preferences),
    skills: Array.isArray(profile?.skills) ? profile.skills.filter((value): value is string => typeof value === "string") : [],
    experienceYears: profile?.experienceYears ?? null,
    headline: profile?.headline ?? null,
    bio: profile?.bio ?? null,
    location: profile?.location ?? null,
    country: profile?.country ?? null,
    primaryCategoryCode: profile?.primaryCategory?.code ?? null,
    subCategoryCodes: profileForForm?.subCategoryCodes ?? [],
  };

  // Feedback matching : les offres écartées par le candidat sont masquées
  // des recommandations (réaffichage possible depuis la recherche d'offres).
  const dismissedOffers =
    session.user.role === "CANDIDAT"
      ? await listDismissedOffers(systemSettingJobFeedbackStore, {
          userId: session.user.id,
          role: session.user.role,
        }).catch(() => [])
      : [];
  const dismissedJobIds = new Set(dismissedOffers.map((entry) => entry.jobId));

  const candidateMatches = profile
    ? openJobs
        .filter((job) => !dismissedJobIds.has(job.id))
        .map((job) => {
          const match = matchCandidateToJob(candidateForMatching, {
            requiredSkills: job.requiredSkills,
            requiredExperienceYears: job.requiredExperienceYears,
            title: job.title,
            description: job.description,
            location: job.location,
            categoryCode: job.jobCategory?.code ?? null,
            subCategoryCode: job.subCategory?.code ?? null,
          });
          return {
            jobId: job.id,
            title: job.title,
            companyName: job.company.name,
            location: job.location,
            score: match.score,
            matchedSkills: match.matchedSkills,
            missingSkills: match.missingSkills,
            reasons: match.reasons,
            criteriaCoverage: match.criteriaCoverage,
            absentCriteria: match.absentCriteria,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 20)
    : [];

  const selectedApplication = selectedJob && profile
    ? await prisma.application.findUnique({
        where: { candidateId_jobId: { candidateId: profile.id, jobId: selectedJob.id } },
        select: { id: true },
      })
    : null;

  const selectedMatch = selectedJob
    ? matchCandidateToJob(
        {
          geographicPreferences: parseCandidateGeographyPreferences(profile?.preferences),
          skills: Array.isArray(profile?.skills) ? profile.skills.filter((value): value is string => typeof value === "string") : [],
          experienceYears: profile?.experienceYears ?? null,
          headline: profile?.headline ?? null,
          bio: profile?.bio ?? null,
          location: profile?.location ?? null,
          country: profile?.country ?? null,
          primaryCategoryCode: profile?.primaryCategory?.code ?? null,
          subCategoryCodes: profileForForm?.subCategoryCodes ?? [],
        },
        {
          requiredSkills: selectedJob.requiredSkills,
          requiredExperienceYears: selectedJob.requiredExperienceYears,
          title: selectedJob.title,
          description: selectedJob.description,
          location: selectedJob.location,
          categoryCode: selectedJob.jobCategory?.code ?? null,
          subCategoryCode: selectedJob.subCategory?.code ?? null,
        },
      ).score
    : null;

  const stats = [
    ["Profil", profile?.headline ? "Complété" : "À compléter", "Votre présentation professionnelle"],
    ["Dossiers", String(applications.length), "Suivi par Recrutement Privé"],
    ["Documents", String(documents.length), "CV et pièces utiles"],
  ];

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-24">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">{session.user.role === "OWNER" ? "Espace candidat personnel · accès OWNER" : "Espace candidat"}</p>
      <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif text-5xl sm:text-6xl">Votre parcours, en un regard.</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-white/50">Vos informations, votre CV et vos candidatures sont reliés à votre compte sécurisé. Cet espace personnel ne donne accès qu’à votre propre dossier.</p>
        </div>
        <div className="flex flex-col items-end gap-3"><div className="border border-white/10 px-5 py-4 text-right text-[10px] uppercase tracking-[0.18em] text-white/45">{session.user.email}</div><a href="#rectifier-mon-espace" className="border border-[#F97316] px-5 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">✏️ Rectifier mon espace candidat</a></div>
      </div>

      {(() => { const c = candidateCompleteness(documents.map((d) => d.docType)); const edu = educationFromPreferences(profile?.preferences);
        const items = [
          { label: "CV déposé", done: !c.missing.some((m) => m.docType === "CV") },
          { label: "Attestation de formation (à ajouter plus tard si vous ne l'avez pas encore)", done: !c.missing.some((m) => m.docType === "ATTESTATION") },
          { label: `Niveau d'études${edu.level ? ` : ${edu.level}` : " : à indiquer"}`, done: Boolean(edu.level) },
          { label: `Domaine d'études (en quoi)${edu.field ? ` : ${edu.field}` : " : à indiquer"}`, done: Boolean(edu.field) },
        ];
        const doneCount = items.filter((i) => i.done).length;
        const pct = Math.round((doneCount / items.length) * 100);
        return (
        <div className={pct === 100 ? "mt-10 border-2 border-emerald-500 bg-emerald-500/10 p-5" : "mt-10 border-2 border-[#F97316] bg-[#F97316]/10 p-5"}>
          <p className="font-semibold text-white">{pct === 100 ? "✅ Dossier complet" : `✅ Votre espace est ouvert, accès immédiat — dossier complété à ${pct} %`}</p>
          <div className="mt-3 h-3 w-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression du dossier">
            <div className="h-3 bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
          <ul className="mt-4 grid gap-2 text-sm text-white/85">
            {items.map((i) => <li key={i.label}>{i.done ? "✅" : "⬜"} {i.label}</li>)}
            <li>ℹ️ Diplôme scolaire : non obligatoire, beaucoup ne l&apos;ont plus.</li>
          </ul>
          <p className="mt-3 text-sm text-white/70">Rien ne bloque votre accès : revenez compléter quand vous aurez les pièces, depuis Documents &amp; CVs ci-dessous. La validation complète se fera ensuite.</p>
        </div> ); })()}

      <div className="mt-12 grid gap-px bg-white/10 md:grid-cols-3">
        {stats.map(([label, value, description]) => (
          <div key={label} className="bg-[#111] p-7">
            <span className="text-[10px] uppercase tracking-[0.22em] text-white/40">{label}</span>
            {label === "Dossiers" ? (
              <Link href="/espace/candidat/candidatures" className="block group">
                <p className="mt-6 font-serif text-3xl text-[#c7a15a]">{value}</p>
                <p className="mt-3 text-sm text-white/45">{description}</p>
                <span className="mt-3 block text-[9px] uppercase tracking-[0.14em] text-white/25 group-hover:text-[#c7a15a]">Ouvrir les candidatures →</span>
              </Link>
            ) : (
              <>
                <p className="mt-6 font-serif text-3xl text-[#c7a15a]">{value}</p>
                <p className="mt-3 text-sm text-white/45">{description}</p>
              </>
            )}
          </div>
        ))}
      </div>

      {selectedJob && (
        <div className="mt-10">
          <CandidateJobApplication
            jobId={selectedJob.id}
            title={selectedJob.title}
            location={selectedJob.location}
            score={selectedMatch}
            alreadyApplied={Boolean(selectedApplication)}
          />
        </div>
      )}

      <CandidateJobMatches matches={candidateMatches} />

      <div id="rectifier-mon-espace" className="mt-10 scroll-mt-24"><h2 className="font-serif text-3xl">Rectifier mon espace candidat</h2><p className="mt-2 text-sm text-white/50">Corrigez votre profil, vos compétences et l'extraction de votre CV. Vous ne pouvez modifier que votre propre espace ; chaque enregistrement affiche une confirmation visible.</p></div>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-8">
          <ProfileForm profile={profileForForm} categories={categories} />
          <DocumentManager documents={documents.map((doc) => ({ id: doc.id, name: doc.name, createdAt: doc.createdAt, docType: doc.docType, analysis: doc.analysis }))} />
        </div>
        <aside>
          <ApplicationsList applications={applications} />
        </aside>
      </div>

      <div className="mt-10 border border-white/10 p-8">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Confidentialité & Anonymat</p>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">
          Votre espace garantit la protection stricte de vos informations personnelles. Vos données de contact et documents ne sont jamais exposés directement aux entreprises. Recrutement Privé qualifie les besoins, organise les présentations et maîtrise les conditions de mise en relation.
        </p>
      </div>
    </section>
  );
}

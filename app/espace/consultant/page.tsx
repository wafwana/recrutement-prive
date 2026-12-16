import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireConsultantAccess } from "@/lib/consultant-access";
import { matchCandidateToJob } from "@/lib/matching";
import { resolveSubCategoryCodes } from "@/lib/matching/taxonomy-codes";
import ConsultantDashboard from "./ConsultantDashboard";
import SourcingQueue from "./SourcingQueue";

export default async function ConsultantPage() {
  const access = await requireConsultantAccess().catch(() => null);
  if (!access) redirect("/connexion");
  const [applications, sourcedCandidates, categories] = await Promise.all([
    prisma.application.findMany({
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        candidate: {
          select: {
            id: true,
            headline: true,
            bio: true,
            location: true,
            country: true,
            skills: true,
            experienceYears: true,
            subCategoryIds: true,
            primaryCategory: { select: { code: true } },
            user: { select: { name: true, email: true } },
          },
        },
        job: {
          select: {
            id: true,
            title: true,
            description: true,
            location: true,
            requiredSkills: true,
            requiredExperienceYears: true,
            jobCategory: { select: { code: true } },
            subCategory: { select: { code: true } },
            company: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    prisma.sourcedCandidate.findMany({
      where: { createdByUserId: access.userId },
      orderBy: { updatedAt: "desc" }, take: 100,
    }),
    prisma.jobCategory.findMany({ select: { id: true, code: true } }),
  ]);
  const serialised = applications.map((application) => ({
    id: application.id,
    status: application.status,
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
    candidate: {
      id: application.candidate.id,
      headline: application.candidate.headline,
      location: application.candidate.location,
      skills: application.candidate.skills,
      experienceYears: application.candidate.experienceYears,
      user: application.candidate.user,
    },
    job: {
      id: application.job.id,
      title: application.job.title,
      company: application.job.company,
    },
    matching: (() => {
      const result = matchCandidateToJob(
        {
          headline: application.candidate.headline,
          bio: application.candidate.bio,
          skills: application.candidate.skills,
          experienceYears: application.candidate.experienceYears,
          location: application.candidate.location,
          country: application.candidate.country,
          primaryCategoryCode: application.candidate.primaryCategory?.code ?? null,
          subCategoryCodes: resolveSubCategoryCodes(application.candidate.subCategoryIds, categories),
        },
        {
          title: application.job.title,
          description: application.job.description,
          location: application.job.location,
          requiredSkills: application.job.requiredSkills,
          requiredExperienceYears: application.job.requiredExperienceYears,
          categoryCode: application.job.jobCategory?.code ?? null,
          subCategoryCode: application.job.subCategory?.code ?? null,
        }
      );
      return {
        score: result.score,
        skillMatches: result.skillMatches,
        requiredSkills: result.requiredSkills,
        experienceYears: result.experienceYears,
        requiredExperienceYears: result.requiredExperienceYears,
        reasons: result.reasons,
        missingSkills: result.missingSkills,
      };
    })(),
  }));
  const serialisedSourced = sourcedCandidates.map((candidate) => ({
    id: candidate.id, source: candidate.source, sourceProfileUrl: candidate.sourceProfileUrl, name: candidate.name, headline: candidate.headline,
    location: candidate.location, skills: candidate.skills, experienceYears: candidate.experienceYears, status: candidate.status,
    matchingScore: candidate.matchingScore, notes: candidate.notes,
  }));
  return <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-24"><p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Espace consultant</p><div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><h1 className="font-serif text-5xl sm:text-6xl">Le recrutement au centre.</h1><p className="mt-5 max-w-2xl text-sm leading-7 text-white/50">Une vue opérationnelle des candidatures, des missions et des étapes de recrutement.</p></div><span className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/40">Connecté</span></div><ConsultantDashboard applications={serialised} /><SourcingQueue candidates={serialisedSourced} /></section>;
}

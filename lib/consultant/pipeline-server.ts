import "server-only";
import { prisma } from "@/lib/prisma";
import { matchCandidateToJob } from "@/lib/matching";
import { resolveSubCategoryCodes } from "@/lib/matching/taxonomy-codes";
import {
  projectMatchingExplanation,
  type ConsultantPipelineRow,
} from "./pipeline";

export type ConsultantPipelineData = {
  rows: ConsultantPipelineRow[];
  jobs: Array<{ id: string; title: string; companyName: string }>;
  sectors: Array<{ code: string; label: string }>;
  /** Vrai si la fenêtre bornée a pu tronquer des candidatures plus anciennes. */
  truncated: boolean;
};

const PIPELINE_WINDOW = 200;

function categoryLabelFr(name: unknown, code: string): string {
  if (name && typeof name === "object") {
    const fr = (name as Record<string, unknown>).fr;
    if (typeof fr === "string" && fr.trim()) return fr;
  }
  return code;
}

function skillList(value: unknown): string[] {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .slice(0, 24)
    : [];
}

/**
 * Chargement unique du pipeline consultant, partagé par la page principale
 * et la page candidatures (suppression de la duplication).
 *
 * Minimisation : aucun e-mail, téléphone, CV ni document candidat n'est
 * sélectionné ni sérialisé vers le client. Le nom n'est exposé qu'à un
 * consultant disposant de CANDIDATES_VIEW (contrôle fait par l'appelant
 * avant tout chargement). Le score et ses explications viennent du moteur
 * unifié existant, sans recalcul divergent ni envoi vers un fournisseur IA.
 */
export async function loadConsultantPipeline(): Promise<ConsultantPipelineData> {
  const [applications, categories] = await Promise.all([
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
            user: { select: { name: true } },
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
            jobCategory: { select: { code: true, name: true } },
            subCategory: { select: { code: true, name: true } },
            company: { select: { name: true } },
          },
        },
        presentations: { select: { id: true }, take: 1 },
      },
      orderBy: { updatedAt: "desc" },
      take: PIPELINE_WINDOW + 1,
    }),
    prisma.jobCategory.findMany({
      select: { id: true, code: true, name: true },
    }),
  ]);

  const truncated = applications.length > PIPELINE_WINDOW;
  const windowed = applications.slice(0, PIPELINE_WINDOW);

  const rows: ConsultantPipelineRow[] = windowed.map((application) => {
    const result = matchCandidateToJob(
      {
        headline: application.candidate.headline,
        bio: application.candidate.bio,
        skills: application.candidate.skills,
        experienceYears: application.candidate.experienceYears,
        location: application.candidate.location,
        country: application.candidate.country,
        primaryCategoryCode:
          application.candidate.primaryCategory?.code ?? null,
        subCategoryCodes: resolveSubCategoryCodes(
          application.candidate.subCategoryIds,
          categories,
        ),
      },
      {
        title: application.job.title,
        description: application.job.description,
        location: application.job.location,
        requiredSkills: application.job.requiredSkills,
        requiredExperienceYears: application.job.requiredExperienceYears,
        categoryCode: application.job.jobCategory?.code ?? null,
        subCategoryCode: application.job.subCategory?.code ?? null,
      },
    );
    return {
      id: application.id,
      status: application.status,
      createdAt: application.createdAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
      presented: application.presentations.length > 0,
      candidate: {
        id: application.candidate.id,
        name: application.candidate.user.name,
        headline: application.candidate.headline,
        location: application.candidate.location,
        skills: skillList(application.candidate.skills),
        experienceYears: application.candidate.experienceYears,
      },
      job: {
        id: application.job.id,
        title: application.job.title,
        companyName: application.job.company.name,
        categoryCode: application.job.jobCategory?.code ?? null,
        categoryLabel: application.job.jobCategory
          ? categoryLabelFr(
              application.job.jobCategory.name,
              application.job.jobCategory.code,
            )
          : null,
        subCategoryCode: application.job.subCategory?.code ?? null,
        subCategoryLabel: application.job.subCategory
          ? categoryLabelFr(
              application.job.subCategory.name,
              application.job.subCategory.code,
            )
          : null,
      },
      matching: projectMatchingExplanation({
        score: result.score,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        experienceYears: result.experienceYears,
        requiredExperienceYears: result.requiredExperienceYears,
        criteriaCoverage: result.criteriaCoverage,
        absentCriteria: result.absentCriteria,
        criteriaDetails: result.criteriaDetails,
        reasons: result.reasons,
      }),
    };
  });

  const jobsById = new Map<string, ConsultantPipelineData["jobs"][number]>();
  const sectorsByCode = new Map<string, string>();
  for (const row of rows) {
    if (!jobsById.has(row.job.id)) {
      jobsById.set(row.job.id, {
        id: row.job.id,
        title: row.job.title,
        companyName: row.job.companyName,
      });
    }
    if (row.job.categoryCode) {
      sectorsByCode.set(
        row.job.categoryCode,
        row.job.categoryLabel ?? row.job.categoryCode,
      );
    }
    if (row.job.subCategoryCode) {
      sectorsByCode.set(
        row.job.subCategoryCode,
        row.job.subCategoryLabel ?? row.job.subCategoryCode,
      );
    }
  }

  return {
    rows,
    jobs: [...jobsById.values()].sort((a, b) =>
      a.title.localeCompare(b.title, "fr"),
    ),
    sectors: [...sectorsByCode.entries()]
      .map(([code, label]) => ({ code, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "fr")),
    truncated,
  };
}

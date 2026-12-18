"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireConsultantPermission } from "@/lib/consultant-access";
import { isSourcingTransitionAllowed } from "@/lib/consultant/pipeline";
import { matchCandidateToJob } from "@/lib/matching";

const sourceSchema = z.object({
  source: z.string().trim().min(2).max(80),
  sourceProfileUrl: z.string().trim().url().max(500).optional().or(z.literal("")),
  name: z.string().trim().max(160).optional(),
  headline: z.string().trim().max(200).optional(),
  location: z.string().trim().max(160).optional(),
  skills: z.string().trim().max(2000).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  notes: z.string().trim().max(3000).optional(),
});

function optionalText(value: FormDataEntryValue | null) {
  const result = String(value ?? "").trim();
  return result || undefined;
}

function parseSkills(value?: string) {
  if (!value) return [];
  return value.split(",").map((skill) => skill.trim().toLowerCase()).filter(Boolean).slice(0, 40);
}

/**
 * File de sourcing du consultant : permission SOURCING exigée (alignée sur
 * `/api/sourcing/candidate-actions`), profils strictement limités à ceux
 * créés par le consultant connecté, transitions fermées et gardes de
 * consentement identiques au service existant. Aucun contact automatique.
 */
export async function createSourcedCandidate(formData: FormData) {
  const access = await requireConsultantPermission("SOURCING");
  const parsed = sourceSchema.safeParse({
    source: optionalText(formData.get("source")),
    sourceProfileUrl: optionalText(formData.get("sourceProfileUrl")),
    name: optionalText(formData.get("name")),
    headline: optionalText(formData.get("headline")),
    location: optionalText(formData.get("location")),
    skills: optionalText(formData.get("skills")),
    experienceYears: optionalText(formData.get("experienceYears")),
    notes: optionalText(formData.get("notes")),
  });
  if (!parsed.success) throw new Error("Les informations du profil sourcé sont invalides.");

  await prisma.$transaction(async (tx) => {
    const created = await tx.sourcedCandidate.create({
      data: {
        source: parsed.data.source,
        sourceProfileUrl: parsed.data.sourceProfileUrl || undefined,
        name: parsed.data.name,
        headline: parsed.data.headline,
        location: parsed.data.location,
        skills: parseSkills(parsed.data.skills),
        experienceYears: parsed.data.experienceYears,
        notes: parsed.data.notes,
        createdByUserId: access.userId,
      },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: access.userId,
        actorRole: "CONSULTANT",
        action: "CONSULTANT_SOURCED_CANDIDATE_CREATED",
        targetType: "SOURCED_CANDIDATE",
        targetId: created.id,
        details: { source: parsed.data.source },
      },
    });
  });
  revalidatePath("/espace/consultant");
  revalidatePath("/espace/consultant/sourcing");
}

async function runSourcedCandidateMatching(id: string) {
  const candidate = await prisma.sourcedCandidate.findUnique({ where: { id } });
  if (!candidate) throw new Error("Profil sourcé introuvable.");

  const jobs = await prisma.job.findMany({
    where: { status: "OPEN" },
    select: { id: true, title: true, description: true, location: true, requiredSkills: true, requiredExperienceYears: true, jobCategory: { select: { code: true } }, subCategory: { select: { code: true } }, company: { select: { id: true, name: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  const ranked = jobs.map((job) => {
    const matching = matchCandidateToJob(
      { headline: candidate.headline, bio: candidate.notes, skills: candidate.skills, experienceYears: candidate.experienceYears, location: candidate.location },
      {
        title: job.title,
        description: job.description,
        location: job.location,
        requiredSkills: job.requiredSkills,
        requiredExperienceYears: job.requiredExperienceYears,
        categoryCode: job.jobCategory?.code ?? null,
        subCategoryCode: job.subCategory?.code ?? null,
      },
    );
    return { jobId: job.id, title: job.title, companyId: job.company.id, companyName: job.company.name, ...matching };
  }).sort((a, b) => b.score - a.score);

  const best = ranked[0];
  return {
    matchingScore: best?.score ?? null,
    matchingDetails: best ? { bestMatch: best, topMatches: ranked.slice(0, 5) } : { bestMatch: null, topMatches: [] },
  };
}

export async function updateSourcedCandidateStatus(id: string, status: "REVIEWING" | "MATCHED" | "VALIDATED" | "CONTACTED" | "REJECTED") {
  const access = await requireConsultantPermission("SOURCING");
  if (!id || id.length > 128) throw new Error("Profil sourcé introuvable.");

  const existing = await prisma.sourcedCandidate.findUnique({
    where: { id },
    select: { id: true, createdByUserId: true, status: true, source: true, consentStatus: true },
  });
  if (!existing || existing.createdByUserId !== access.userId) {
    throw new Error("Profil sourcé introuvable.");
  }
  if (!isSourcingTransitionAllowed(existing.status, status)) {
    throw new Error("Transition de sourcing non autorisée depuis cette étape.");
  }
  // Mêmes gardes de consentement que le service de sourcing existant :
  // jamais de validation/contact sans consentement, jamais d'exploitation
  // d'un CV déposé sans autorisation.
  if (existing.source === "PLATFORM_CV_INTAKE" && existing.consentStatus !== "AUTHORIZED") {
    throw new Error("Autorisation d'exploitation non validée. Action de sourcing refusée.");
  }
  if ((status === "VALIDATED" || status === "CONTACTED") && existing.consentStatus === "NOT_CONSENTED") {
    throw new Error("Signal public sans consentement : validation et contact refusés.");
  }

  const matching = status === "MATCHED" ? await runSourcedCandidateMatching(id) : null;

  await prisma.$transaction(async (tx) => {
    const updated = await tx.sourcedCandidate.updateMany({
      where: { id, createdByUserId: access.userId, status: existing.status },
      data: { status, ...(matching ?? {}) },
    });
    if (updated.count !== 1) {
      throw new Error("Ce profil vient d'être modifié : actualisez la vue avant d'agir.");
    }
    await tx.auditLog.create({
      data: {
        actorUserId: access.userId,
        actorRole: "CONSULTANT",
        action: "CONSULTANT_SOURCED_CANDIDATE_STATUS",
        targetType: "SOURCED_CANDIDATE",
        targetId: id,
        details: { fromStatus: existing.status, toStatus: status },
      },
    });
  });
  revalidatePath("/espace/consultant");
  revalidatePath("/espace/consultant/sourcing");
}

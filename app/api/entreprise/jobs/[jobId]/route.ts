import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isCompanyManager, requireCompanyAccess } from "@/lib/company-access";
import { resolveTaxonomyCodes } from "@/lib/taxonomy/resolve";

const jobSchema = z.object({
  title: z.string().trim().min(2).max(160),
  location: z.string().trim().max(160).optional(),
  description: z.string().trim().max(10000).optional(),
  missionType: z.string().trim().max(100).optional(),
  requiredSkills: z.union([z.string(), z.array(z.string())]).optional(),
  requiredExperienceYears: z.coerce.number().int().min(0).max(60).optional(),
  status: z.enum(["DRAFT", "OPEN", "PAUSED", "CLOSED", "ARCHIVED"]),
  jobCategoryCode: z.string().trim().nullable().optional(),
  subCategoryCode: z.string().trim().nullable().optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const existing = await prisma.job.findUnique({ where: { id: jobId }, select: { companyId: true } });
    if (!existing) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    const access = await requireCompanyAccess(existing.companyId);
    const job = await prisma.job.findFirst({
      where: { id: jobId, companyId: access.companyId },
      select: {
        id: true,
        companyId: true,
        title: true,
        location: true,
        description: true,
        requiredSkills: true,
        requiredExperienceYears: true,
        attachmentName: true,
        attachmentMimeType: true,
        status: true,
        missionType: true,
        createdAt: true,
        updatedAt: true,
        jobCategory: { select: { code: true, name: true } },
        subCategory: { select: { code: true, name: true } },
        applications: {
          where: { presentations: { some: { companyId: access.companyId } } },
          select: {
            id: true,
            status: true,
            notes: true,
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
                user: { select: { name: true, email: true } },
                documents: { select: { id: true, name: true, type: true } },
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        },
        history: {
          select: {
            id: true,
            action: true,
            fromStatus: true,
            toStatus: true,
            createdAt: true,
            actor: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!job) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    const { jobCategory, subCategory, ...jobRest } = job;
    return NextResponse.json({ ...jobRest, categoryCode: jobCategory?.code ?? null, categoryName: jobCategory?.name ?? null, subCategoryCode: subCategory?.code ?? null, subCategoryName: subCategory?.name ?? null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Accès refusé" }, { status: 403 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const existing = await prisma.job.findUnique({
      where: { id: jobId },
      select: { companyId: true, status: true, jobCategoryId: true, subCategoryId: true },
    });
    if (!existing) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    const access = await requireCompanyAccess(existing.companyId);
    const parsed = jobSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Données d'offre invalides" }, { status: 400 });

    const taxonomyProvided = parsed.data.jobCategoryCode !== undefined || parsed.data.subCategoryCode !== undefined;
    let taxonomyIds: { jobCategoryId: string | null; subCategoryId: string | null } | null = null;
    if (taxonomyProvided) {
      // Si seul le sous-code change, le secteur effectif est celui déjà persisté.
      let sectorCode = parsed.data.jobCategoryCode?.trim() || null;
      if (!sectorCode && parsed.data.subCategoryCode && existing.jobCategoryId) {
        sectorCode = (await prisma.jobCategory.findUnique({
          where: { id: existing.jobCategoryId },
          select: { code: true },
        }))?.code ?? null;
      }
      const taxonomy = await resolveTaxonomyCodes(
        sectorCode,
        parsed.data.subCategoryCode ? [parsed.data.subCategoryCode.trim()] : [],
      );
      if (!taxonomy.ok) return NextResponse.json({ error: taxonomy.error }, { status: 400 });
      taxonomyIds = {
        jobCategoryId: taxonomy.value.primaryCategoryId,
        subCategoryId: taxonomy.value.subCategoryIds[0] ?? null,
      };
    }

    const skills = typeof parsed.data.requiredSkills === "string"
      ? parsed.data.requiredSkills.split(",").map((s) => s.trim()).filter(Boolean)
      : parsed.data.requiredSkills ?? undefined;

    const job = await prisma.$transaction(async (tx) => {
      const updated = await tx.job.update({
        where: { id: jobId },
        data: {
          title: parsed.data.title,
          location: parsed.data.location || null,
          description: parsed.data.description || null,
          missionType: parsed.data.missionType || null,
          ...(skills !== undefined ? { requiredSkills: skills } : {}),
          ...(parsed.data.requiredExperienceYears !== undefined ? { requiredExperienceYears: parsed.data.requiredExperienceYears } : {}),
          ...(taxonomyIds ? { jobCategoryId: taxonomyIds.jobCategoryId, subCategoryId: taxonomyIds.subCategoryId } : {}),
          status: parsed.data.status,
        },
        include: {
          jobCategory: { select: { code: true, name: true } },
          subCategory: { select: { code: true, name: true } },
        },
      });
      if (updated.status !== existing.status) {
        await tx.recruitmentHistory.create({
          data: {
            jobId,
            actorUserId: access.userId,
            action: "JOB_STATUS_CHANGED",
            fromStatus: existing.status,
            toStatus: updated.status,
          },
        });
      } else {
        await tx.recruitmentHistory.create({ data: { jobId, actorUserId: access.userId, action: "JOB_UPDATED" } });
      }
      return updated;
    });

    const { jobCategoryId: _jobCategoryId, subCategoryId: _subCategoryId, jobCategory, subCategory, ...jobRest } = job;
    return NextResponse.json({ ...jobRest, categoryCode: jobCategory?.code ?? null, categoryName: jobCategory?.name ?? null, subCategoryCode: subCategory?.code ?? null, subCategoryName: subCategory?.name ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de modifier l'offre";
    const isAccessError = message.toLowerCase().includes("acc") || message.toLowerCase().includes("refus");
    return NextResponse.json({ error: message }, { status: isAccessError ? 403 : 400 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params;
    const existing = await prisma.job.findUnique({ where: { id: jobId }, select: { companyId: true, status: true } });
    if (!existing) return NextResponse.json({ error: "Offre introuvable" }, { status: 404 });
    const access = await requireCompanyAccess(existing.companyId);
    if (!isCompanyManager(access.memberRole)) return NextResponse.json({ error: "Droits insuffisants" }, { status: 403 });

    await prisma.job.update({ where: { id: jobId }, data: { status: "ARCHIVED" } });
    await prisma.recruitmentHistory.create({
      data: {
        jobId,
        actorUserId: access.userId,
        action: "JOB_ARCHIVED",
        fromStatus: existing.status,
        toStatus: "ARCHIVED",
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Impossible d'archiver l'offre" }, { status: 403 });
  }
}

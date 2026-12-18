import { prisma } from "@/lib/prisma";
import { isIdentityUnlocked } from "@/lib/mission-lock";
import { taxonomyCodesForIds } from "@/lib/taxonomy/resolve";
import {
  companyDecisionContent,
  decisionContent,
  notifyUserAsync,
  type NotificationCategory,
  type NotificationContent,
} from "@/lib/notifications/service";
import {
  projectCompanyApplicationDetail,
  validateApplicationDecision,
  type CompanyApplicationDetail,
} from "./application-pipeline";

/**
 * Service unique de décision entreprise sur une candidature présentée.
 * Utilisé par l'API PATCH et par la server action du dashboard/offre :
 * même isolation, mêmes transitions, même audit, mêmes notifications.
 * L'appelant a déjà vérifié l'appartenance (requireCompanyAccess) ; ce
 * service revérifie en base, fail-closed, que l'offre appartient à
 * l'entreprise ET que la candidature lui a été présentée.
 */

export class CompanyApplicationError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "CompanyApplicationError";
  }
}

type NotifyFn = (
  userId: string,
  category: NotificationCategory,
  content: NotificationContent,
  options?: { dedupeKey?: string },
) => void;

const applicationSelect = {
  id: true,
  status: true,
  notes: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  job: {
    select: {
      id: true,
      title: true,
      location: true,
      status: true,
      missionType: true,
      requiredSkills: true,
      requiredExperienceYears: true,
      description: true,
      jobCategory: { select: { code: true } },
      subCategory: { select: { code: true } },
    },
  },
  candidate: {
    select: {
      headline: true,
      bio: true,
      location: true,
      country: true,
      skills: true,
      experienceYears: true,
      phone: true,
      phonePrefix: true,
      subCategoryIds: true,
      primaryCategory: { select: { code: true } },
      user: { select: { name: true, email: true } },
      documents: { select: { id: true, name: true, type: true } },
    },
  },
  presentations: {
    orderBy: { presentedAt: "desc" },
    take: 1,
    select: {
      id: true,
      state: true,
      financialConditionStatus: true,
      presentedAt: true,
      candidateAlias: true,
    },
  },
  history: {
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      action: true,
      fromStatus: true,
      toStatus: true,
      details: true,
      createdAt: true,
    },
  },
} as const;

async function findPresentedApplication(applicationId: string, companyId: string) {
  return prisma.application.findFirst({
    where: {
      id: applicationId,
      job: { companyId },
      presentations: { some: { companyId } },
    },
    select: {
      ...applicationSelect,
      presentations: { ...applicationSelect.presentations, where: { companyId } },
    },
  });
}

async function toDetail(
  application: NonNullable<Awaited<ReturnType<typeof findPresentedApplication>>>,
): Promise<CompanyApplicationDetail> {
  const presentation = application.presentations[0];
  const unlocked = isIdentityUnlocked(presentation.state, presentation.financialConditionStatus);
  return projectCompanyApplicationDetail(
    {
      id: application.id,
      status: application.status,
      notes: application.notes,
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
      job: {
        id: application.job.id,
        title: application.job.title,
        location: application.job.location,
        status: application.job.status,
        missionType: application.job.missionType,
        requiredSkills: application.job.requiredSkills,
        requiredExperienceYears: application.job.requiredExperienceYears,
        description: application.job.description,
        categoryCode: application.job.jobCategory?.code ?? null,
        subCategoryCode: application.job.subCategory?.code ?? null,
      },
      candidate: {
        headline: application.candidate.headline,
        bio: application.candidate.bio,
        location: application.candidate.location,
        country: application.candidate.country,
        skills: application.candidate.skills,
        experienceYears: application.candidate.experienceYears,
        primaryCategoryCode: application.candidate.primaryCategory?.code ?? null,
        // subCategoryIds contient des IDs internes : résolus en codes côté
        // serveur, jamais exposés tels quels.
        subCategoryCodes: await taxonomyCodesForIds(
          Array.isArray(application.candidate.subCategoryIds)
            ? application.candidate.subCategoryIds.filter(
                (value): value is string => typeof value === "string",
              )
            : [],
        ),
        name: application.candidate.user.name,
        email: application.candidate.user.email,
        phone: application.candidate.phone,
        phonePrefix: application.candidate.phonePrefix,
        documents: application.candidate.documents,
      },
      presentation,
      history: application.history,
    },
    unlocked,
  );
}

/** Détail anonymisé, ou null si autre entreprise / non présentée (fail-closed). */
export async function loadCompanyApplicationDetail(
  applicationId: string,
  companyId: string,
): Promise<CompanyApplicationDetail | null> {
  const application = await findPresentedApplication(applicationId, companyId);
  if (!application || application.presentations.length === 0) return null;
  return toDetail(application);
}

export async function applyCompanyApplicationDecision(input: {
  applicationId: string;
  companyId: string;
  actorUserId: string;
  status: string;
  notes?: string | null;
  rejectionReason?: string | null;
  notify?: NotifyFn;
}): Promise<{ id: string; status: string; notes: string | null; updatedAt: Date; statusChanged: boolean }> {
  const existing = await findPresentedApplication(input.applicationId, input.companyId);
  if (!existing || existing.presentations.length === 0) {
    throw new CompanyApplicationError(
      "Candidature introuvable ou non présentée à cette entreprise.",
      404,
    );
  }

  const validation = validateApplicationDecision({
    from: existing.status,
    to: input.status,
    rejectionReason: input.rejectionReason,
  });
  if (!validation.ok) {
    throw new CompanyApplicationError(
      validation.message,
      validation.code === "INVALID_TRANSITION" ? 409 : 400,
    );
  }

  const notes = input.notes === undefined ? undefined : input.notes?.trim().slice(0, 5000) || null;
  const updated = await prisma.$transaction(async (tx) => {
    // Garde optimiste : si le statut a changé entre lecture et écriture, on refuse.
    const result = await tx.application.updateMany({
      where: { id: input.applicationId, status: existing.status, job: { companyId: input.companyId } },
      data: {
        status: input.status as typeof existing.status,
        ...(notes !== undefined ? { notes } : {}),
      },
    });
    if (result.count !== 1) {
      throw new CompanyApplicationError(
        "La candidature a été modifiée entre-temps : rechargez le dossier avant de décider.",
        409,
      );
    }
    await tx.recruitmentHistory.create({
      data: {
        applicationId: input.applicationId,
        jobId: existing.job.id,
        actorUserId: input.actorUserId,
        action: validation.statusChanged ? "APPLICATION_STATUS_CHANGED" : "APPLICATION_UPDATED",
        fromStatus: existing.status,
        toStatus: input.status,
        details: {
          ...(input.status === "REJECTED" && validation.statusChanged
            ? { rejectionReason: input.rejectionReason }
            : {}),
          ...(notes !== undefined ? { notesUpdated: true } : {}),
          source: "entreprise-pipeline",
        },
      },
    });
    return tx.application.findUniqueOrThrow({
      where: { id: input.applicationId },
      select: { id: true, status: true, notes: true, updatedAt: true },
    });
  });

  if (validation.statusChanged) {
    const notify = input.notify ?? notifyUserAsync;
    const dedupeBase = `decision:${input.applicationId}:${input.status}:${updated.updatedAt.toISOString()}`;
    const candidateContent = decisionContent(existing.job.title, input.status);
    if (candidateContent) {
      notify(existing.userId, "decision", candidateContent, { dedupeKey: dedupeBase });
    }
    const companyContent = companyDecisionContent(existing.job.title, input.status);
    if (companyContent) {
      const members = await prisma.companyMember.findMany({
        where: { companyId: input.companyId, user: { status: "ACTIVE" } },
        select: { userId: true },
        orderBy: { createdAt: "asc" },
        take: 5,
      });
      for (const member of members) {
        notify(member.userId, "decision", companyContent, {
          dedupeKey: `${dedupeBase}:company:${member.userId}`,
        });
      }
    }
  }

  return { ...updated, statusChanged: validation.statusChanged };
}

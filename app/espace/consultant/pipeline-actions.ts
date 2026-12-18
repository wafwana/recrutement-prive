"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireConsultantPermission } from "@/lib/consultant-access";
import {
  CONSULTANT_APPLICATION_STATUSES,
  isConsultantTransitionAllowed,
} from "@/lib/consultant/pipeline";
import {
  decisionContent,
  notifyUserAsync,
} from "@/lib/notifications/service";

const inputSchema = z.object({
  applicationId: z.string().trim().min(1).max(128),
  toStatus: z.enum(CONSULTANT_APPLICATION_STATUSES),
  expectedUpdatedAt: z.string().trim().min(1).max(64),
});

/**
 * Qualification d'une candidature par le consultant (CANDIDATES_MANAGE).
 *
 * Garde-fous fail-closed, revérifiés côté serveur à chaque appel :
 * rôle/statut en base, permission métier, transition en liste fermée,
 * candidature non présentée (la présentation et son suivi restent
 * OWNER/entreprise), anti-course sur statut + horodatage attendus.
 * Aucune proposition/présentation n'est créée ici (actions #327
 * inchangées), aucun refus ni recrutement, aucune coordonnée échangée.
 * Traçabilité : RecruitmentHistory + AuditLog dans la même transaction ;
 * notification candidat via le service existant, sans identité entreprise.
 */
export async function updateConsultantApplicationStatus(
  applicationId: string,
  toStatus: string,
  expectedUpdatedAt: string,
): Promise<{ ok: true; status: string }> {
  const access = await requireConsultantPermission("CANDIDATES_MANAGE");
  const parsed = inputSchema.safeParse({
    applicationId,
    toStatus,
    expectedUpdatedAt,
  });
  if (!parsed.success) throw new Error("Demande de qualification invalide.");
  const expectedDate = new Date(parsed.data.expectedUpdatedAt);
  if (Number.isNaN(expectedDate.getTime())) {
    throw new Error("Demande de qualification invalide.");
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const application = await tx.application.findUnique({
      where: { id: parsed.data.applicationId },
      select: {
        id: true,
        jobId: true,
        userId: true,
        status: true,
        updatedAt: true,
        job: { select: { title: true } },
        presentations: { select: { id: true }, take: 1 },
      },
    });
    if (!application) throw new Error("Candidature introuvable.");
    const presented = application.presentations.length > 0;
    if (presented) {
      throw new Error(
        "Candidature déjà présentée : son statut est piloté côté OWNER/entreprise.",
      );
    }
    if (
      !isConsultantTransitionAllowed(
        application.status,
        parsed.data.toStatus,
        presented,
      )
    ) {
      throw new Error("Transition de qualification non autorisée.");
    }
    if (application.updatedAt.getTime() !== expectedDate.getTime()) {
      throw new Error(
        "Cette candidature vient d'être modifiée : actualisez la vue avant d'agir.",
      );
    }

    const updated = await tx.application.updateMany({
      where: {
        id: application.id,
        status: application.status,
        updatedAt: application.updatedAt,
        presentations: { none: {} },
      },
      data: { status: parsed.data.toStatus },
    });
    if (updated.count !== 1) {
      throw new Error(
        "Cette candidature vient d'être modifiée : actualisez la vue avant d'agir.",
      );
    }
    const fresh = await tx.application.findUnique({
      where: { id: application.id },
      select: { updatedAt: true },
    });

    await tx.recruitmentHistory.create({
      data: {
        applicationId: application.id,
        jobId: application.jobId,
        actorUserId: access.userId,
        action: "CONSULTANT_APPLICATION_QUALIFIED",
        fromStatus: application.status,
        toStatus: parsed.data.toStatus,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: access.userId,
        actorRole: "CONSULTANT",
        action: "CONSULTANT_APPLICATION_QUALIFIED",
        targetType: "APPLICATION",
        targetId: application.id,
        details: {
          fromStatus: application.status,
          toStatus: parsed.data.toStatus,
          jobId: application.jobId,
        },
      },
    });

    return {
      status: parsed.data.toStatus,
      candidateUserId: application.userId,
      jobTitle: application.job.title,
      updatedAt: fresh?.updatedAt ?? new Date(),
    };
  });

  const content = decisionContent(outcome.jobTitle, outcome.status);
  if (content) {
    notifyUserAsync(outcome.candidateUserId, "decision", content, {
      dedupeKey: `decision:${parsed.data.applicationId}:${outcome.status}:${outcome.updatedAt.toISOString()}`,
    });
  }

  revalidatePath("/espace/consultant");
  revalidatePath("/espace/consultant/candidatures");
  return { ok: true, status: outcome.status };
}

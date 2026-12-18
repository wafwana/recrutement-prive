import { prisma } from "@/lib/prisma";
import { notifyPresentationCreatedAsync } from "@/lib/notifications/service";

const IDENTIFYING_FIELDS = ["name", "email", "phone", "phonePrefix", "documents"] as const;

export type MissionPresentationView = {
  id: string;
  missionId: string;
  applicationId: string;
  state: string;
  financialConditionStatus: string;
  presentedAt: Date;
  candidate: {
    headline: string | null;
    bio: string | null;
    location: string | null;
    country: string | null;
    skills: unknown;
    experienceYears: number | null;
  };
  unlocked: boolean;
  identifyingFields: typeof IDENTIFYING_FIELDS | null;
};

export function isIdentityUnlocked(state: string, financialConditionStatus: string) {
  return state === "IDENTITE_DEBLOQUEE" && financialConditionStatus === "CONFIRMED";
}

export function canDiscloseMissionIdentity(input: {
  state: string;
  financialConditionStatus: string;
  anonymousMessagingEnabled: boolean;
  candidateConsent: boolean;
}) {
  return input.candidateConsent
    && input.anonymousMessagingEnabled
    && input.state === "PAIEMENT_OU_CONDITION_CONFIRME"
    && input.financialConditionStatus === "CONFIRMED";
}

export async function getCompanyMissionPresentation(presentationId: string, companyId: string) {
  const presentation = await prisma.missionPresentation.findFirst({
    where: { id: presentationId, companyId },
    include: {
      mission: { select: { id: true, companyId: true, status: true, financialCondition: true, financialConditionStatus: true } },
      candidate: {
        select: {
          id: true,
          headline: true,
          bio: true,
          location: true,
          country: true,
          phonePrefix: true,
          phone: true,
          skills: true,
          experienceYears: true,
          user: { select: { name: true, email: true } },
          documents: { select: { id: true, name: true, type: true, createdAt: true } },
        },
      },
    },
  });

  if (!presentation || presentation.mission.companyId !== companyId) {
    throw new Error("Présentation inaccessible");
  }

  const unlocked = isIdentityUnlocked(presentation.state, presentation.financialConditionStatus);

  return {
    presentation,
    view: {
      id: presentation.id,
      missionId: presentation.missionId,
      applicationId: presentation.applicationId,
      state: presentation.state,
      financialConditionStatus: presentation.financialConditionStatus,
      presentedAt: presentation.presentedAt,
      candidate: {
        headline: presentation.candidate.headline,
        bio: presentation.candidate.bio,
        location: presentation.candidate.location,
        country: presentation.candidate.country,
        skills: presentation.candidate.skills,
        experienceYears: presentation.candidate.experienceYears,
      },
      unlocked,
      identifyingFields: unlocked ? IDENTIFYING_FIELDS : null,
      ...(unlocked
        ? {
            candidateIdentity: {
              name: presentation.candidate.user.name,
              email: presentation.candidate.user.email,
              phone: presentation.candidate.phone,
              phonePrefix: presentation.candidate.phonePrefix,
              documents: presentation.candidate.documents,
            },
          }
        : {}),
    } as MissionPresentationView & Record<string, unknown>,
  };
}

export async function createMissionPresentation(input: {
  missionId: string;
  applicationId: string;
  candidateId: string;
  companyId: string;
  actorUserId: string;
}) {
  const [mission, application] = await Promise.all([
    prisma.job.findUnique({ where: { id: input.missionId }, select: { id: true, companyId: true, status: true, financialConditionStatus: true } }),
    prisma.application.findUnique({ where: { id: input.applicationId }, select: { id: true, jobId: true, candidateId: true } }),
  ]);

  if (!mission || mission.companyId !== input.companyId || mission.status !== "OPEN") {
    throw new Error("Mission active et autorisée requise");
  }
  if (!application || application.jobId !== input.missionId || application.candidateId !== input.candidateId) {
    throw new Error("Candidature incohérente avec la mission");
  }

  const presentation = await prisma.$transaction(async (tx) => {
    const presentation = await tx.missionPresentation.create({
      data: {
        missionId: input.missionId,
        applicationId: input.applicationId,
        candidateId: input.candidateId,
        companyId: input.companyId,
        state: "CANDIDAT_ANONYME",
        financialConditionStatus: mission.financialConditionStatus,
        securityDetails: { createdByUserId: input.actorUserId, source: "RECRUTEMENT_PRIVE_PRESENTATION" },
      },
    });

    await tx.recruitmentHistory.create({
      data: {
        applicationId: input.applicationId,
        jobId: input.missionId,
        actorUserId: input.actorUserId,
        action: "CANDIDAT_PRESENTE_ANONYME",
        toStatus: "CANDIDAT_ANONYME",
        details: { presentationId: presentation.id, companyId: input.companyId },
      },
    });

    return presentation;
  });
  notifyPresentationCreatedAsync(presentation.id);
  return presentation;
}

export async function confirmMissionFinancialCondition(presentationId: string, actorUserId: string) {
  return prisma.$transaction(async (tx) => {
    const presentation = await tx.missionPresentation.findUnique({ where: { id: presentationId } });
    if (!presentation) throw new Error("Présentation introuvable");
    if (presentation.state === "IDENTITE_DEBLOQUEE" || presentation.state === "MISSION_TERMINEE") return presentation;

    const updated = await tx.missionPresentation.update({
      where: { id: presentationId },
      data: {
        financialConditionStatus: "CONFIRMED",
        state: "PAIEMENT_OU_CONDITION_CONFIRME",
        conditionConfirmedAt: new Date(),
        securityDetails: { ...(presentation.securityDetails as object | null ?? {}), confirmedByUserId: actorUserId },
      },
    });

    await tx.recruitmentHistory.create({
      data: {
        applicationId: presentation.applicationId,
        jobId: presentation.missionId,
        actorUserId,
        action: "CONDITION_FINANCIERE_CONFIRMEE",
        fromStatus: presentation.state,
        toStatus: "PAIEMENT_OU_CONDITION_CONFIRME",
        details: { presentationId },
      },
    });

    return updated;
  });
}

export async function unlockMissionPresentation(presentationId: string, actorUserId: string) {
  return prisma.$transaction(async (tx) => {
    const presentation = await tx.missionPresentation.findUnique({ where: { id: presentationId } });
    if (!presentation) throw new Error("Présentation introuvable");
    if (presentation.financialConditionStatus !== "CONFIRMED") {
      throw new Error("Condition financière non confirmée côté serveur");
    }
    if (presentation.state !== "PAIEMENT_OU_CONDITION_CONFIRME") {
      throw new Error("État de présentation incompatible avec le déblocage");
    }
    if (!presentation.candidateUserId) {
      throw new Error("Consentement explicite du candidat requis pour la divulgation");
    }

    const consentRequest = await tx.anonymousDisclosureRequest.findFirst({
      where: {
        presentationId,
        requestedByUserId: presentation.candidateUserId,
        status: "PENDING",
      },
      select: { id: true },
    });
    if (!consentRequest) {
      throw new Error("Consentement explicite du candidat requis pour la divulgation");
    }

    const consentClaim = await tx.anonymousDisclosureRequest.updateMany({
      where: { id: consentRequest.id, status: "PENDING" },
      data: { status: "APPROVED", decidedByUserId: actorUserId, decidedAt: new Date() },
    });
    if (consentClaim.count !== 1) {
      throw new Error("Demande de consentement déjà traitée");
    }

    const now = new Date();
    const unlock = await tx.missionPresentation.updateMany({
      where: {
        id: presentationId,
        state: "PAIEMENT_OU_CONDITION_CONFIRME",
        financialConditionStatus: "CONFIRMED",
        anonymousMessagingEnabled: true,
        candidateUserId: presentation.candidateUserId,
      },
      data: { state: "IDENTITE_DEBLOQUEE", unlockedAt: now, anonymousMessagingEnabled: false },
    });
    if (unlock.count !== 1) {
      throw new Error("État ou condition financière modifié pendant le déblocage");
    }

    const updated = await tx.missionPresentation.findUnique({ where: { id: presentationId } });
    if (!updated) throw new Error("Présentation introuvable après déblocage");

    await tx.conversation.updateMany({
      where: { presentationId, mode: "TRUST_ANONYMOUS", status: "ACTIVE" },
      data: { status: "CLOSED" },
    });

    await tx.recruitmentHistory.create({
      data: {
        applicationId: presentation.applicationId,
        jobId: presentation.missionId,
        actorUserId,
        action: "IDENTITE_CANDIDAT_DEBLOQUEE",
        fromStatus: presentation.state,
        toStatus: "IDENTITE_DEBLOQUEE",
        details: { presentationId },
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "OWNER",
        action: "TRUST_IDENTITY_DISCLOSURE_APPROVED",
        targetType: "MISSION_PRESENTATION",
        targetId: presentationId,
        details: { requestId: consentRequest.id, candidateConsent: true, consentedByUserId: presentation.candidateUserId },
      },
    });

    return updated;
  });
}

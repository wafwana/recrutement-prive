import { prisma } from "@/lib/prisma";
import { aggregateAvailabilityPossibilities } from "./foundations";
import { companyAvailabilityPossibilities, getOwnTrainerProfile, type FoundationsActor } from "./foundations-server";
import { rankTrainersForMission, type MatchingMission, type TrainerMatch } from "./matching";
import type { FormationAssistantScope, FormationAssistantSnapshot } from "./assistant";
import { listTrainingRecords } from "./request-store";

// Chargement serveur du matching et des snapshots assistant Pôle 3.
// Réutilise les fondations #466 : anonymisation, possibilités agrégées,
// acteur revérifié en base. Aucune identité, aucun calendrier privé, aucun
// contenu de justificatif ne sort d'ici : compteurs et codes uniquement.

export type MatchingMissionRow = {
  id: string; companyId: string; requestRecordId: string | null;
  family: string; format: string; modality: string; objectives: string; status: string;
};

export const matchingMissionSelect = {
  id: true, companyId: true, requestRecordId: true, family: true,
  format: true, modality: true, objectives: true, status: true,
} as const;

// Zones/langues uniquement si la demande entreprise d'origine (#464) les
// précise explicitement ; sinon absentes = critère non évalué, jamais deviné.
async function missionMatchingInput(mission: MatchingMissionRow): Promise<MatchingMission> {
  let zones: string | null = null;
  let languages: string | null = null;
  if (mission.requestRecordId) {
    const record = (await listTrainingRecords()).find((r) => r.id === mission.requestRecordId);
    if (typeof record?.payload.zones === "string" && record.payload.zones.trim()) zones = record.payload.zones;
    if (typeof record?.payload.languages === "string" && record.payload.languages.trim()) languages = record.payload.languages;
  }
  return {
    family: mission.family, format: mission.format, modality: mission.modality,
    objectives: mission.objectives, zones, languages,
  };
}

// Classement complet pour une mission : profils lus sans identité (aucun
// champ user), justificatifs en compteur accepté, disponibilité en jours
// agrégés sur 30 jours via aggregateAvailabilityPossibilities par profil.
export async function loadTrainerMatches(mission: MatchingMissionRow): Promise<TrainerMatch[]> {
  const from = new Date();
  const until = new Date(from.getTime() + 30 * 24 * 3600 * 1000);
  const [profiles, slots] = await Promise.all([
    prisma.trainerProfile.findMany({
      select: {
        id: true, displayCode: true, category: true, verificationStatus: true,
        expertise: true, zones: true, modality: true, languages: true, publicHeadline: true,
        _count: { select: { documents: { where: { reviewStatus: "ACCEPTE" } } } },
      },
    }),
    prisma.trainerAvailability.findMany({
      where: { startsAt: { lt: until }, endsAt: { gt: from }, trainerProfile: { verificationStatus: "VERIFIE" } },
      select: { trainerProfileId: true, startsAt: true, endsAt: true, kind: true },
    }),
  ]);
  const slotsByProfile = new Map<string, typeof slots>();
  for (const slot of slots) {
    const list = slotsByProfile.get(slot.trainerProfileId) ?? [];
    list.push(slot);
    slotsByProfile.set(slot.trainerProfileId, list);
  }
  const input = await missionMatchingInput(mission);
  return rankTrainersForMission(input, profiles.map((profile) => ({
    displayCode: profile.displayCode,
    category: profile.category,
    verificationStatus: profile.verificationStatus,
    expertise: profile.expertise,
    zones: profile.zones,
    modality: profile.modality,
    languages: profile.languages,
    publicHeadline: profile.publicHeadline,
    acceptedDocumentsCount: profile._count.documents,
    availableDaysNext30: aggregateAvailabilityPossibilities(
      slotsByProfile.get(profile.id) ?? [], from, 30,
    ).filter((day) => day.trainersAvailable > 0).length,
  })));
}

function countByStatus(rows: { status: string }[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  return counts;
}

// Snapshot assistant selon le rôle réel revérifié en base (getFoundationsActor
// en amont) : OWNER agrégats, ENTREPRISE sa seule société (companyId déjà
// validé par requireCompanyAccess), formateur son profil, salarié ses
// inscriptions. Retourne null si aucun périmètre ne s'applique (fail-closed).
export async function loadFormationAssistantSnapshot(
  actor: FoundationsActor, companyId?: string,
): Promise<{ scope: FormationAssistantScope; snapshot: FormationAssistantSnapshot } | null> {
  if (actor.role === "OWNER") {
    const [missions, profiles] = await Promise.all([
      prisma.trainingMission.findMany({ select: { status: true } }),
      prisma.trainerProfile.findMany({ select: { verificationStatus: true } }),
    ]);
    const missionsByStatus = countByStatus(missions);
    return {
      scope: "OWNER",
      snapshot: {
        scope: "OWNER",
        missionsByStatus,
        trainersByStatus: countByStatus(profiles.map((p) => ({ status: p.verificationStatus }))),
        missionsToAssign: missionsByStatus.A_ASSIGNER ?? 0,
      },
    };
  }

  if (actor.role === "ENTREPRISE") {
    if (!companyId) return null;
    const [missions, possibilities] = await Promise.all([
      prisma.trainingMission.findMany({ where: { companyId }, select: { status: true } }),
      companyAvailabilityPossibilities(30),
    ]);
    return {
      scope: "ENTREPRISE",
      snapshot: {
        scope: "ENTREPRISE",
        missionsByStatus: countByStatus(missions),
        possibilityDaysNext30: possibilities.filter((d) => d.trainersAvailable > 0).length,
      },
    };
  }

  const profile = await getOwnTrainerProfile(actor.userId);
  if (profile) {
    const [documents, availabilitySlots, missions] = await Promise.all([
      prisma.trainerDocument.findMany({
        where: { trainerProfileId: profile.id }, select: { reviewStatus: true },
      }),
      prisma.trainerAvailability.count({ where: { trainerProfileId: profile.id } }),
      prisma.trainingMission.findMany({ where: { trainerProfileId: profile.id }, select: { status: true } }),
    ]);
    return {
      scope: "FORMATEUR",
      snapshot: {
        scope: "FORMATEUR",
        missionsByStatus: countByStatus(missions),
        trainerStatus: profile.verificationStatus,
        trainerCategory: profile.category,
        acceptedDocuments: documents.filter((d) => d.reviewStatus === "ACCEPTE").length,
        pendingDocuments: documents.filter((d) => d.reviewStatus === "EN_ATTENTE").length,
        availabilitySlots,
      },
    };
  }

  const enrollments = await prisma.trainingLearner.findMany({
    where: { userId: actor.userId },
    select: {
      id: true,
      mission: {
        select: {
          status: true,
          sessions: { where: { startsAt: { gte: new Date() }, status: "PLANIFIEE" }, select: { id: true } },
        },
      },
      certificates: { select: { id: true } },
    },
  });
  if (enrollments.length === 0) return null;
  return {
    scope: "SALARIE",
    snapshot: {
      scope: "SALARIE",
      missionsByStatus: countByStatus(enrollments.map((e) => ({ status: e.mission.status }))),
      enrollments: enrollments.length,
      upcomingSessions: enrollments.reduce((sum, e) => sum + e.mission.sessions.length, 0),
      certificates: enrollments.reduce((sum, e) => sum + e.certificates.length, 0),
    },
  };
}

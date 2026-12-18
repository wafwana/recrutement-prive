import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import {
  TRAINER_DOCUMENT_REVIEW_STATUSES, canTransitionFoundation, parseTrainingMissionInput, parseTrainingSessionInput,
} from "@/lib/formation/foundations";
import { listTrainingRecords } from "@/lib/formation/request-store";
import {
  auditFoundation, getFoundationsActor, trainerDocumentMetaSelect, trainerProfileSelect, withFoundations,
  type FoundationsActor,
} from "@/lib/formation/foundations-server";

// Fondations Pôle 3 réservées strictement à l'OWNER (rôle revérifié en
// base, ADMIN refusé) : vérification profil/justificatifs, création et
// assignation de mission, sessions, attestations. Transitions fermées,
// chaque action auditée. Aucun tarif, programme ni engagement inventé.
async function requireOwner(): Promise<{ actor: FoundationsActor } | { error: NextResponse }> {
  const actor = await getFoundationsActor();
  if (!actor) return { error: NextResponse.json({ error: "Authentification requise." }, { status: 401 }) };
  if (actor.role !== "OWNER") return { error: NextResponse.json({ error: "Accès réservé à l'OWNER." }, { status: 403 }) };
  return { actor };
}

export async function GET() {
  return withFoundations(async () => {
    const guard = await requireOwner();
    if ("error" in guard) return guard.error;
    const [profiles, missions] = await Promise.all([
      prisma.trainerProfile.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          ...trainerProfileSelect, internalNote: true,
          user: { select: { name: true, email: true, role: true } },
          documents: { select: trainerDocumentMetaSelect, orderBy: { createdAt: "desc" } },
          _count: { select: { availabilities: true, missions: true } },
        },
      }),
      prisma.trainingMission.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true, companyId: true, requestRecordId: true, trainerProfileId: true, family: true,
          format: true, modality: true, level: true, headcount: true, objectives: true, status: true, createdAt: true,
          company: { select: { name: true } },
          trainerProfile: { select: { displayCode: true, category: true, verificationStatus: true } },
          sessions: { orderBy: { startsAt: "asc" } },
          learners: { select: { id: true, displayName: true, email: true, userId: true } },
          certificates: { select: { id: true, learnerId: true, reference: true, status: true, issuedAt: true } },
          evaluations: { orderBy: { createdAt: "desc" }, take: 50 },
        },
      }),
    ]);
    return NextResponse.json({ available: true, profiles, missions });
  });
}

export async function POST(request: Request) {
  return withFoundations(async () => {
    const guard = await requireOwner();
    if ("error" in guard) return guard.error;
    const actor = guard.actor;
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const action = typeof body?.action === "string" ? body.action : "";
    const id = typeof body?.id === "string" ? body.id : "";

    if (action === "profile-transition") {
      const status = typeof body?.status === "string" ? body.status : "";
      const profile = await prisma.trainerProfile.findUnique({ where: { id }, select: { id: true, verificationStatus: true } });
      if (!profile) return NextResponse.json({ error: "Profil formateur introuvable." }, { status: 404 });
      if (!canTransitionFoundation("profile", profile.verificationStatus, status)) {
        return NextResponse.json({ error: `Transition ${profile.verificationStatus} → ${status} non autorisée.` }, { status: 409 });
      }
      const updated = await prisma.trainerProfile.update({
        where: { id },
        data: {
          verificationStatus: status,
          verifiedAt: status === "VERIFIE" ? new Date() : null,
          verifiedByUserId: status === "VERIFIE" ? actor.userId : null,
          internalNote: typeof body?.internalNote === "string" ? body.internalNote.slice(0, 2000) : undefined,
        },
        select: trainerProfileSelect,
      });
      await auditFoundation(actor, "POLE3_TRAINER_PROFILE_STATUS_CHANGED", "TrainerProfile", id,
        { from: profile.verificationStatus, to: status });
      return NextResponse.json({ available: true, profile: updated });
    }

    if (action === "document-review") {
      const status = typeof body?.status === "string" ? body.status : "";
      if (!(TRAINER_DOCUMENT_REVIEW_STATUSES as readonly string[]).includes(status)) {
        return NextResponse.json({ error: "Statut de justificatif inconnu." }, { status: 400 });
      }
      const document = await prisma.trainerDocument.findUnique({ where: { id }, select: { id: true, reviewStatus: true } });
      if (!document) return NextResponse.json({ error: "Justificatif introuvable." }, { status: 404 });
      if (!canTransitionFoundation("document", document.reviewStatus, status)) {
        return NextResponse.json({ error: `Transition ${document.reviewStatus} → ${status} non autorisée.` }, { status: 409 });
      }
      const updated = await prisma.trainerDocument.update({
        where: { id },
        data: { reviewStatus: status, reviewedAt: new Date(), reviewedByUserId: actor.userId },
        select: trainerDocumentMetaSelect,
      });
      await auditFoundation(actor, "POLE3_TRAINER_DOCUMENT_REVIEWED", "TrainerDocument", id,
        { from: document.reviewStatus, to: status });
      return NextResponse.json({ available: true, document: updated });
    }

    if (action === "mission-create") {
      // Raccordement à la demande entreprise qualifiée #464 quand elle est
      // fournie : entreprise et paramètres repris du record, jamais devinés.
      const requestRecordId = typeof body?.requestRecordId === "string" && body.requestRecordId ? body.requestRecordId : null;
      let companyId = typeof body?.companyId === "string" ? body.companyId : "";
      let input = parseTrainingMissionInput(body);
      if (requestRecordId) {
        const record = (await listTrainingRecords()).find((r) => r.id === requestRecordId && r.kind === "ENTREPRISE");
        if (!record || !record.companyId) {
          return NextResponse.json({ error: "Demande entreprise introuvable." }, { status: 404 });
        }
        companyId = record.companyId;
        input = parseTrainingMissionInput(record.payload) ?? input;
      }
      if (!companyId || !input) return NextResponse.json({ error: "Mission incomplète ou invalide." }, { status: 400 });
      const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
      if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
      const mission = await prisma.trainingMission.create({
        data: { companyId, requestRecordId, ...input, createdByUserId: actor.userId },
      });
      await auditFoundation(actor, "POLE3_TRAINING_MISSION_CREATED", "TrainingMission", mission.id, { companyId, requestRecordId });
      return NextResponse.json({ available: true, mission }, { status: 201 });
    }

    if (action === "mission-assign") {
      const trainerProfileId = typeof body?.trainerProfileId === "string" ? body.trainerProfileId : "";
      const mission = await prisma.trainingMission.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!mission) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
      if (!canTransitionFoundation("mission", mission.status, "ASSIGNEE")) {
        return NextResponse.json({ error: `Assignation impossible depuis le statut ${mission.status}.` }, { status: 409 });
      }
      const profile = await prisma.trainerProfile.findUnique({
        where: { id: trainerProfileId }, select: { id: true, verificationStatus: true, displayCode: true },
      });
      if (!profile || profile.verificationStatus !== "VERIFIE") {
        return NextResponse.json({ error: "Seul un profil formateur vérifié peut être assigné." }, { status: 422 });
      }
      const updated = await prisma.trainingMission.update({
        where: { id },
        data: { trainerProfileId, status: "ASSIGNEE", assignedAt: new Date(), assignedByUserId: actor.userId },
      });
      await auditFoundation(actor, "POLE3_TRAINING_MISSION_ASSIGNED", "TrainingMission", id,
        { displayCode: profile.displayCode });
      return NextResponse.json({ available: true, mission: updated });
    }

    if (action === "mission-transition") {
      const status = typeof body?.status === "string" ? body.status : "";
      const mission = await prisma.trainingMission.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!mission) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
      if (status === "ASSIGNEE") {
        return NextResponse.json({ error: "Utilisez l'assignation pour passer en ASSIGNEE." }, { status: 409 });
      }
      if (!canTransitionFoundation("mission", mission.status, status)) {
        return NextResponse.json({ error: `Transition ${mission.status} → ${status} non autorisée.` }, { status: 409 });
      }
      const updated = await prisma.trainingMission.update({
        where: { id },
        data: {
          status,
          ...(status === "A_ASSIGNER" ? { trainerProfileId: null, assignedAt: null, assignedByUserId: null } : {}),
        },
      });
      await auditFoundation(actor, "POLE3_TRAINING_MISSION_STATUS_CHANGED", "TrainingMission", id,
        { from: mission.status, to: status });
      return NextResponse.json({ available: true, mission: updated });
    }

    if (action === "session-create") {
      const missionId = typeof body?.missionId === "string" ? body.missionId : "";
      const input = parseTrainingSessionInput(body);
      if (!missionId || !input) return NextResponse.json({ error: "Session invalide." }, { status: 400 });
      const mission = await prisma.trainingMission.findUnique({ where: { id: missionId }, select: { id: true, status: true } });
      if (!mission) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
      if (mission.status === "ANNULEE" || mission.status === "TERMINEE") {
        return NextResponse.json({ error: "Mission clôturée : session fermée." }, { status: 409 });
      }
      const session = await prisma.trainingSession.create({
        data: {
          missionId, title: input.title, startsAt: input.startsAt, endsAt: input.endsAt,
          modality: input.modality, location: input.location ?? null,
        },
      });
      await auditFoundation(actor, "POLE3_TRAINING_SESSION_CREATED", "TrainingSession", session.id, { missionId });
      return NextResponse.json({ available: true, session }, { status: 201 });
    }

    if (action === "session-transition") {
      const status = typeof body?.status === "string" ? body.status : "";
      const session = await prisma.trainingSession.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!session) return NextResponse.json({ error: "Session introuvable." }, { status: 404 });
      if (!canTransitionFoundation("session", session.status, status)) {
        return NextResponse.json({ error: `Transition ${session.status} → ${status} non autorisée.` }, { status: 409 });
      }
      const updated = await prisma.trainingSession.update({ where: { id }, data: { status } });
      await auditFoundation(actor, "POLE3_TRAINING_SESSION_STATUS_CHANGED", "TrainingSession", id,
        { from: session.status, to: status });
      return NextResponse.json({ available: true, session: updated });
    }

    if (action === "certificate-issue") {
      const missionId = typeof body?.missionId === "string" ? body.missionId : "";
      const learnerId = typeof body?.learnerId === "string" ? body.learnerId : "";
      const learner = await prisma.trainingLearner.findFirst({
        where: { id: learnerId, missionId }, select: { id: true },
      });
      if (!learner) return NextResponse.json({ error: "Salarié introuvable pour cette mission." }, { status: 404 });
      const existing = await prisma.trainingCertificate.findFirst({
        where: { missionId, learnerId }, select: { id: true, status: true },
      });
      if (existing) return NextResponse.json({ error: "Une attestation existe déjà pour ce salarié." }, { status: 409 });
      const certificate = await prisma.trainingCertificate.create({
        data: {
          missionId, learnerId, issuedByUserId: actor.userId,
          reference: `ATTESTATION-${randomBytes(5).toString("hex").toUpperCase()}`,
        },
      });
      await auditFoundation(actor, "POLE3_TRAINING_CERTIFICATE_ISSUED", "TrainingCertificate", certificate.id, { missionId });
      return NextResponse.json({ available: true, certificate }, { status: 201 });
    }

    if (action === "certificate-revoke") {
      const certificate = await prisma.trainingCertificate.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!certificate) return NextResponse.json({ error: "Attestation introuvable." }, { status: 404 });
      if (!canTransitionFoundation("certificate", certificate.status, "REVOQUEE")) {
        return NextResponse.json({ error: `Transition ${certificate.status} → REVOQUEE non autorisée.` }, { status: 409 });
      }
      const updated = await prisma.trainingCertificate.update({
        where: { id }, data: { status: "REVOQUEE", revokedAt: new Date() },
      });
      await auditFoundation(actor, "POLE3_TRAINING_CERTIFICATE_REVOKED", "TrainingCertificate", id);
      return NextResponse.json({ available: true, certificate: updated });
    }

    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  });
}

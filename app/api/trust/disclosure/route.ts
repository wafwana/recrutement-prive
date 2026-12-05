import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPermission } from "@/lib/auth/permissions";
import { canDiscloseMissionIdentity } from "@/lib/mission-lock";

const requestSchema = z.object({
  presentationId: z.string().trim().min(1),
  reason: z.string().trim().max(1000).optional(),
});

const decisionSchema = z.object({
  requestId: z.string().trim().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
});

export async function GET() {
  const session = getActiveSessionContext() || await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (session.user.role !== "OWNER" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Accès réservé à l'OWNER ou à l'ADMIN autorisé." }, { status: 403 });
  }
  if (!(await hasPermission(session.user.id, session.user.role, "PRESENTATIONS_MANAGE"))) {
    return NextResponse.json({ error: "Permission requise : gestion des présentations." }, { status: 403 });
  }
  const actorUserId = session.user.id;
  const actorRole = session.user.role;

  const requests = await prisma.anonymousDisclosureRequest.findMany({
    where: {
      status: "PENDING",
      presentation: {
        anonymousMessagingEnabled: true,
        state: { notIn: ["IDENTITE_DEBLOQUEE", "MISSION_TERMINEE"] },
      },
    },
    orderBy: { requestedAt: "asc" },
    take: 100,
    select: {
      id: true,
      reason: true,
      requestedByUserId: true,
      requestedAt: true,
      presentation: {
        select: {
          candidateAlias: true,
          companyAlias: true,
          candidateUserId: true,
        },
      },
    },
  });

  return NextResponse.json(
    {
      requests: requests.map((item) => ({
        id: item.id,
        reason: item.reason,
        requestedAt: item.requestedAt.toISOString(),
        candidateConsent: item.requestedByUserId === item.presentation.candidateUserId,
        candidateAlias: item.presentation.candidateAlias || "Profil candidat anonymisé",
        companyAlias: item.presentation.companyAlias || "Entreprise anonymisée",
      })),
    },
    { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

export async function POST(request: Request) {
  const session = getActiveSessionContext() || await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const candidateUserId = session.user.id;
  if (session.user.role !== "CANDIDAT") {
    return NextResponse.json({ error: "Seul le candidat peut demander la divulgation de sa propre identité." }, { status: 403 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Demande invalide" }, { status: 400 });

  const presentation = await prisma.missionPresentation.findUnique({
    where: { id: parsed.data.presentationId },
    select: {
      id: true, state: true, anonymousMessagingEnabled: true,
      candidateUserId: true, companyUserId: true,
    },
  });
  if (!presentation || !presentation.anonymousMessagingEnabled) return NextResponse.json({ error: "Canal anonyme indisponible" }, { status: 404 });
  if (presentation.state === "IDENTITE_DEBLOQUEE" || presentation.state === "MISSION_TERMINEE") {
    return NextResponse.json({ error: "Identité déjà débloquée ou mission terminée" }, { status: 409 });
  }

  if (![presentation.candidateUserId, presentation.companyUserId].includes(candidateUserId)) {
    return NextResponse.json({ error: "Seul un participant peut demander la levée d'anonymat." }, { status: 403 });
  }
  if (presentation.candidateUserId !== candidateUserId) {
    return NextResponse.json({ error: "Le consentement à la divulgation doit être donné par le candidat concerné." }, { status: 403 });
  }

  const pending = await prisma.anonymousDisclosureRequest.findFirst({
    where: { presentationId: presentation.id, status: "PENDING" },
    select: { id: true },
  });
  if (pending) return NextResponse.json({ requestId: pending.id, status: "PENDING" });

  const created = await prisma.$transaction(async (tx) => {
    const requestRecord = await tx.anonymousDisclosureRequest.create({
      data: {
        presentationId: presentation.id,
        requestedByUserId: candidateUserId,
        reason: parsed.data.reason,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: candidateUserId,
        actorRole: "CANDIDAT",
        action: "TRUST_IDENTITY_DISCLOSURE_REQUESTED",
        targetType: "MISSION_PRESENTATION",
        targetId: presentation.id,
        details: { requestId: requestRecord.id, candidateConsent: true, consentedByUserId: candidateUserId },
      },
    });
    return requestRecord;
  });

  return NextResponse.json({ requestId: created.id, status: created.status }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = getActiveSessionContext() || await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (session.user.role !== "OWNER" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Accès réservé à l'OWNER ou à l'ADMIN autorisé." }, { status: 403 });
  }
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Décision invalide" }, { status: 400 });

  const allowed = await hasPermission(session.user.id, session.user.role, "PRESENTATIONS_MANAGE");
  if (!allowed) return NextResponse.json({ error: "Permission requise : gestion des présentations." }, { status: 403 });
  const actorUserId = session.user.id;
  const actorRole = session.user.role;

  const req = await prisma.anonymousDisclosureRequest.findUnique({
    where: { id: parsed.data.requestId },
    select: {
      id: true,
      presentationId: true,
      requestedByUserId: true,
      status: true,
      presentation: {
        select: {
          state: true,
          financialConditionStatus: true,
          anonymousMessagingEnabled: true,
          candidateUserId: true,
          applicationId: true,
          missionId: true,
        },
      },
    },
  });
  if (!req) return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
  if (req.status !== "PENDING") return NextResponse.json({ error: "Demande déjà traitée" }, { status: 409 });

  const isApproval = parsed.data.decision === "APPROVE";
  const candidateConsent = req.requestedByUserId === req.presentation.candidateUserId;
  if (isApproval && !canDiscloseMissionIdentity({
    state: req.presentation.state,
    financialConditionStatus: req.presentation.financialConditionStatus,
    anonymousMessagingEnabled: req.presentation.anonymousMessagingEnabled,
    candidateConsent,
  })) {
    return NextResponse.json(
      { error: "Divulgation impossible : le consentement explicite du candidat et la confirmation de la condition financière sont requis." },
      { status: 409 },
    );
  }
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      const requestUpdate = await tx.anonymousDisclosureRequest.updateMany({
        where: { id: req.id, status: "PENDING" },
        data: {
          status: isApproval ? "APPROVED" : "REJECTED",
          decidedByUserId: actorUserId,
          decidedAt: now,
        },
      });
      if (requestUpdate.count !== 1) throw new Error("DISCLOSURE_REQUEST_ALREADY_DECIDED");

      if (isApproval) {
        const presentationUpdate = await tx.missionPresentation.updateMany({
          where: {
            id: req.presentationId,
            state: "PAIEMENT_OU_CONDITION_CONFIRME",
            financialConditionStatus: "CONFIRMED",
            anonymousMessagingEnabled: true,
          },
          data: { state: "IDENTITE_DEBLOQUEE", unlockedAt: now, anonymousMessagingEnabled: false },
        });
        if (presentationUpdate.count !== 1) throw new Error("DISCLOSURE_FINANCIAL_CONDITION_CHANGED");

        await tx.conversation.updateMany({
          where: { presentationId: req.presentationId, mode: "TRUST_ANONYMOUS", status: "ACTIVE" },
          data: { status: "CLOSED" },
        });
        await tx.recruitmentHistory.create({
          data: {
            applicationId: req.presentation.applicationId,
            jobId: req.presentation.missionId,
            actorUserId,
            action: "IDENTITE_CANDIDAT_DEBLOQUEE",
            fromStatus: req.presentation.state,
            toStatus: "IDENTITE_DEBLOQUEE",
            details: { presentationId: req.presentationId, disclosureRequestId: req.id, candidateConsent: true },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorUserId,
          actorRole: actorRole || "ADMIN",
          action: isApproval ? "TRUST_IDENTITY_DISCLOSURE_APPROVED" : "TRUST_IDENTITY_DISCLOSURE_REJECTED",
          targetType: "MISSION_PRESENTATION",
          targetId: req.presentationId,
          details: { requestId: req.id, candidateConsent },
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "DISCLOSURE_REQUEST_ALREADY_DECIDED") {
      return NextResponse.json({ error: "Demande déjà traitée" }, { status: 409 });
    }
    if (error instanceof Error && error.message === "DISCLOSURE_FINANCIAL_CONDITION_CHANGED") {
      return NextResponse.json({ error: "La condition financière a changé. La divulgation est bloquée." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({
    requestId: req.id,
    status: isApproval ? "APPROVED" : "REJECTED",
    identityUnlocked: isApproval,
  });
}

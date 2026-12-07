import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";

type RouteParams = { params: Promise<{ id: string }> };
type SourceType = "DIRECT_CANDIDATE" | "PUBLIC_PROFILE" | "REFERRAL" | "PARTNER" | "OTHER";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("INVALID_EMAIL");
  return email;
}

function safeHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function PUT(request: Request, { params }: RouteParams) {
  const session = getActiveSessionContext() || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : null;
  const role = session?.user?.role || "";
  if (!userId || role !== "OWNER") {
    return NextResponse.json({ error: "La correction des coordonnées d’un CV est réservée à l’OWNER." }, { status: 403 });
  }
  if (!(await hasPermission(userId, role, "CV_INTAKE"))) {
    return NextResponse.json({ error: "Permission CV_INTAKE non accordée." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const value = await request.json() as unknown;
    body = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const candidateName = typeof body.candidateName === "string" ? body.candidateName.replace(/\u0000/g, "").trim() : "";
  if (candidateName.length > 120) return NextResponse.json({ error: "Le nom ne peut pas dépasser 120 caractères." }, { status: 400 });
  let candidateEmail: string | null;
  try {
    candidateEmail = normalizeEmail(body.candidateEmail);
  } catch {
    return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
  }

  const sourceTypes: SourceType[] = ["DIRECT_CANDIDATE", "PUBLIC_PROFILE", "REFERRAL", "PARTNER", "OTHER"];
  const sourceType = typeof body.sourceType === "string" && sourceTypes.includes(body.sourceType as SourceType)
    ? body.sourceType as SourceType
    : null;
  const sourceReference = typeof body.sourceReference === "string" ? body.sourceReference.trim() : "";
  const sourceDateInput = typeof body.sourceCollectedAt === "string" ? body.sourceCollectedAt.trim() : "";
  const sourceDate = sourceDateInput ? new Date(sourceDateInput) : null;
  if (!sourceType) return NextResponse.json({ error: "Sélectionne la provenance réelle du CV." }, { status: 400 });
  if (sourceReference.length < 10 || sourceReference.length > 500) {
    return NextResponse.json({ error: "La source ou sa référence doit être documentée (10 à 500 caractères)." }, { status: 400 });
  }
  if (!sourceDate || Number.isNaN(sourceDate.getTime()) || sourceDate.getTime() > Date.now() + 5 * 60_000) {
    return NextResponse.json({ error: "Indique la date réelle de collecte du CV." }, { status: 400 });
  }
  if (sourceType === "PUBLIC_PROFILE" && !safeHttpUrl(sourceReference)) {
    return NextResponse.json({ error: "Pour un profil public, indique l’URL HTTP(S) exacte de la source." }, { status: 400 });
  }

  const { id } = await params;
  if (!id || id.length > 128) return NextResponse.json({ error: "Référence de CV invalide." }, { status: 400 });
  const intake = await prisma.cvIntake.findUnique({
    where: { id },
    select: { id: true, candidateId: true, candidateName: true, candidateEmail: true },
  });
  if (!intake) return NextResponse.json({ error: "CV introuvable." }, { status: 404 });
  if (intake.candidateId) {
    return NextResponse.json({ error: "Ce CV est déjà rattaché à un dossier candidat. Les coordonnées doivent être corrigées dans le profil lié." }, { status: 409 });
  }

  const recordedAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const latest = await tx.cvIntake.findUnique({
      where: { id },
      select: { candidateId: true, matching: true },
    });
    if (!latest || latest.candidateId) return null;
    const previousMatching = asRecord(latest.matching);
    const provenance = {
      sourceType,
      sourceReference: sourceType === "PUBLIC_PROFILE" ? safeHttpUrl(sourceReference) : sourceReference,
      sourceCollectedAt: sourceDate.toISOString(),
      recordedAt: recordedAt.toISOString(),
      recordedByUserId: userId,
      recordedByRole: "OWNER",
    };
    const record = await tx.cvIntake.update({
      where: { id },
      data: {
        candidateName: candidateName || null,
        candidateEmail,
        matching: { ...previousMatching, provenance } as Prisma.InputJsonValue,
        updatedAt: recordedAt,
      },
      select: { id: true, candidateName: true, candidateEmail: true },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        actorRole: "OWNER",
        action: "CV_INTAKE_IDENTITY_CORRECTED",
        targetType: "CV_INTAKE",
        targetId: id,
        details: {
          candidateNamePresent: Boolean(record.candidateName),
          candidateEmailPresent: Boolean(record.candidateEmail),
          previousNamePresent: Boolean(intake.candidateName),
          previousEmailPresent: Boolean(intake.candidateEmail),
          sourceType,
          sourceReferenceRecorded: true,
          sourceCollectedAt: sourceDate.toISOString(),
          noInvitationSent: true,
        },
      },
    });
    return record;
  });
  if (!updated) return NextResponse.json({ error: "Le CV vient d’être rattaché à un candidat. Recharge le dossier avant de modifier ses coordonnées." }, { status: 409 });

  return NextResponse.json({
    ok: true,
    candidateName: updated.candidateName,
    candidateEmail: updated.candidateEmail,
    sourceType,
    sourceReference,
    sourceCollectedAt: sourceDate.toISOString(),
    message: "Coordonnées et provenance enregistrées. Aucun compte n’a été créé et aucun e-mail n’a été envoyé.",
  }, { headers: { "Cache-Control": "no-store" } });
}

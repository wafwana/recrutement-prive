import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";

type RouteParams = { params: Promise<{ id: string }> };

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("INVALID_EMAIL");
  return email;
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

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.cvIntake.update({
      where: { id },
      data: { candidateName: candidateName || null, candidateEmail, updatedAt: new Date() },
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
          source: "OWNER_MANUAL_REVIEW",
          noInvitationSent: true,
        },
      },
    });
    return record;
  });

  return NextResponse.json({
    ok: true,
    candidateName: updated.candidateName,
    candidateEmail: updated.candidateEmail,
    message: "Coordonnées enregistrées. Aucun compte n’a été créé et aucun e-mail n’a été envoyé.",
  }, { headers: { "Cache-Control": "no-store" } });
}

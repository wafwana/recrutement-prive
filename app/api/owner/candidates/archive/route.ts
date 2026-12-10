import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = getActiveSessionContext() || await auth();
  const actorUserId = session?.user?.id;
  if (!actorUserId || session?.user?.role !== "OWNER") {
    return NextResponse.json({ error: "Action réservée à l’OWNER." }, { status: 403 });
  }

  const form = await request.formData();
  const candidateUserId = String(form.get("candidateUserId") || "").trim();
  const action = String(form.get("action") || "").trim();
  if (!candidateUserId || !["ARCHIVE", "RESTORE"].includes(action)) {
    return NextResponse.json({ error: "Demande d’archivage invalide." }, { status: 400 });
  }

  const candidate = await prisma.user.findUnique({
    where: { id: candidateUserId },
    select: { id: true, role: true, status: true, candidat: { select: { id: true, status: true } } },
  });
  if (!candidate || candidate.role !== "CANDIDAT") {
    return NextResponse.json({ error: "Compte candidat introuvable." }, { status: 404 });
  }

  if (action === "ARCHIVE" && candidate.status !== "ACTIVE") {
    return NextResponse.json({ error: "Seul un candidat actif peut être archivé." }, { status: 409 });
  }
  if (action === "RESTORE" && candidate.status !== "ARCHIVED") {
    return NextResponse.json({ error: "Seul un candidat archivé peut être réactivé." }, { status: 409 });
  }

  const nextStatus = action === "ARCHIVE" ? "ARCHIVED" : "ACTIVE";
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: candidate.id }, data: { status: nextStatus } });
    if (candidate.candidat) {
      await tx.candidateProfile.update({ where: { id: candidate.candidat.id }, data: { status: nextStatus } });
    }
    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "OWNER",
        action: action === "ARCHIVE" ? "OWNER_CANDIDATE_ARCHIVE" : "OWNER_CANDIDATE_RESTORE",
        targetType: "CANDIDATE_USER",
        targetId: candidate.id,
        details: {
          previousUserStatus: candidate.status,
          previousProfileStatus: candidate.candidat?.status ?? null,
          nextStatus,
          reversible: true,
          recordsDeleted: false,
        },
      },
    });
  });

  revalidatePath("/espace/owner/candidats");
  revalidatePath("/espace/candidat");
  return NextResponse.redirect(new URL(`/espace/owner/candidats?status=${nextStatus}`, request.url), 303);
}

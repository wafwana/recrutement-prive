import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isCandidateIntelligenceEnabled } from "@/lib/intelligence/feature-flags";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ relationId: string }> },
) {
  const session = await auth();
  const actorUserId = session?.user?.id;
  if (!actorUserId || session.user.role !== "OWNER") {
    return NextResponse.json({ error: "La validation des relations est réservée à l’OWNER." }, { status: 403 });
  }
  if (!isCandidateIntelligenceEnabled()) {
    return NextResponse.json({ error: "La revue est désactivée tant que son stockage n’est pas préparé dans cet environnement." }, { status: 503 });
  }

  const form = await request.formData();
  const reviewStatus = form.get("reviewStatus");
  const reviewNote = form.get("reviewNote");
  if (!["CONFIRMED", "REJECTED"].includes(String(reviewStatus))) {
    return NextResponse.json({ error: "Décision de revue invalide." }, { status: 400 });
  }
  if (typeof reviewNote !== "string" || reviewNote.trim().length < 10 || reviewNote.trim().length > 500) {
    return NextResponse.json({ error: "La justification doit contenir entre 10 et 500 caractères." }, { status: 400 });
  }

  const { relationId } = await params;
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const relation = await tx.candidateIntelligenceRelation.findUnique({
      where: { id: relationId },
      select: { id: true, candidateProfileId: true },
    });
    if (!relation) return null;

    await tx.candidateIntelligenceRelation.update({
      where: { id: relation.id },
      data: {
        reviewStatus: String(reviewStatus),
        reviewNote: reviewNote.trim(),
        reviewedByUserId: actorUserId,
        reviewedAt: now,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "OWNER",
        action: String(reviewStatus) === "CONFIRMED"
          ? "CANDIDATE_INTELLIGENCE_RELATION_CONFIRMED"
          : "CANDIDATE_INTELLIGENCE_RELATION_REJECTED",
        targetType: "CANDIDATE_INTELLIGENCE_RELATION",
        targetId: relation.id,
        details: { candidateProfileId: relation.candidateProfileId, reviewNote: reviewNote.trim() },
      },
    });
    return relation;
  });
  if (!result) return NextResponse.json({ error: "Relation d’exploration introuvable." }, { status: 404 });

  return NextResponse.redirect(
    new URL(`/espace/owner/candidats/${result.candidateProfileId}`, request.url),
    303,
  );
}

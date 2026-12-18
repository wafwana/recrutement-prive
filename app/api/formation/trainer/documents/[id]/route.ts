import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";

// Téléchargement d'un justificatif : formateur propriétaire ou OWNER
// strictement (vérification). ADMIN et entreprises refusés, sans exception.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const { id } = await params;
    const document = await prisma.trainerDocument.findUnique({
      where: { id },
      select: {
        id: true, name: true, mimeType: true, fileData: true, scanStatus: true,
        trainerProfile: { select: { userId: true, displayCode: true } },
      },
    });
    if (!document) return NextResponse.json({ error: "Justificatif introuvable." }, { status: 404 });
    const isOwnerProfile = document.trainerProfile.userId === actor.userId;
    const isOwner = actor.role === "OWNER";
    if (!isOwnerProfile && !isOwner) {
      return NextResponse.json({ error: "Accès réservé au formateur propriétaire et à l'OWNER." }, { status: 403 });
    }
    if (document.scanStatus !== "CLEAN") {
      return NextResponse.json({ error: "Justificatif non scanné : téléchargement fermé." }, { status: 403 });
    }
    if (isOwner && !isOwnerProfile) {
      await auditFoundation(actor, "POLE3_TRAINER_DOCUMENT_OWNER_VIEWED", "TrainerDocument", document.id,
        { displayCode: document.trainerProfile.displayCode });
    }
    return new NextResponse(new Uint8Array(document.fileData), {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `attachment; filename="${document.name.replace(/["\r\n]/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

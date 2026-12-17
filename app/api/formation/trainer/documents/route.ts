import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { scanBufferWithClamAV } from "@/lib/security/file-scan";
import { TRAINER_DOCUMENT_KINDS } from "@/lib/formation/foundations";
import {
  auditFoundation, getFoundationsActor, getOwnTrainerProfile, notifyOwnerFoundation,
  trainerDocumentMetaSelect, withFoundations,
} from "@/lib/formation/foundations-server";

// Justificatifs privés du formateur : dépôt avec validation de signature et
// scan antivirus fail-closed existant (infecté ou scan indisponible = refus,
// rien n'est enregistré). Jamais exposés aux entreprises ; lecture réservée
// au formateur propriétaire et, pour vérification, strictement à l'OWNER.
export async function GET() {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Aucun profil formateur pour ce compte." }, { status: 404 });
    const documents = await prisma.trainerDocument.findMany({
      where: { trainerProfileId: profile.id },
      select: trainerDocumentMetaSelect,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ available: true, documents });
  });
}

export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    if (actor.role === "OWNER" || actor.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN ne déposent pas de justificatifs formateur." }, { status: 403 });
    }
    const profile = await getOwnTrainerProfile(actor.userId);
    if (!profile) return NextResponse.json({ error: "Créez d'abord votre profil formateur." }, { status: 409 });
    if (profile.verificationStatus === "REFUSE" || profile.verificationStatus === "SUSPENDU") {
      return NextResponse.json({ error: "Profil suspendu ou refusé : dépôt fermé." }, { status: 403 });
    }

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const kind = String(form?.get("kind") || "AUTRE").trim().toUpperCase();
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Fichier justificatif manquant." }, { status: 400 });
    }
    if (!(TRAINER_DOCUMENT_KINDS as readonly string[]).includes(kind)) {
      return NextResponse.json({ error: "Type de justificatif inconnu." }, { status: 400 });
    }
    const validation = await validateUploadedDocument(file);
    if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const scan = await scanBufferWithClamAV(buffer);
    if (scan.status === "infected") {
      return NextResponse.json({ error: "Le fichier a été bloqué par l'antivirus." }, { status: 422 });
    }
    if (scan.status === "unavailable") {
      return NextResponse.json(
        { error: "Le contrôle antivirus est temporairement indisponible. Le justificatif n'a pas été enregistré. Réessayez ultérieurement." },
        { status: 503, headers: { "Retry-After": "60" } },
      );
    }

    const safeName = file.name.replace(/[\\/\u0000]/g, "").slice(0, 180) || "justificatif";
    const document = await prisma.trainerDocument.create({
      data: {
        trainerProfileId: profile.id, kind, name: safeName,
        mimeType: file.type || "application/octet-stream", size: buffer.length,
        sha256: createHash("sha256").update(buffer).digest("hex"),
        fileData: buffer, scanStatus: "CLEAN",
      },
      select: trainerDocumentMetaSelect,
    });
    await auditFoundation(actor, "POLE3_TRAINER_DOCUMENT_UPLOADED", "TrainerDocument", document.id, { kind });
    await notifyOwnerFoundation(
      "Pôle 3 — justificatif formateur déposé",
      `Profil ${profile.displayCode} : justificatif ${kind} en attente de vérification OWNER.`,
      actor.role,
    );
    return NextResponse.json({ available: true, document }, { status: 201 });
  });
}

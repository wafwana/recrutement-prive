import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { scanBufferWithClamAV } from "@/lib/security/file-scan";

const DOC_TYPES = new Set(["CV", "DIPLOME", "CERTIFICAT", "IDENTITE", "AUTRE"]);

export async function POST(request: Request) {
  const session = getActiveSessionContext() || await auth();
  const actorUserId = session?.user?.id;
  const actorRole = session?.user?.role;
  if (!actorUserId || !actorRole || !["OWNER", "ADMIN"].includes(actorRole)) {
    return NextResponse.json({ error: "Accès non autorisé." }, { status: 403 });
  }
  if (
    !(await hasPermission(actorUserId, actorRole, "CANDIDATES_VIEW")) ||
    !(await hasPermission(actorUserId, actorRole, "CANDIDATES_MANAGE")) ||
    !(await hasPermission(actorUserId, actorRole, "DOCUMENTS_DEPOSIT"))
  ) {
    return NextResponse.json({ error: "Permissions de consultation/gestion des candidats et de dépôt de documents requises." }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const candidateUserId = String(form.get("candidateUserId") || "").trim();
    const legacyCandidateId = String(form.get("candidateId") || "").trim();
    const file = form.get("file");
    const requestedType = String(form.get("docType") || "AUTRE").trim().toUpperCase();
    if ((!candidateUserId && !legacyCandidateId) || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Candidat ou fichier manquant." }, { status: 400 });
    }

    const validation = await validateUploadedDocument(file);
    if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });

    const candidateUser = candidateUserId
      ? await prisma.user.findUnique({ where: { id: candidateUserId }, select: { id: true, role: true } })
      : null;
    const isOwnerSelfUpload = actorRole === "OWNER" && candidateUserId === actorUserId;
    if (candidateUserId && (!candidateUser || (candidateUser.role !== "CANDIDAT" && !(isOwnerSelfUpload && candidateUser.role === "OWNER")))) {
      return NextResponse.json({ error: "Compte candidat introuvable." }, { status: 404 });
    }

    const existingProfile = candidateUser
      ? await prisma.candidateProfile.findUnique({ where: { userId: candidateUser.id }, select: { id: true } })
      : await prisma.candidateProfile.findUnique({ where: { id: legacyCandidateId }, select: { id: true } });
    if (!existingProfile && !candidateUser) return NextResponse.json({ error: "Fiche candidat introuvable." }, { status: 404 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const scan = await scanBufferWithClamAV(buffer);
    if (scan.status === "infected") return NextResponse.json({ error: "Le fichier a été bloqué par l’antivirus." }, { status: 422 });
    if (scan.status === "unavailable") {
      console.error("[owner-candidate-document] antivirus unavailable; upload blocked", scan.reason);
      return NextResponse.json(
        { error: "Le contrôle antivirus est temporairement indisponible. Le document n’a pas été enregistré. Réessayez ultérieurement." },
        { status: 503, headers: { "Retry-After": "60" } },
      );
    }

    const docType = DOC_TYPES.has(requestedType) ? requestedType : "AUTRE";
    const safeName = file.name.replace(/[\\/\u0000]/g, "").slice(0, 180) || "document";
    const isPrimaryCv = docType === "CV";
    await prisma.$transaction(async (tx) => {
      const profile = candidateUser
        ? await tx.candidateProfile.upsert({
            where: { userId: candidateUser.id },
            create: { userId: candidateUser.id },
            update: {},
            select: { id: true },
          })
        : existingProfile!;

      if (isPrimaryCv) {
        await tx.candidateDocument.updateMany({
          where: { candidateId: profile.id, docType: "CV", isPrimaryCv: true },
          data: { isPrimaryCv: false },
        });
      }
      const created = await tx.candidateDocument.create({
        data: {
          candidateId: profile.id,
          name: safeName,
          fileData: buffer,
          type: file.type || "application/octet-stream",
          docType,
          folderPath: isPrimaryCv ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER",
          isPrimaryCv,
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorUserId,
          actorRole,
          action: actorRole === "OWNER" ? "OWNER_CANDIDATE_DOCUMENT_UPLOAD" : "ADMIN_CANDIDATE_DOCUMENT_UPLOAD",
          targetType: "CANDIDATE_DOCUMENT",
          targetId: created.id,
          details: {
            candidateUserId: candidateUser?.id ?? null,
            candidateId: profile.id,
            fileName: safeName,
            docType,
            provenance: actorRole === "OWNER" ? "OWNER_MANUAL_UPLOAD" : "ADMIN_MANUAL_UPLOAD",
            previousPrimaryCvPreservedAsHistoricalDocument: isPrimaryCv,
          },
        },
      });
    });

    revalidatePath("/espace/owner/candidats");
    revalidatePath("/espace/candidat");
    return NextResponse.redirect(new URL("/espace/owner/candidats?documentAdded=1", request.url), 303);
  } catch (error) {
    console.error("[owner-candidate-document-upload]", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Le document n’a pas pu être ajouté. Réessayez avec un fichier PDF, DOC, DOCX ou JPEG de 10 Mo maximum." }, { status: 500 });
  }
}

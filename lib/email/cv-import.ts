import { prisma } from "@/lib/prisma";
import { classifyDocument } from "@/lib/archiving/classifier";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { detectDocumentFormat, MIME_BY_FORMAT } from "@/lib/cv/document-kind";
import { requireFileScanInProduction, scanBufferWithClamAV } from "@/lib/security/file-scan";
import { sendOwnerAlert } from "@/lib/email/service";
import { buildCandidateFolder } from "@/lib/cv/folders";
import { createHash } from "node:crypto";

export type InboundCvImportInput = {
  messageId: string;
  senderEmail: string;
  senderName?: string;
  receivedAt?: Date;
  fileName: string;
  fileBuffer: Buffer;
  mimeType?: string;
};

export type CvImportResult = {
  ok: boolean;
  imported: boolean;
  documentId?: string;
  categoryPath?: string;
  candidateMatched: boolean;
  candidateId?: string;
  error?: string;
};

export async function processInboundEmailCv(input: InboundCvImportInput): Promise<CvImportResult> {
  // Idempotency check: check if messageId or exact duplicate import exists
  const existingDoc = await prisma.archivedDocument.findFirst({
    where: {
      OR: [
        { originalName: `${input.messageId}_${input.fileName}` },
        { name: input.fileName, senderEmail: input.senderEmail, docType: "CV" },
      ],
    },
  });

  if (existingDoc) {
    return {
      ok: true,
      imported: false,
      documentId: existingDoc.id,
      categoryPath: existingDoc.categoryPath,
      candidateMatched: Boolean(existingDoc.candidateId),
      candidateId: existingDoc.candidateId || undefined,
      error: "Document ou message déjà importé (idempotence).",
    };
  }

  // File validation : MIME détecté par signature si absent/générique,
  // jamais supposé PDF (un DOCX e-mail sans MIME n'est plus rejeté à tort).
  const detectedFormat = detectDocumentFormat(input.fileBuffer);
  const declaredMime = (input.mimeType ?? "").trim().toLowerCase();
  const effectiveMime = !declaredMime || declaredMime === "application/octet-stream"
    ? (detectedFormat ? MIME_BY_FORMAT[detectedFormat] : "application/octet-stream")
    : declaredMime;
  const mockFile = new File([new Uint8Array(input.fileBuffer)], input.fileName, { type: effectiveMime });
  const fileCheck = await validateUploadedDocument(mockFile);
  if (!fileCheck.ok) {
    return { ok: false, imported: false, candidateMatched: false, error: fileCheck.error || "Fichier non conforme." };
  }

  if (requireFileScanInProduction()) {
    const scan = await scanBufferWithClamAV(input.fileBuffer);
    if (scan.status === "infected") return { ok: false, imported: false, candidateMatched: false, error: "Le CV a été bloqué par le contrôle antivirus." };
    if (scan.status === "unavailable") {
      console.error("[email cv import] antivirus unavailable; import blocked", scan.reason);
      return { ok: false, imported: false, candidateMatched: false, error: "Le contrôle antivirus est temporairement indisponible. Le CV n’a pas été importé." };
    }
  }

  // Candidate matching
  const candidate = await prisma.candidateProfile.findFirst({
    where: {
      user: {
        email: { equals: input.senderEmail.trim().toLowerCase(), mode: "insensitive" },
      },
    },
    select: {
      id: true,
      userId: true,
      primaryCategory: { select: { code: true } },
      subCategoryIds: true,
    },
  });

  const candidateId = candidate?.id;
  const candidateMatched = Boolean(candidateId);

  const receivedDate = input.receivedAt || new Date();
  const originalSha256 = createHash("sha256").update(input.fileBuffer).digest("hex");

  // Classification: if matched, ARCHIVAGE/CANDIDATS/DOSSIER_CANDIDAT. If ambiguous, ARCHIVAGE/A_CLASSER/A_VERIFIER
  const classification = classifyDocument({
    fileName: input.fileName,
    docType: "CV",
    senderRole: "CANDIDAT",
    candidateId,
    date: receivedDate,
  });

  const categoryPath = candidateMatched ? classification.categoryPath : "ARCHIVAGE/A_CLASSER/A_VERIFIER";
  const status = candidateMatched ? "VERIFIE" : "A_VERIFIER";
  const subCategoryIds = candidate?.subCategoryIds && Array.isArray(candidate.subCategoryIds)
    ? candidate.subCategoryIds.filter((value): value is string => typeof value === "string")
    : [];
  const firstSubCategory = subCategoryIds.length
    ? await prisma.jobCategory.findFirst({ where: { id: subCategoryIds[0] }, select: { code: true } })
    : null;
  const candidateFolder = candidateMatched
    ? buildCandidateFolder({
        sectorCode: candidate?.primaryCategory?.code,
        professionCode: firstSubCategory?.code || "A_VERIFIER",
        year: receivedDate.getFullYear(),
        documentKind: "CV",
      })
    : "CANDIDATS/A_CLASSER/A_VERIFIER";

  const intake = await prisma.cvIntake.create({
    data: {
      name: input.fileName,
      originalName: input.fileName,
      mimeType: effectiveMime,
      fileData: input.fileBuffer,
      size: input.fileBuffer.length,
      originalSha256,
      senderUserId: candidate?.userId || "EMAIL_INGEST",
      senderRole: "CANDIDAT_EMAIL",
      senderEmail: input.senderEmail.toLowerCase(),
      candidateName: input.senderName || null,
      candidateEmail: input.senderEmail.toLowerCase(),
      docType: "CV",
      folderPath: candidateFolder,
      status: "A_ANALYSER",
      candidateId: candidateId || null,
    },
  });

  const archivedDoc = await prisma.archivedDocument.create({
    data: {
      name: input.fileName,
      originalName: `${input.messageId}_${input.fileName}`,
      mimeType: effectiveMime,
      fileData: input.fileBuffer,
      size: input.fileBuffer.length,
      senderUserId: candidate?.userId || "EMAIL_INGEST",
      senderRole: "CANDIDAT_EMAIL",
      senderEmail: input.senderEmail.toLowerCase(),
      categoryPath,
      status,
      docType: "CV",
      candidateId: candidateId || null,
      year: receivedDate.getFullYear(),
      month: receivedDate.getMonth() + 1,
      quarter: Math.ceil((receivedDate.getMonth() + 1) / 3),
      createdAt: receivedDate,
    },
  });

  if (candidate?.id) {
    const existingCandidateDocument = await prisma.candidateDocument.findFirst({
      where: { candidateId: candidate.id, name: input.fileName, docType: "CV" },
      select: { id: true },
    });

    if (!existingCandidateDocument) {
      await prisma.candidateDocument.create({
        data: {
          candidateId: candidate.id,
          name: input.fileName,
          fileData: input.fileBuffer,
          type: effectiveMime,
          docType: "CV",
          folderPath: candidateFolder,
          analysis: { source: "EMAIL", messageId: input.messageId, sourceFactsOnly: true },
          analyzedAt: receivedDate,
          isPrimaryCv: true,
        },
      });
    }
  }

  // Owner notification
  await prisma.ownerNotification.create({
    data: {
      title: candidateMatched ? "CV reçu par email importé et rattaché" : "CV reçu par email à vérifier",
      message: `CV '${input.fileName}' de ${input.senderEmail} reçu le ${receivedDate.toLocaleDateString("fr-FR")}. Emplacement : ${categoryPath}`,
      documentId: archivedDoc.id,
      senderName: input.senderName || input.senderEmail,
      senderRole: "CANDIDAT_EMAIL",
      status: "UNREAD",
    },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      actorUserId: "SYSTEM_EMAIL_INGEST",
      actorRole: "SYSTEM",
      action: "IMPORT_EMAIL_CV",
      targetType: "ARCHIVED_DOCUMENT",
      targetId: archivedDoc.id,
      details: {
        messageId: input.messageId,
        senderEmail: input.senderEmail,
        candidateMatched,
        candidateId,
        categoryPath,
        receivedAt: receivedDate.toISOString(),
      },
    },
  });

  await sendOwnerAlert(
    candidateMatched ? "CV Email Importé & Rattaché" : "CV Email à Classer / Vérifier",
    `<p><strong>CV Importé :</strong> ${input.fileName}</p>
     <p><strong>Expéditeur :</strong> ${input.senderEmail}</p>
     <p><strong>Date Réception :</strong> ${receivedDate.toLocaleString("fr-FR")}</p>
     <p><strong>Rattachement Candidat :</strong> ${candidateMatched ? `Oui (${candidateId})` : "Non (Placé dans A_CLASSER/A_VERIFIER)"}</p>
     <p><strong>Emplacement archive :</strong> <code>${categoryPath}</code></p>
     <p><strong>Dossier candidat :</strong> <code>${candidateFolder}</code></p>`
  );

  return {
    ok: true,
    imported: true,
    documentId: archivedDoc.id,
    categoryPath: candidateFolder,
    candidateMatched,
    candidateId,
  };
}

export async function batchBackfillEmailCvs(items: InboundCvImportInput[]): Promise<{ importedCount: number; errorsCount: number }> {
  let importedCount = 0;
  let errorsCount = 0;

  for (const item of items) {
    try {
      const res = await processInboundEmailCv(item);
      if (res.imported) importedCount++;
    } catch (err) {
      console.error("[backfill error for item]", item.messageId, err);
      errorsCount++;
    }
  }

  return { importedCount, errorsCount };
}

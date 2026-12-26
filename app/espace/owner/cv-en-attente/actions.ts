"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { scanBufferWithClamAV } from "@/lib/security/file-scan";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";
import { notifyUserAsync } from "@/lib/notifications/service";
import { candidateCompleteness, educationFieldInCv, educationFromPreferences } from "@/lib/candidate/completeness";
import { extractTextFromCvBuffer } from "@/lib/cv/analyzer";

async function requireOwner() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  return session.user.id;
}

async function loadQuarantined(documentId: string) {
  return prisma.candidateDocument.findFirst({
    where: { id: documentId, folderPath: { startsWith: QUARANTINE_FOLDER } },
    select: {
      id: true, name: true, docType: true, fileData: true, candidateId: true,
      candidate: { select: { userId: true, preferences: true, user: { select: { name: true } }, documents: { select: { docType: true, fileData: true } } } },
    },
  });
}

function notifyCandidate(userId: string, accepted: boolean, reason?: string) {
  notifyUserAsync(userId, "decision", {
    subject: accepted ? "Votre document est accepté" : "Votre document n'a pas été retenu",
    heading: accepted ? "Document accepté" : "Document non retenu",
    paragraphs: accepted
      ? ["Votre CV/pièce a passé le contrôle de sécurité et est maintenant actif dans votre espace candidat."]
      : [`Votre document n'a pas été retenu. Motif : ${reason ?? "contrôle de sécurité"}. Vous pouvez déposer une nouvelle version depuis votre espace candidat.`],
    ctaLabel: "Ouvrir mon espace candidat",
    ctaPath: "/espace/candidat",
  });
}

// Accepter en un clic : scan relancé d'abord. Scan propre = acceptation.
// Scan indisponible = acceptation seulement via le bouton explicite
// « décision OWNER tracée » (force=1), jamais en silence, jamais partagé avant.
export async function acceptQuarantinedDocument(formData: FormData) {
  const ownerId = await requireOwner();
  const documentId = String(formData.get("documentId") ?? "");
  const force = String(formData.get("force") ?? "") === "1";
  const doc = await loadQuarantined(documentId);
  if (!doc || !doc.fileData) redirect("/espace/owner/cv-en-attente?erreur=introuvable");
  // OWNER valide seulement quand l'espace est complet (CV + attestation
  // de formation ; diplôme scolaire non obligatoire).
  const completeness = candidateCompleteness(doc!.candidate.documents.filter((d) => d.fileData).map((d) => d.docType));
  if (!completeness.complete) {
    const missingLabel = completeness.missing.map((m) => m.label).join(", ");
    notifyUserAsync(doc!.candidate.userId, "decision", {
      subject: `Document manquant : ${missingLabel}`,
      heading: "Votre dossier n'est pas encore complet",
      paragraphs: [`Il manque : ${missingLabel}. Déposez-le dans Documents & CVs ; votre dossier sera validé une fois complet. Le diplôme scolaire n'est pas obligatoire.`],
      ctaLabel: "Compléter mon dossier",
      ctaPath: "/espace/candidat",
    });
    redirect("/espace/owner/cv-en-attente?erreur=dossier-incomplet");
  }
  const scan = await scanBufferWithClamAV(Buffer.from(doc!.fileData!));
  if (scan.status === "infected") {
    await prisma.candidateDocument.update({
      where: { id: doc!.id },
      data: { fileData: null, isPrimaryCv: false, analysis: { antivirus: { status: "INFECTED", scannedAt: new Date().toISOString(), decidedBy: ownerId } } },
    });
    notifyCandidate(doc!.candidate.userId, false, "fichier bloqué par le contrôle antivirus");
    redirect("/espace/owner/cv-en-attente?resultat=infecte");
  }
  if (scan.status === "unavailable" && !force) {
    redirect(`/espace/owner/cv-en-attente?erreur=scan-indisponible#doc-${doc!.id}`);
  }
  const ownerOverride = scan.status === "unavailable";
  await prisma.$transaction([
    prisma.candidateDocument.update({
      where: { id: doc!.id },
      data: {
        folderPath: doc!.docType === "CV" ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER",
        analysis: {
          antivirus: { status: ownerOverride ? "OWNER_ACCEPTED_SCAN_UNAVAILABLE" : "CLEAN", scannedAt: new Date().toISOString(), decidedBy: ownerId },
          // Diplômes/certificats/attestations : authenticité vérifiée
          // seulement après acceptation OWNER tracée.
          ...(["DIPLOME", "CERTIFICAT", "ATTESTATION"].includes(doc!.docType)
            ? { authenticity: { status: "VERIFIED_BY_OWNER", decidedBy: ownerId, decidedAt: new Date().toISOString() } }
            : {}),
        },
        isPrimaryCv: doc!.docType === "CV",
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: ownerId, actorRole: "OWNER",
        action: ownerOverride ? "QUARANTINE_OWNER_OVERRIDE_ACCEPT" : "QUARANTINE_ACCEPT_CLEAN_SCAN",
        targetType: "CANDIDATE_DOCUMENT", targetId: doc!.id,
        details: { candidateId: doc!.candidateId, scanStatus: scan.status },
      },
    }),
  ]);
  notifyCandidate(doc!.candidate.userId, true);
  // Cohérence niveau/domaine vérifiée avec le CV : signalée, jamais bloquante.
  if (doc!.docType === "CV") {
    const edu = educationFromPreferences(doc!.candidate.preferences);
    const text = await extractTextFromCvBuffer(Buffer.from(doc!.fileData!), "application/pdf", doc!.name).catch(() => null);
    if (!edu.level || !edu.field || educationFieldInCv(edu.field, text) === false) {
      await prisma.ownerNotification.create({ data: {
        title: "⚠️ Cohérence études/CV à vérifier",
        message: `${doc!.candidate.user.name} : niveau « ${edu.level || "manquant"} », domaine « ${edu.field || "manquant"} » non retrouvé tel quel dans le CV. À vérifier, dépôt non bloqué.`,
        senderRole: "SYSTEM",
      } }).catch(() => undefined);
      notifyUserAsync(doc!.candidate.userId, "decision", {
        subject: "Vérifiez votre niveau et domaine d'études",
        heading: "Cohérence à vérifier",
        paragraphs: ["Votre domaine d'études déclaré n'a pas été retrouvé tel quel dans votre CV. Rectifiez votre espace candidat si besoin ; votre dépôt n'est pas bloqué."],
        ctaLabel: "Rectifier mon espace",
        ctaPath: "/espace/candidat",
      });
    }
  }
  revalidatePath("/espace/owner/cv-en-attente");
  redirect("/espace/owner/cv-en-attente?resultat=accepte");
}

export async function refuseQuarantinedDocument(formData: FormData) {
  const ownerId = await requireOwner();
  const documentId = String(formData.get("documentId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  const doc = await loadQuarantined(documentId);
  if (!doc) redirect("/espace/owner/cv-en-attente?erreur=introuvable");
  if (!reason) redirect(`/espace/owner/cv-en-attente?erreur=motif-requis#doc-${doc!.id}`);
  await prisma.$transaction([
    prisma.candidateDocument.update({
      where: { id: doc!.id },
      data: { fileData: null, isPrimaryCv: false, analysis: { antivirus: { status: "REFUSED_BY_OWNER", reason, decidedBy: ownerId, decidedAt: new Date().toISOString() } } },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: ownerId, actorRole: "OWNER", action: "QUARANTINE_REFUSE",
        targetType: "CANDIDATE_DOCUMENT", targetId: doc!.id,
        details: { candidateId: doc!.candidateId, reason },
      },
    }),
  ]);
  notifyCandidate(doc!.candidate.userId, false, reason);
  revalidatePath("/espace/owner/cv-en-attente");
  redirect("/espace/owner/cv-en-attente?resultat=refuse");
}

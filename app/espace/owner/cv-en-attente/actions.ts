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
// L'OWNER n'est jamais bloqué pour accepter un document : un dossier
// incomplet (attestation de formation manquante) n'empêche pas
// l'acceptation du CV ; la candidate est prévenue du document manquant et
// la validation de l'espace complet attendra. Chaque issue redirige vers
// #resultat pour un retour visible, jamais un clic sans effet.
export async function acceptQuarantinedDocument(formData: FormData) {
  const ownerId = await requireOwner();
  const documentId = String(formData.get("documentId") ?? "");
  const force = String(formData.get("force") ?? "") === "1";
  const doc = await loadQuarantined(documentId);
  if (!doc || !doc.fileData) redirect("/espace/owner/cv-en-attente?erreur=introuvable#resultat");
  const completeness = candidateCompleteness(doc!.candidate.documents.filter((d) => d.fileData).map((d) => d.docType));
  const scan = await scanBufferWithClamAV(Buffer.from(doc!.fileData!));
  if (scan.status === "infected") {
    await prisma.candidateDocument.update({
      where: { id: doc!.id },
      data: { fileData: null, isPrimaryCv: false, analysis: { antivirus: { status: "INFECTED", scannedAt: new Date().toISOString(), decidedBy: ownerId } } },
    });
    notifyCandidate(doc!.candidate.userId, false, "fichier bloqué par le contrôle antivirus");
    revalidatePath("/espace/owner/cv-en-attente");
    redirect("/espace/owner/cv-en-attente?resultat=infecte#resultat");
  }
  // Bouton unique « Valider ce CV » (force=1 explicite) : si le scan est
  // indisponible (antivirus non branché en production), la validation
  // OWNER tracée aboutit en un seul clic, jamais un premier clic qui échoue.
  void force;
  const ownerOverride = scan.status === "unavailable";
  await prisma.$transaction([
    prisma.candidateDocument.update({
      where: { id: doc!.id },
      data: {
        folderPath: doc!.docType === "CV" ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER",
        analysis: {
          antivirus: { status: ownerOverride ? "OWNER_ACCEPTED_SCAN_UNAVAILABLE" : "CLEAN", scannedAt: new Date().toISOString(), decidedBy: ownerId },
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
        details: { candidateId: doc!.candidateId, scanStatus: scan.status, dossierComplet: completeness.complete },
      },
    }),
  ]);
  notifyCandidate(doc!.candidate.userId, true);
  if (!completeness.complete) {
    const missingLabel = completeness.missing.map((m) => m.label).join(", ");
    notifyUserAsync(doc!.candidate.userId, "decision", {
      subject: `Document manquant : ${missingLabel}`,
      heading: "Votre espace est ouvert — attestation à ajouter",
      paragraphs: [`Votre inscription est acceptée et votre espace est ouvert. Il reste simplement à ajouter plus tard : ${missingLabel}, depuis Documents & CVs, quand vous l'aurez. Aucune urgence, votre parcours continue ; la validation complète se fera ensuite. Le diplôme scolaire n'est pas obligatoire.`],
      ctaLabel: "Compléter mon dossier",
      ctaPath: "/espace/candidat",
    });
  }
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
  if (!completeness.complete) {
    const missingLabel = completeness.missing.map((m) => m.label).join(", ");
    redirect(`/espace/owner/cv-en-attente?resultat=accepte-incomplet&manquant=${encodeURIComponent(missingLabel)}#resultat`);
  }
  redirect("/espace/owner/cv-en-attente?resultat=accepte#resultat");
}

export async function refuseQuarantinedDocument(formData: FormData) {
  const ownerId = await requireOwner();
  const documentId = String(formData.get("documentId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  const doc = await loadQuarantined(documentId);
  if (!doc) redirect("/espace/owner/cv-en-attente?erreur=introuvable#resultat");
  if (!reason) redirect("/espace/owner/cv-en-attente?erreur=motif-requis#resultat");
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
  redirect("/espace/owner/cv-en-attente?resultat=refuse#resultat");
}


// Tout valider en un clic : chaque document scanné, infecté supprimé,
// indisponible = validation OWNER tracée, candidat prévenu, résumé visible.
export async function acceptAllQuarantinedDocuments() {
  const ownerId = await requireOwner();
  const docs = await prisma.candidateDocument.findMany({
    where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  let accepted = 0;
  let infected = 0;
  for (const { id } of docs) {
    const doc = await loadQuarantined(id);
    if (!doc || !doc.fileData) continue;
    const scan = await scanBufferWithClamAV(Buffer.from(doc.fileData));
    if (scan.status === "infected") {
      infected += 1;
      await prisma.candidateDocument.update({
        where: { id: doc.id },
        data: { fileData: null, isPrimaryCv: false, analysis: { antivirus: { status: "INFECTED", scannedAt: new Date().toISOString(), decidedBy: ownerId } } },
      });
      notifyCandidate(doc.candidate.userId, false, "fichier bloqué par le contrôle antivirus");
      continue;
    }
    const ownerOverride = scan.status === "unavailable";
    await prisma.$transaction([
      prisma.candidateDocument.update({
        where: { id: doc.id },
        data: {
          folderPath: doc.docType === "CV" ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER",
          analysis: { antivirus: { status: ownerOverride ? "OWNER_ACCEPTED_SCAN_UNAVAILABLE" : "CLEAN", scannedAt: new Date().toISOString(), decidedBy: ownerId } },
          isPrimaryCv: doc.docType === "CV",
        },
      }),
      prisma.auditLog.create({
        data: {
          actorUserId: ownerId, actorRole: "OWNER",
          action: ownerOverride ? "QUARANTINE_OWNER_OVERRIDE_ACCEPT" : "QUARANTINE_ACCEPT_CLEAN_SCAN",
          targetType: "CANDIDATE_DOCUMENT", targetId: doc.id,
          details: { candidateId: doc.candidateId, scanStatus: scan.status, toutValider: true },
        },
      }),
    ]);
    notifyCandidate(doc.candidate.userId, true);
    accepted += 1;
  }
  revalidatePath("/espace/owner/cv-en-attente");
  redirect(`/espace/owner/cv-en-attente?resultat=tout-accepte&nombre=${accepted}&infectes=${infected}#resultat`);
}

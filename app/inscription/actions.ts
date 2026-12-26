"use server";

import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password-crypto";
import { validatePassword } from "@/lib/password-policy";
import { z } from "zod";
import { validateUploadedDocument, ALLOWED_DOCUMENT_TYPES } from "@/lib/security/file-validation";
import { detectDocumentFormat, MIME_BY_FORMAT } from "@/lib/cv/document-kind";
import { requireFileScanInProduction, scanBufferWithClamAV } from "@/lib/security/file-scan";
import { notifyUserAsync, registrationCandidateContent } from "@/lib/notifications/service";
import { createRegistrationAlertTx } from "@/lib/owner/registration-alerts";
import { QUARANTINE_FOLDER, QUARANTINE_MESSAGE, quarantineAnalysis } from "@/lib/security/document-quarantine";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Le nom doit comporter au moins 2 caractères.").max(100, "Le nom est trop long (100 caractères maximum)."),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  password: z.string(),
  country: z.string().trim().max(120, "Le pays est trop long (120 caractères maximum).").optional(),
  phonePrefix: z.string().trim().regex(/^\+\d{1,4}$/, "Préfixe téléphonique invalide.").optional(),
  phone: z.string().trim().max(40, "Le numéro de téléphone est trop long.").optional(),
});

export async function registerCandidate(formData: FormData) {
  try {
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const country = String(formData.get("country") ?? "France").trim();
    const phonePrefix = String(formData.get("phonePrefix") ?? "+33").trim();
    const phoneInput = String(formData.get("phone") ?? "").trim();
    const educationLevel = String(formData.get("educationLevel") ?? "").trim().slice(0, 80);
    const educationField = String(formData.get("educationField") ?? "").trim().slice(0, 120);
    // Étape 1 (création du compte + CV déposé) toujours acceptée, espace
    // ouvert en attente. Niveau/domaine manquants = notification, jamais
    // blocage de création. Étape 2 = validation OWNER du dossier complet.
    const cv = formData.get("cv");

    if (!(cv instanceof File) || cv.size === 0) {
      return { ok: false, error: "CV manquant" };
    }
    const earlyParse = registerSchema.safeParse({ name, email, password, country, phonePrefix, phone: phoneInput });
    if (!earlyParse.success) return { ok: false, error: earlyParse.error.issues[0]?.message || "Données d'inscription invalides." };
    const earlyPass = validatePassword(password);
    if (!earlyPass.isValid) return { ok: false, error: `Le mot de passe ne respecte pas les critères : ${earlyPass.errors.join(" ")}` };
    const buffer = Buffer.from(await cv.arrayBuffer());
    const detectedFormat = detectDocumentFormat(buffer);
    if (!detectedFormat) return { ok: false, error: "Format de CV non accepté ou contenu illisible. Déposez un PDF, un Word, un texte ou une photo/scan (JPG, PNG, HEIC…) valide." };
    const effectiveMime = MIME_BY_FORMAT[detectedFormat];
    const validation = await validateUploadedDocument(
      new File([new Uint8Array(buffer)], cv.name, { type: effectiveMime }),
      { allowedTypes: ALLOWED_DOCUMENT_TYPES },
    );
    if (!validation.ok) return { ok: false, error: validation.error };
    let quarantined = false;
    if (requireFileScanInProduction()) {
      const scan = await scanBufferWithClamAV(buffer);
      if (scan.status === "infected") {
        return { ok: false, error: "Le CV a été bloqué par le contrôle de sécurité." };
      }
      if (scan.status === "unavailable") {
        // Règle OWNER : rien ne doit empêcher la mise du CV. Compte créé,
        // CV en quarantaine (jamais partagé/analysé avant scan propre).
        console.error("[registerCandidate] antivirus unavailable; CV quarantined", scan.reason);
        quarantined = true;
      }
    }

    const parseResult = registerSchema.safeParse({
      name, email, password, country, phonePrefix, phone: phoneInput,
    });
    if (!parseResult.success) {
      return { ok: false, error: parseResult.error.issues[0]?.message || "Données d'inscription invalides." };
    }
    const passVal = validatePassword(password);
    if (!passVal.isValid) {
      return { ok: false, error: `Le mot de passe ne respecte pas les critères : ${passVal.errors.join(" ")}` };
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return { ok: false, error: "Un compte existe déjà avec cette adresse e-mail." };

    const passwordHash = await hashPassword(password);
    const fullPhone = phoneInput ? (phoneInput.startsWith("+") ? phoneInput : `${phonePrefix} ${phoneInput}`) : null;
    const safeName = cv.name.replace(/[\\/\u0000]/g, "").slice(0, 180) || "CV";
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name, email, passwordHash, role: "CANDIDAT",
          candidat: { create: {
            country: country || "France",
            phonePrefix: phonePrefix || "+33",
            phone: fullPhone,
            preferences: educationLevel || educationField ? { educationLevel, educationField } : undefined,
          } },
        },
        include: { candidat: true },
      });
      if (!user.candidat) throw new Error("Candidate profile creation failed");
      await tx.candidateDocument.create({
        data: {
          candidateId: user.candidat.id,
          name: safeName,
          fileData: buffer,
          type: effectiveMime,
          docType: "CV",
          folderPath: quarantined ? QUARANTINE_FOLDER : "CANDIDATS/A_CLASSER/A_VERIFIER/CV",
          analysis: quarantined ? quarantineAnalysis() : undefined,
          isPrimaryCv: !quarantined,
        },
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          actorRole: "CANDIDAT",
          action: "CANDIDATE_SELF_REGISTRATION_WITH_CV",
          targetType: "CANDIDATE_PROFILE",
          targetId: user.candidat.id,
          details: { documentName: safeName, provenance: "CANDIDATE_SELF_REGISTRATION" },
        },
      });
      await createRegistrationAlertTx(tx, "CANDIDAT", name, user.id);
      if (quarantined) {
        await tx.ownerNotification.create({ data: {
          title: "⚠️ CV en quarantaine antivirus",
          message: `Nouveau candidat ${name} : CV en attente de contrôle antivirus. Il ne sera ni partagé ni analysé avant un scan propre. Vérifiez État antivirus.`,
          senderName: name, senderRole: "CANDIDAT",
        } });
      }
      return user;
    });

    notifyUserAsync(created.id, "inscription", registrationCandidateContent(), { dedupeKey: `inscription:candidate:${created.id}` });
    // Document manquant nommé directement au candidat : attestation obligatoire.
    notifyUserAsync(created.id, "decision", {
      subject: "Compte créé, espace ouvert en attente — document manquant : attestation de formation",
      heading: "Il manque votre attestation de formation",
      paragraphs: ["Étape 1 terminée : compte créé, CV déposé, espace ouvert en attente. Étape 2 : validation par Recrutement Privé une fois le dossier complet. Pour compléter votre dossier, déposez votre attestation de formation dans Documents & CVs. Le diplôme scolaire n'est pas obligatoire. Votre dossier sera validé une fois complet."],
      ctaLabel: "Déposer mon attestation",
      ctaPath: "/espace/candidat",
    }, { dedupeKey: `missing-attestation:${created.id}` });
    if (quarantined) {
      notifyUserAsync(created.id, "decision", {
        subject: "Votre espace candidat est ouvert, CV bien reçu",
        heading: "Espace ouvert, CV bien reçu",
        paragraphs: ["Votre compte est créé et votre CV est bien reçu. Contrôle de sécurité en cours : vous serez prévenu dès son acceptation, ou avec le motif en cas de refus."],
        ctaLabel: "Ouvrir mon espace candidat",
        ctaPath: "/espace/candidat",
      }, { dedupeKey: `quarantine:candidate:${created.id}` });
    }
    return { ok: true, email: created.email, warning: quarantined ? QUARANTINE_MESSAGE : undefined };
  } catch (error) {
    console.error("[registerCandidate] error:", error instanceof Error ? error.name : "UnknownError");
    return { ok: false, error: "Une erreur est survenue lors de la création du compte. Votre inscription n’a pas été finalisée." };
  }
}

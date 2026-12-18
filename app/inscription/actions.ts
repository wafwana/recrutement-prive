"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password-crypto";
import { validatePassword } from "@/lib/password-policy";
import { z } from "zod";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { requireFileScanInProduction, scanBufferWithClamAV } from "@/lib/security/file-scan";
import {
  checkSignupRateLimit,
  createEmailVerificationToken,
  currentClientIp,
  GENERIC_SIGNUP_MESSAGE,
  hasExplicitSignupConsent,
  sendEmailVerificationEmail,
  SIGNUP_CONSENT_DOCUMENTS,
  SIGNUP_CONSENT_ERROR,
  SIGNUP_CONSENT_VERSION,
} from "@/lib/signup-verification";
import { notifyExistingAccountSignupAttempt } from "@/lib/signup-verification-server";
import { notifyUserAsync, registrationCandidateContent } from "@/lib/notifications/service";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Le nom doit comporter au moins 2 caractères.").max(100),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  password: z.string(),
  country: z.string().trim().max(120).optional(),
  phonePrefix: z.string().trim().regex(/^\+\d{1,4}$/, "Préfixe téléphonique invalide.").optional(),
  phone: z.string().trim().max(40).optional(),
});

export async function registerCandidate(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  try {
    const name = String(formData.get("name") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const country = String(formData.get("country") ?? "France").trim();
    const phonePrefix = String(formData.get("phonePrefix") ?? "+33").trim();
    const phoneInput = String(formData.get("phone") ?? "").trim();
    const cv = formData.get("cv");

    // Consentement explicite, vérifié côté serveur : sans case cochée,
    // aucun compte, aucun CV enregistré.
    if (!hasExplicitSignupConsent(formData.get("consent"))) {
      return { ok: false, error: SIGNUP_CONSENT_ERROR };
    }

    const ip = await currentClientIp();
    if (!checkSignupRateLimit("registration", ip, email || undefined)) {
      return { ok: false, error: "Trop de tentatives d’inscription. Veuillez réessayer dans quelques minutes." };
    }

    if (!(cv instanceof File) || cv.size === 0) {
      return { ok: false, error: "CV manquant" };
    }
    const validation = await validateUploadedDocument(cv, {
      allowedTypes: new Set([
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]),
    });
    if (!validation.ok) return { ok: false, error: validation.error };

    const buffer = Buffer.from(await cv.arrayBuffer());
    if (requireFileScanInProduction()) {
      const scan = await scanBufferWithClamAV(buffer);
      if (scan.status === "infected") {
        return { ok: false, error: "Le CV a été bloqué par le contrôle de sécurité." };
      }
      if (scan.status === "unavailable") {
        console.error("[registerCandidate] antivirus unavailable; registration blocked", scan.reason);
        return { ok: false, error: "Le contrôle antivirus est temporairement indisponible. Votre CV n’a pas été enregistré. Réessayez ultérieurement." };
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

    // Anti-énumération : adresse déjà inscrite = même réponse générique que
    // pour une nouvelle inscription, aucun compte créé ni modifié, le
    // titulaire est prévenu par e-mail (nouveau lien si en attente de
    // vérification, sinon avis de tentative).
    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      await notifyExistingAccountSignupAttempt(email);
      return { ok: true, email, message: GENERIC_SIGNUP_MESSAGE };
    }

    const passwordHash = await hashPassword(password);
    const fullPhone = phoneInput ? (phoneInput.startsWith("+") ? phoneInput : `${phonePrefix} ${phoneInput}`) : null;
    const safeName = cv.name.replace(/[\\/\u0000]/g, "").slice(0, 180) || "CV";
    const consentAcceptedAt = new Date();
    const verification = createEmailVerificationToken(email, consentAcceptedAt);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name, email, passwordHash, role: "CANDIDAT",
          consentAcceptedAt,
          consentVersion: SIGNUP_CONSENT_VERSION,
          candidat: { create: {
            country: country || "France",
            phonePrefix: phonePrefix || "+33",
            phone: fullPhone,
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
          type: cv.type,
          docType: "CV",
          folderPath: "CANDIDATS/A_CLASSER/A_VERIFIER/CV",
          isPrimaryCv: true,
        },
      });
      await tx.emailVerificationToken.create({ data: verification.data });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          actorRole: "CANDIDAT",
          action: "CANDIDATE_SELF_REGISTRATION_WITH_CV",
          targetType: "CANDIDATE_PROFILE",
          targetId: user.candidat.id,
          details: {
            documentName: safeName,
            provenance: "CANDIDATE_SELF_REGISTRATION",
            consentAcceptedAt: consentAcceptedAt.toISOString(),
            consentVersion: SIGNUP_CONSENT_VERSION,
            consentDocuments: [...SIGNUP_CONSENT_DOCUMENTS],
            emailVerificationPending: true,
          },
        },
      });
      return user;
    });

    // Envoi après commit : un échec d'e-mail ne détruit pas le compte, le
    // lien peut être renvoyé depuis /verification-email (limité).
    await sendEmailVerificationEmail(created.email, verification.rawToken);
    notifyUserAsync(created.id, "inscription", registrationCandidateContent(), { dedupeKey: `inscription:candidate:${created.id}` });

    return { ok: true, email: created.email, message: GENERIC_SIGNUP_MESSAGE };
  } catch (error) {
    // Course d'inscription concurrente sur la même adresse : le perdant
    // reçoit la même réponse générique, sans révéler l'existence du compte.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await notifyExistingAccountSignupAttempt(email);
      return { ok: true, email, message: GENERIC_SIGNUP_MESSAGE };
    }
    console.error("[registerCandidate] error:", error instanceof Error ? error.name : "UnknownError");
    return { ok: false, error: "Une erreur est survenue lors de la création du compte. Votre inscription n’a pas été finalisée." };
  }
}

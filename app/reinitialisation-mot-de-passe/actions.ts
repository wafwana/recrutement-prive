"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, hashToken } from "@/lib/password-crypto";
import { validatePassword } from "@/lib/password-policy";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function resetPassword(formData: FormData) {
  try {
    const token = String(formData.get("token") ?? "").trim();
    const newPassword = String(formData.get("password") ?? "");

    if (!token) {
      return { ok: false, error: "Jeton de réinitialisation manquant ou invalide." };
    }

    const passVal = validatePassword(newPassword);
    if (!passVal.isValid) {
      return {
        ok: false,
        error: `Le nouveau mot de passe ne respecte pas les critères : ${passVal.errors.join(" ")}`,
      };
    }

    const tokenHash = hashToken(token);
    const now = new Date();
    const existingToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!existingToken) {
      return { ok: false, error: "Lien de réinitialisation invalide ou expiré." };
    }
    if (existingToken.usedAt !== null) {
      return { ok: false, error: "Ce lien de réinitialisation a déjà été utilisé." };
    }
    if (existingToken.expiresAt < now) {
      return { ok: false, error: "Ce lien de réinitialisation a expiré." };
    }

    const newHash = await hashPassword(newPassword);
    const result = await prisma.$transaction(async (tx) => {
      const currentUser = await tx.user.findUnique({
        where: { email: existingToken.email },
        select: {
          id: true,
          role: true,
          status: true,
          candidat: { select: { id: true, status: true, preferences: true } },
        },
      });
      if (!currentUser) return { ok: false as const, error: "Compte associé à ce lien introuvable." };

      const profilePreferences = asRecord(currentUser.candidat?.preferences);
      const isPendingCandidateInvitation =
        currentUser.role === "CANDIDAT" &&
        currentUser.status === "SUSPENDED" &&
        currentUser.candidat?.status === "SUSPENDED" &&
        profilePreferences.invitationPending === true &&
        typeof profilePreferences.sourceCvIntakeId === "string";

      let intake: { id: string; candidateId: string | null; matching: Prisma.JsonValue } | null = null;
      let matching: Record<string, unknown> = {};
      if (isPendingCandidateInvitation && currentUser.candidat) {
        const intakeId = String(profilePreferences.sourceCvIntakeId);
        const locked = await tx.cvIntake.updateMany({
          where: {
            id: intakeId,
            candidateId: currentUser.candidat.id,
            matching: { path: ["invitationTokenHash"], equals: tokenHash },
          },
          data: { updatedAt: now },
        });
        if (!locked.count) {
          return { ok: false as const, error: "Cette invitation n’est plus valide. Elle a peut-être été révoquée ou remplacée. Contacte Recrutement Privé pour obtenir un nouveau lien." };
        }
        intake = await tx.cvIntake.findUnique({
          where: { id: intakeId },
          select: { id: true, candidateId: true, matching: true },
        });
        matching = asRecord(intake?.matching);
        const consent = asRecord(matching.consent);
        if (
          !intake ||
          intake.candidateId !== currentUser.candidat.id ||
          matching.invitationTokenHash !== tokenHash ||
          matching.invitationStatus !== "SENT" ||
          consent.status !== "AUTHORIZED"
        ) {
          return { ok: false as const, error: "Cette invitation n’est plus valide. Elle a peut-être été révoquée ou remplacée. Contacte Recrutement Privé pour obtenir un nouveau lien." };
        }
      }

      const consumed = await tx.passwordResetToken.updateMany({
        where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (consumed.count === 0) {
        return { ok: false as const, error: "Ce lien de réinitialisation a déjà été utilisé ou a expiré." };
      }

      await tx.user.update({
        where: { id: currentUser.id },
        data: {
          passwordHash: newHash,
          // Le lien de réinitialisation prouve le contrôle de la boîte
          // e-mail : il vaut vérification d'adresse (sans valoir consentement).
          emailVerified: now,
          ...(isPendingCandidateInvitation ? { status: "ACTIVE" as const } : {}),
        },
        select: { id: true },
      });

      if (isPendingCandidateInvitation && currentUser.candidat && intake) {
        const activatedAt = now.toISOString();
        await tx.candidateProfile.update({
          where: { id: currentUser.candidat.id },
          data: {
            status: "ACTIVE",
            preferences: {
              ...profilePreferences,
              invitationPending: false,
              consentStatus: "AUTHORIZED",
              activatedAt,
            } as Prisma.InputJsonValue,
          },
        });

        const nextMatching: Record<string, unknown> = {
          ...matching,
          invitationStatus: "ACTIVATED",
          invitationActivatedAt: activatedAt,
        };
        delete nextMatching.invitationTokenHash;
        await tx.cvIntake.update({
          where: { id: intake.id },
          data: { matching: nextMatching as Prisma.InputJsonValue },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: currentUser.id,
            actorRole: "CANDIDAT",
            action: "CANDIDATE_ACCOUNT_ACTIVATED",
            targetType: "CV_INTAKE",
            targetId: intake.id,
            details: {
              candidateId: currentUser.candidat.id,
              activationMethod: "SECURE_INVITATION_LINK",
              invitationJobId: typeof matching.invitationJobId === "string" ? matching.invitationJobId : null,
              consentStatus: "AUTHORIZED",
              identityShared: false,
            },
          },
        });
      }

      return { ok: true as const };
    });

    return result;
  } catch {
    console.error("[resetPassword] error occurred during password reset");
    return { ok: false, error: "Une erreur est survenue lors de la réinitialisation du mot de passe." };
  }
}

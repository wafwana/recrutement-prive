"use server";

import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password-crypto";
import { validatePassword } from "@/lib/password-policy";
import { lookupCompanyBySiren, lookupCompanyBySiret } from "@/lib/company/public-registry";
import { z } from "zod";
import { notifyUserAsync, registrationCompanyContent } from "@/lib/notifications/service";
import { createRegistrationAlertTx } from "@/lib/owner/registration-alerts";

const registerCompanySchema = z.object({
  companyName: z.string().trim().min(2, "Le nom de l'entreprise doit comporter au moins 2 caractères.").max(120, "Le nom de l'entreprise est trop long (120 caractères maximum)."),
  siren: z.string().regex(/^\d{9}$/, "Le SIREN doit comporter 9 chiffres.").optional(),
  siret: z.string().regex(/^\d{14}$/, "Le SIRET doit comporter 14 chiffres.").optional(),
  legalForm: z.string().trim().max(120, "La forme juridique est trop longue.").optional(),
  apeCode: z.string().trim().max(20, "Le code APE est trop long.").optional(),
  address: z.string().trim().max(300, "L'adresse est trop longue (300 caractères maximum).").optional(),
  sourceType: z.string().trim().max(100, "Source entreprise invalide.").optional(),
  sourceUrl: z.string().trim().url("Source entreprise invalide : relancez la recherche SIREN/SIRET.").or(z.literal("")).optional(),
  sourceCollectedAt: z.string().datetime("Source entreprise invalide : relancez la recherche SIREN/SIRET.").optional(),
  userName: z.string().trim().min(2, "Le nom du contact doit comporter au moins 2 caractères.").max(100, "Le nom du contact est trop long (100 caractères maximum)."),
  email: z.string().trim().email("Adresse email invalide.").toLowerCase(),
  password: z.string(),
  website: z.string().trim().max(250, "L'adresse du site web est trop longue.").optional(),
  country: z.string().trim().max(120, "Le pays est trop long (120 caractères maximum).").optional(),
  phonePrefix: z.string().trim().regex(/^\+\d{1,4}$/, "Préfixe téléphonique invalide.").optional(),
  phone: z.string().trim().max(40, "Le numéro de téléphone est trop long.").optional(),
});

export async function registerCompany(formData: FormData) {
  try {
    const companyName = String(formData.get("companyName") ?? "").trim();
    const userName = String(formData.get("userName") ?? "").trim();
    const rawIdentifier = String(formData.get("siret") ?? "").replace(/\D/g, "");
    const sirenFromForm = String(formData.get("siren") ?? "").replace(/\D/g, "");
    const siren = /^\d{9}$/.test(rawIdentifier) ? rawIdentifier : sirenFromForm;
    const siret = /^\d{14}$/.test(rawIdentifier) ? rawIdentifier : "";
    const legalForm = String(formData.get("legalForm") ?? "").trim();
    const apeCode = String(formData.get("apeCode") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();
    const sourceType = String(formData.get("sourceType") ?? "").trim();
    const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();
    const sourceCollectedAt = String(formData.get("sourceCollectedAt") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const website = String(formData.get("website") ?? "").trim();
    const country = String(formData.get("country") ?? "France").trim();
    const phonePrefix = String(formData.get("phonePrefix") ?? "+33").trim();
    const phoneInput = String(formData.get("phone") ?? "").trim();

    const parseResult = registerCompanySchema.safeParse({
      companyName,
      siren: /^\d{9}$/.test(siren) ? siren : undefined,
      siret: /^\d{14}$/.test(siret) ? siret : undefined,
      legalForm,
      apeCode,
      address,
      sourceType,
      sourceUrl,
      sourceCollectedAt: sourceCollectedAt || undefined,
      userName,
      email,
      password,
      website,
      country,
      phonePrefix,
      phone: phoneInput,
    });

    if (!parseResult.success) {
      const issue = parseResult.error.issues[0]?.message || "Données d'inscription invalides.";
      return { ok: false, error: issue };
    }

    const passVal = validatePassword(password);
    if (!passVal.isValid) {
      return {
        ok: false,
        error: `Le mot de passe ne respecte pas les critères : ${passVal.errors.join(" ")}`,
      };
    }

    let verifiedCompany: Awaited<ReturnType<typeof lookupCompanyBySiret>> = null;
    if (country.toLocaleLowerCase("fr").trim() === "france") {
      if (!siret && !/^\d{9}$/.test(siren)) {
        return { ok: false, error: "Saisissez un SIREN à 9 chiffres ou un SIRET à 14 chiffres pour une entreprise domiciliée en France." };
      }
      try {
        verifiedCompany = siret ? await lookupCompanyBySiret(siret) : await lookupCompanyBySiren(siren);
      } catch {
        return { ok: false, error: "Le registre public des entreprises est momentanément indisponible. Réessayez dans quelques instants ; aucun compte n’a été créé." };
      }
      if (
        !verifiedCompany ||
        !verifiedCompany.siret ||
        !/^\d{14}$/.test(verifiedCompany.siret) ||
        (siret && verifiedCompany.siret !== siret) ||
        (siren && verifiedCompany.siren !== siren)
      ) {
        return { ok: false, error: "Ce SIREN ou SIRET n’a pas été confirmé par le registre public. Vérifiez le numéro et réessayez." };
      }
    }
    const finalSiren = verifiedCompany?.siren || siren || null;
    const finalSiret = verifiedCompany?.siret || siret || null;

    if (finalSiret) {
      const existingCompanySiret = await prisma.company.findUnique({
        where: { siret: finalSiret },
      });
      if (existingCompanySiret) {
        return { ok: false, error: "Une entreprise avec ce SIRET est déjà inscrite sur la plateforme." };
      }
    } else if (finalSiren) {
      const existingCompanySiren = await prisma.company.findUnique({
        where: { siren: finalSiren },
      });
      if (existingCompanySiren) {
        return { ok: false, error: "Une entreprise avec ce SIREN est déjà inscrite sur la plateforme." };
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { ok: false, error: "Un compte existe déjà avec cette adresse e-mail." };
    }

    const passwordHash = await hashPassword(password);
    const fullPhone = phoneInput ? (phoneInput.startsWith("+") ? phoneInput : `${phonePrefix} ${phoneInput}`) : null;

    // Transaction atomique : création du compte, de l'entreprise et de son adhésion (OWNER de l'entreprise)
    const createdCompanyUser = await prisma.$transaction(async (tx) => {
      const concurrentUser = await tx.user.findUnique({ where: { email } });
      if (concurrentUser) {
        throw new Error("EMAIL_ALREADY_EXISTS");
      }

      if (finalSiret) {
        const concurrentSiret = await tx.company.findUnique({ where: { siret: finalSiret } });
        if (concurrentSiret) {
          throw new Error("SIRET_ALREADY_EXISTS");
        }
      } else if (finalSiren) {
        const concurrentSiren = await tx.company.findUnique({ where: { siren: finalSiren } });
        if (concurrentSiren) {
          throw new Error("SIREN_ALREADY_EXISTS");
        }
      }

      const user = await tx.user.create({
        data: {
          name: userName,
          email,
          passwordHash,
          role: "ENTREPRISE",
          companyLinks: {
            create: {
              role: "OWNER",
              company: {
                create: {
                  name: companyName,
                  siren: verifiedCompany?.siren || siren || null,
                  siret: verifiedCompany?.siret || siret || null,
                  legalForm: verifiedCompany?.legalForm || legalForm || null,
                  apeCode: verifiedCompany?.apeCode || apeCode || null,
                  address: address || [verifiedCompany?.address, [verifiedCompany?.postalCode, verifiedCompany?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
                  sourceType: verifiedCompany?.sourceType || sourceType || null,
                  sourceUrl: verifiedCompany?.sourceUrl || sourceUrl || null,
                  sourceCollectedAt: verifiedCompany?.collectedAt ? new Date(verifiedCompany.collectedAt) : sourceCollectedAt ? new Date(sourceCollectedAt) : null,
                  website: website || verifiedCompany?.website || null,
                  country: country || "France",
                  phonePrefix: phonePrefix || "+33",
                  phone: fullPhone,
                },
              },
            },
          },
        },
        include: { companyLinks: { select: { companyId: true } } },
      });
      await createRegistrationAlertTx(tx, "ENTREPRISE", companyName, user.companyLinks[0]?.companyId ?? user.id);
      return user;
    });

    notifyUserAsync(createdCompanyUser.id, "inscription", registrationCompanyContent(), { dedupeKey: `inscription:company:${createdCompanyUser.id}` });
    return { ok: true, email };
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "EMAIL_ALREADY_EXISTS") {
        return { ok: false, error: "Un compte existe déjà avec cette adresse e-mail." };
      }
      if (error.message === "SIRET_ALREADY_EXISTS") {
        return { ok: false, error: "Une entreprise avec ce SIRET est déjà inscrite sur la plateforme." };
      }
      if (error.message === "SIREN_ALREADY_EXISTS") {
        return { ok: false, error: "Une entreprise avec ce SIREN est déjà inscrite sur la plateforme." };
      }
    }
    console.error("[registerCompany] error:", error);
    return { ok: false, error: "Une erreur est survenue lors de la création du compte entreprise." };
  }
}

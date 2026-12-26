"use server";

import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { recordTechnicalIncident } from "@/lib/monitoring/incident-history";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { requireFileScanInProduction, scanBufferWithClamAV } from "@/lib/security/file-scan";
import { QUARANTINE_FOLDER, QUARANTINE_MESSAGE, quarantineAnalysis } from "@/lib/security/document-quarantine";
import { applyCandidateToJob } from "@/lib/candidate-application";
import { analyzeCvDocument, extractTextFromCvBuffer } from "@/lib/cv/analyzer";
import { detectDocumentFormat, MIME_BY_FORMAT, resolveCandidateDocType } from "@/lib/cv/document-kind";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";
import { buildCandidateFolder } from "@/lib/cv/folders";
import { mergeCandidatePreferences } from "@/lib/matching/candidate-geography";
import { resolveTaxonomyCodes } from "@/lib/taxonomy/resolve";
import { applyValidatedProposal, buildCvProfileProposal, parseCvProfileProposal } from "@/lib/cv/profile-proposal";
import { dismissOffer, restoreOffer } from "@/lib/candidate/job-search";
import { systemSettingJobFeedbackStore } from "@/lib/candidate/job-feedback-store";

const profileSchema = z.object({
  headline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  phonePrefix: z.string().regex(/^\+\d{1,4}$/).default("+33"),
  preferences: z.string().trim().max(1000).optional(),
  skills: z.string().trim().max(1500).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  primaryCategoryCode: z.string().trim().optional(),
});

function asOptional(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || undefined;
}
function csv(value: string | undefined) {
  return value ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

export async function saveCandidateProfile(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "CANDIDAT" && session.user.role !== "OWNER")) throw new Error("Accès refusé");

  const parsed = profileSchema.safeParse({
    headline: asOptional(formData.get("headline")),
    bio: asOptional(formData.get("bio")),
    location: asOptional(formData.get("location")),
    country: asOptional(formData.get("country")),
    phone: asOptional(formData.get("phone")),
    phonePrefix: String(formData.get("phonePrefix") ?? "+33"),
    preferences: asOptional(formData.get("preferences")),
    skills: asOptional(formData.get("skills")),
    experienceYears: asOptional(formData.get("experienceYears")),
    primaryCategoryCode: asOptional(formData.get("primaryCategoryCode")),
  });

  if (!parsed.success) throw new Error("Données du profil invalides");

  const subCategoryCodes = formData.getAll("subCategoryCodes").map(String).filter(Boolean);
  const geoDestinations = String(formData.get("geoDestinations") ?? "").split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
  if (geoDestinations.length > 20 || geoDestinations.some((value) => value.length > 120)) {
    throw new Error("Limitez les zones géographiques à 20 entrées de 120 caractères maximum.");
  }
  const allowedWorkModes = ["ONSITE", "HYBRID", "REMOTE"] as const;
  const allowedMobility = ["LOCAL", "NATIONAL", "INTERNATIONAL", "RELOCATION"] as const;
  const submittedWorkModes = formData.getAll("geoWorkModes").map(String);
  const submittedMobility = formData.getAll("geoMobility").map(String);
  if (submittedWorkModes.some((value) => !allowedWorkModes.includes(value as (typeof allowedWorkModes)[number])) ||
      submittedMobility.some((value) => !allowedMobility.includes(value as (typeof allowedMobility)[number]))) {
    throw new Error("Les préférences de mobilité transmises sont invalides.");
  }
  const radiusKmRaw = String(formData.get("geoRadiusKm") ?? "").trim();
  const maxTravelRaw = String(formData.get("geoMaxTravelMinutes") ?? "").trim();
  const radiusKm = radiusKmRaw ? Number(radiusKmRaw) : null;
  const maxTravelMinutes = maxTravelRaw ? Number(maxTravelRaw) : null;
  const relocation = String(formData.get("geoRelocation") ?? "NO");
  if ((radiusKm !== null && (!Number.isInteger(radiusKm) || radiusKm < 1 || radiusKm > 500)) || (maxTravelMinutes !== null && (!Number.isInteger(maxTravelMinutes) || maxTravelMinutes < 5 || maxTravelMinutes > 240)) || !["NO", "MAYBE", "YES", "INTERNATIONAL"].includes(relocation)) {
    throw new Error("Les paramètres de rayon, de trajet ou de déménagement sont invalides.");
  }
  const geography = {
    destinations: geoDestinations,
    workModes: submittedWorkModes as Array<(typeof allowedWorkModes)[number]>,
    mobility: submittedMobility as Array<(typeof allowedMobility)[number]>,
    travel: formData.get("geoTravel") === "true",
    radiusKm,
    maxTravelMinutes,
    relocation: relocation as "NO" | "MAYBE" | "YES" | "INTERNATIONAL",
  };

  const taxonomy = await resolveTaxonomyCodes(parsed.data.primaryCategoryCode, subCategoryCodes);
  if (!taxonomy.ok) throw new Error(taxonomy.error);
  const primaryCategoryId = taxonomy.value.primaryCategoryId;
  const subCategoryIds = taxonomy.value.subCategoryIds;

  const storedPreferences = mergeCandidatePreferences(csv(parsed.data.preferences), geography);

  const phone = parsed.data.phone
    ? (parsed.data.phone.startsWith("+") ? parsed.data.phone : `${parsed.data.phonePrefix} ${parsed.data.phone}`)
    : undefined;

  await prisma.candidateProfile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      headline: parsed.data.headline,
      bio: parsed.data.bio,
      location: parsed.data.location,
      country: parsed.data.country,
      phonePrefix: parsed.data.phonePrefix,
      phone,
      preferences: storedPreferences,
      skills: csv(parsed.data.skills),
      experienceYears: parsed.data.experienceYears,
      primaryCategoryId: primaryCategoryId || undefined,
      subCategoryIds: subCategoryIds.length ? subCategoryIds : [],
    },
    update: {
      headline: parsed.data.headline,
      bio: parsed.data.bio,
      location: parsed.data.location,
      country: parsed.data.country,
      phonePrefix: parsed.data.phonePrefix,
      phone: phone ?? null,
      preferences: storedPreferences,
      skills: csv(parsed.data.skills),
      experienceYears: parsed.data.experienceYears ?? null,
      primaryCategoryId,
      subCategoryIds: subCategoryIds.length ? subCategoryIds : [],
    },
  });

  try { revalidatePath("/espace/candidat"); } catch { /* test context */ }
}

export async function deleteCandidateDocument(documentId: string) {
  let session = getActiveSessionContext();
  if (!session) {
    try { session = await auth(); } catch { /* test context */ }
  }
  if (!session?.user?.id || (session.user.role !== "CANDIDAT" && session.user.role !== "OWNER")) throw new Error("Accès refusé");
  const profile = await prisma.candidateProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile) throw new Error("Profil non trouvé");

  const doc = await prisma.candidateDocument.findUnique({ where: { id: documentId } });
  if (!doc || doc.candidateId !== profile.id) throw new Error("Document non trouvé ou non autorisé");

  await prisma.candidateDocument.delete({ where: { id: documentId } });
  try { revalidatePath("/espace/candidat"); } catch { /* test context */ }
}

export async function uploadCandidateDocument(formData: FormData): Promise<{ ok: boolean; message: string }> {
  try {
    const quarantined = await uploadCandidateDocumentInner(formData);
    if (quarantined) return { ok: true, message: QUARANTINE_MESSAGE };
    return { ok: true, message: "Document ajouté. Si c'est un CV, vérifiez la proposition d'intégration ci-dessous : rien n'est ajouté à votre profil sans votre validation." };
  } catch (error) {
    // Ne jamais laisser Next masquer le message en production (digest anglais) :
    // renvoyer un résultat structuré, en français et actionnable.
    const message = error instanceof Error && /[àâéèêëîïôöùûüç]/i.test(error.message)
      ? error.message
      : "Le document n'a pas pu être ajouté. Vérifiez le format (PDF, DOC ou DOCX, 10 Mo maximum), puis réessayez. Si le problème persiste, réessayez plus tard : le contrôle de sécurité doit valider chaque document avant enregistrement.";
    return { ok: false, message };
  }
}
async function uploadCandidateDocumentInner(formData: FormData) {
  let session = getActiveSessionContext();
  if (!session) {
    try { session = await auth(); } catch { /* test context */ }
  }
  if (!session?.user?.id || (session.user.role !== "CANDIDAT" && session.user.role !== "OWNER")) throw new Error("Accès refusé");

  const file = formData.get("document");
  const docName = String(formData.get("name") ?? "").trim();
  const explicitDocType = String(formData.get("docType") ?? "").trim();
  if (!(file instanceof File) || file.size === 0) throw new Error("Veuillez sélectionner un fichier valide");

  // Le format réel est détecté par signature (+ structure DOCX), jamais par
  // le nom de fichier : un CV au nom inhabituel ou sans extension est
  // accepté, un XLSX/ZIP renommé .docx est rejeté. Un MIME absent ou
  // générique est remplacé par le MIME détecté avant validation ; un MIME
  // déclaré incohérent avec le contenu reste rejeté par la validation.
  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedFormat = detectDocumentFormat(buffer);
  if (!detectedFormat || detectedFormat === "text") {
    throw new Error("Format de document non accepté ou contenu illisible. Utilisez un fichier PDF, DOC ou DOCX valide.");
  }
  const declaredMime = file.type.trim().toLowerCase();
  const effectiveMime = !declaredMime || declaredMime === "application/octet-stream"
    ? MIME_BY_FORMAT[detectedFormat]
    : declaredMime;
  const validation = await validateUploadedDocument(
    effectiveMime === declaredMime ? file : new File([new Uint8Array(buffer)], file.name, { type: effectiveMime }),
  );
  if (!validation.ok) throw new Error(validation.error);
  if (detectedFormat === "jpeg" && explicitDocType.trim().toUpperCase() === "CV") {
    throw new Error("Format de document non accepté pour un CV. Utilisez un fichier PDF, DOC ou DOCX valide.");
  }

  let profile = await prisma.candidateProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile) {
    profile = await prisma.candidateProfile.create({ data: { userId: session.user.id } });
  }

  const name = docName || file.name;

  let quarantined = false;
  if (requireFileScanInProduction()) {
    const scan = await scanBufferWithClamAV(buffer);
    if (scan.status === "infected") throw new Error("Le document a été bloqué par le contrôle de sécurité.");
    if (scan.status === "unavailable") {
      // Règle OWNER : dépôt accepté, document en quarantaine, jamais
      // extrait, analysé, partagé ni téléchargeable avant scan propre.
      console.error("[uploadCandidateDocument] antivirus unavailable; document quarantined", scan.reason);
      quarantined = true;
    }
  }

  const mimeType = effectiveMime;
  // Type documentaire : choix explicite de l'utilisateur d'abord ; sans
  // type explicite (anciens clients), repli sur le score de contenu local.
  // Le nom de fichier et l'intitulé ne décident plus jamais du type.
  const fallbackText = explicitDocType || quarantined
    ? null
    : await extractTextFromCvBuffer(buffer, mimeType, file.name).catch(() => null);
  const resolvedType = resolveCandidateDocType({ explicitDocType, text: fallbackText });
  if ("error" in resolvedType) throw new Error(resolvedType.error);
  const isCv = resolvedType.docType === "CV";

  let docType: string = resolvedType.docType;
  let folderPath = quarantined ? QUARANTINE_FOLDER : isCv ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER";
  let analysis: Awaited<ReturnType<typeof analyzeCvDocument>> = null;
  let analyzedAt: Date | undefined;
  let isPrimaryCv = false;
  let storedAnalysis: unknown = analysis;

  // Persist the validated original before optional parsing, taxonomy enrichment or matching.
  // Those secondary steps may fail independently and must never discard the candidate's upload.
  const persistedDocument = await prisma.candidateDocument.create({
    data: {
      candidateId: profile.id,
      name: name.slice(0, 180),
      fileData: buffer,
      type: mimeType,
      docType,
      folderPath,
      analysis: quarantined ? quarantineAnalysis() : undefined,
      isPrimaryCv: false,
    },
    select: { id: true },
  });

  // Keep uploader provenance in the existing audit trail without making
  // a secondary audit-write failure undo the already-persisted document.
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: session.user.id,
        actorRole: "CANDIDAT",
        action: "CANDIDATE_DOCUMENT_UPLOAD",
        targetType: "CANDIDATE_DOCUMENT",
        targetId: persistedDocument.id,
        details: {
          candidateId: profile.id,
          fileName: name.slice(0, 180),
          docType,
          provenance: "CANDIDATE_SELF_UPLOAD",
        },
      },
    });
  } catch (auditError) {
    console.warn("[uploadCandidateDocument] unable to record upload provenance", auditError instanceof Error ? auditError.name : "UnknownError");
  }

  if (quarantined) {
    await prisma.ownerNotification.create({ data: {
      title: "⚠️ Document en quarantaine antivirus",
      message: `Document ${name.slice(0, 120)} en attente de contrôle antivirus : ni partagé ni analysé avant un scan propre. Vérifiez État antivirus.`,
      senderRole: "CANDIDAT",
    } }).catch(() => undefined);
  }
  try {
    if (isCv && !quarantined) {
    const taxonomyRows = await prisma.jobCategory.findMany({
      where: { isActive: true },
      select: { code: true, name: true, parent: { select: { code: true } } },
      orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    });
    const taxonomy = taxonomyRows.map((row) => {
      const rawName = row.name;
      const nameValue =
        typeof rawName === "string"
          ? rawName
          : rawName && typeof rawName === "object" && "fr" in rawName && typeof (rawName as { fr?: unknown }).fr === "string"
            ? String((rawName as { fr: string }).fr)
            : row.code;
      return { code: row.code, name: nameValue, parentCode: row.parent?.code ?? null };
    });

    try {
      analysis = await analyzeCvDocument({
        fileName: file.name,
        mimeType,
        buffer,
        taxonomy,
      });
    } catch (error) {
      console.error("[uploadCandidateDocument] CV analysis failed", error instanceof Error ? error.name : "UnknownError");
      await recordTechnicalIncident({ module: "CV", event: "CV_ANALYSIS_FAILED", severity: "MEDIUM", route: "/espace/candidat", summary: "L’analyse automatique du CV a échoué après sauvegarde du fichier." });
    }

    if (analysis) {
      const cvAnalysis = analysis;
      const currentSkills = Array.isArray(profile.skills)
        ? profile.skills.filter((value): value is string => typeof value === "string")
        : [];
      const mergedSkills = [...new Set([...currentSkills, ...cvAnalysis.skills])];

      const primaryCategory = cvAnalysis.primaryCategoryCode
        ? taxonomyRows.find((row) => row.code === cvAnalysis.primaryCategoryCode && !row.parent)
        : null;
      const resolvedSubCategoryCodes = cvAnalysis.subCategoryCodes.length
        ? taxonomyRows
            .filter((row) => cvAnalysis.subCategoryCodes.includes(row.code) && row.parent?.code === cvAnalysis.primaryCategoryCode)
            .map((row) => row.code)
        : [];

      // Aucune fusion automatique silencieuse : l'extraction devient une
      // proposition que le candidat relit, corrige, valide ou rejette.
      // Le profil n'est modifié qu'à la validation explicite.
      const profileProposal = buildCvProfileProposal(cvAnalysis);

      const openJobs = await prisma.job.findMany({
        where: { status: "OPEN" },
        include: {
          jobCategory: { select: { code: true } },
          subCategory: { select: { code: true } },
        },
        take: 500,
      });

      const automaticMatches = openJobs
        .map((job) => ({
          jobId: job.id,
          title: job.title,
          categoryCode: job.jobCategory?.code ?? null,
          subCategoryCode: job.subCategory?.code ?? null,
          score: matchCandidateToJob(
            {
              skills: mergedSkills,
              experienceYears: profile.experienceYears ?? cvAnalysis.experienceYears,
              headline: profile.headline || cvAnalysis.headline,
              bio: profile.bio || cvAnalysis.summary,
              location: profile.location,
              country: profile.country,
              primaryCategoryCode: primaryCategory?.code || cvAnalysis.primaryCategoryCode,
              subCategoryCodes: resolvedSubCategoryCodes,
            },
            {
              requiredSkills: job.requiredSkills,
              requiredExperienceYears: job.requiredExperienceYears,
              title: job.title,
              description: job.description,
              location: job.location,
              categoryCode: job.jobCategory?.code,
              subCategoryCode: job.subCategory?.code,
            }
          ).score,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);

      const analysisPrimaryCode = cvAnalysis.primaryCategoryCode;
      const alternativeCategoryCodes = cvAnalysis.alternativeCategoryCodes.filter((code) => code && code !== analysisPrimaryCode);
      const matchedAlternativeCategoryCodes = [...new Set(
        automaticMatches
          .filter((match) => match.categoryCode && match.categoryCode !== analysisPrimaryCode)
          .map((match) => match.categoryCode as string),
      )].slice(0, 5);

      storedAnalysis = {
        ...analysis,
        alternativeCategoryCodes: [...new Set([...alternativeCategoryCodes, ...matchedAlternativeCategoryCodes])].slice(0, 5),
        suggestedMatches: automaticMatches,
        profileProposal,
        extractionStatus: "ANALYZED",
        analyzedAt: new Date().toISOString(),
      };

      const primaryCode = cvAnalysis.primaryCategoryCode || "A_CLASSER";
      const subCode = cvAnalysis.subCategoryCodes[0] || "GENERAL";
      folderPath = buildCandidateFolder({
        sectorCode: primaryCode,
        professionCode: subCode,
        year: new Date().getFullYear(),
        documentKind: "CV",
      });
      analyzedAt = new Date();
      isPrimaryCv = true;
    } else {
      // CV sans texte extractible (scanné/image) : aucun OCR n'est
      // disponible dans les dépendances actuelles, l'état différé est
      // explicite plutôt qu'un échec silencieux. Le document reste le CV
      // principal et l'analyse pourra être relancée.
      storedAnalysis = {
        extractionStatus: "DEFERRED_SCANNED",
        analysisLimits: "Texte non extractible automatiquement (CV scanné ou image). Analyse différée : déposez une version texte/PDF natif ou complétez votre profil manuellement ; aucune information n'a été inventée ni intégrée au profil.",
        profileProposal: null,
        analyzedAt: new Date().toISOString(),
      };
      analyzedAt = new Date();
      isPrimaryCv = true;
    }
  }

    await prisma.$transaction(async (tx) => {
      if (isCv && isPrimaryCv) {
        await tx.candidateDocument.updateMany({
          where: { candidateId: profile.id, docType: "CV", isPrimaryCv: true },
          data: { isPrimaryCv: false },
        });
      }
      await tx.candidateDocument.update({
        where: { id: persistedDocument.id },
        data: {
          folderPath,
          analysis: storedAnalysis ? JSON.parse(JSON.stringify(storedAnalysis)) : undefined,
          analyzedAt,
          isPrimaryCv,
        },
      });
    });
  } catch (error) {
    console.error("[uploadCandidateDocument] secondary CV processing failed", error instanceof Error ? error.name : "UnknownError");
    await recordTechnicalIncident({
      module: "CV",
      event: "CV_POST_UPLOAD_PROCESSING_FAILED",
      severity: "MEDIUM",
      route: "/espace/candidat",
      summary: "Le CV a été sauvegardé, mais un traitement secondaire a échoué.",
    });
  }

  try { revalidatePath("/espace/candidat"); } catch { /* test context */ }
  return quarantined;
}

export async function applyToJob(jobId: string, notes?: string) {
  let session = getActiveSessionContext();
  if (!session) {
    try { session = await auth(); } catch { /* test context */ }
  }
  const userId = session?.user?.id;
  if (!userId || session?.user?.role !== "CANDIDAT") {
    throw new Error("Vous devez être connecté en tant que candidat pour postuler.");
  }

  const application = await applyCandidateToJob(userId, jobId, notes);
  try {
    revalidatePath("/espace/candidat");
    revalidatePath(`/offres/${jobId}`);
  } catch {
    // revalidatePath only works inside Next.js request lifecycle
  }
  return application;
}

const proposalDecisionSchema = z.object({
  documentId: z.string().trim().min(1).max(120),
  headline: z.string().trim().max(160).optional(),
  skills: z.string().trim().max(3000).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
});

async function loadOwnCvProposal(documentId: string) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CANDIDAT") {
    throw new Error("Vous devez être connecté en tant que candidat.");
  }
  const profile = await prisma.candidateProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile) throw new Error("Profil candidat introuvable.");
  const document = await prisma.candidateDocument.findFirst({
    where: { id: documentId, candidateId: profile.id, docType: "CV" },
    select: { id: true, analysis: true },
  });
  if (!document) throw new Error("CV introuvable dans votre dossier.");
  const proposal = parseCvProfileProposal(document.analysis);
  if (!proposal) throw new Error("Aucune proposition d'intégration n'est associée à ce CV.");
  if (proposal.status !== "PENDING_VALIDATION") {
    throw new Error("Cette proposition a déjà été traitée.");
  }
  return { actorUserId: session.user.id, profile, document, proposal };
}

/**
 * Validation explicite par le candidat de la proposition d'extraction CV,
 * avec ses corrections éventuelles. C'est le seul chemin qui applique les
 * informations extraites au profil.
 */
export async function validateCvProfileProposal(formData: FormData) {
  const parsed = proposalDecisionSchema.safeParse({
    documentId: String(formData.get("documentId") ?? ""),
    headline: asOptional(formData.get("headline")),
    skills: asOptional(formData.get("skills")),
    experienceYears: asOptional(formData.get("experienceYears")),
  });
  if (!parsed.success) throw new Error("Corrections invalides.");
  const { actorUserId, profile, document, proposal } = await loadOwnCvProposal(parsed.data.documentId);

  const currentSkills = Array.isArray(profile.skills)
    ? profile.skills.filter((value): value is string => typeof value === "string")
    : [];
  const merged = applyValidatedProposal(
    {
      headline: profile.headline,
      bio: profile.bio,
      location: profile.location,
      country: profile.country,
      skills: currentSkills,
      experienceYears: profile.experienceYears,
    },
    proposal,
    {
      headline: parsed.data.headline ?? null,
      skills: parsed.data.skills ? csv(parsed.data.skills) : undefined,
      experienceYears: parsed.data.experienceYears ?? null,
    },
  );

  let primaryCategoryId = profile.primaryCategoryId;
  let subCategoryIds = Array.isArray(profile.subCategoryIds)
    ? profile.subCategoryIds.filter((value): value is string => typeof value === "string")
    : [];
  if (proposal.primaryCategoryCode) {
    const primary = await prisma.jobCategory.findFirst({
      where: { code: proposal.primaryCategoryCode, isActive: true, parentId: null },
      select: { id: true },
    });
    if (primary) {
      primaryCategoryId = primary.id;
      if (proposal.subCategoryCodes.length) {
        const subs = await prisma.jobCategory.findMany({
          where: { code: { in: proposal.subCategoryCodes }, isActive: true, parentId: primary.id },
          select: { id: true },
        });
        if (subs.length) subCategoryIds = subs.map((row) => row.id);
      }
    }
  }

  const decidedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.candidateProfile.update({
      where: { id: profile.id },
      data: {
        headline: merged.headline,
        bio: merged.bio,
        location: merged.location,
        country: merged.country,
        skills: merged.skills,
        experienceYears: merged.experienceYears,
        primaryCategoryId,
        subCategoryIds,
      },
    });
    const analysis = (document.analysis ?? {}) as Record<string, unknown>;
    await tx.candidateDocument.update({
      where: { id: document.id },
      data: {
        analysis: JSON.parse(JSON.stringify({
          ...analysis,
          profileProposal: { ...proposal, status: "VALIDATED", decidedAt: decidedAt.toISOString() },
        })),
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "CANDIDAT",
        action: "CANDIDATE_CV_PROPOSAL_VALIDATED",
        targetType: "CANDIDATE_DOCUMENT",
        targetId: document.id,
        details: { candidateId: profile.id, skillsCount: merged.skills.length },
      },
    });
  });
  try { revalidatePath("/espace/candidat"); } catch { /* test context */ }
}

/** Rejet explicite : le profil reste inchangé, la décision est tracée. */
export async function rejectCvProfileProposal(formData: FormData) {
  const documentId = String(formData.get("documentId") ?? "").trim();
  if (!documentId) throw new Error("Document manquant.");
  const { actorUserId, profile, document, proposal } = await loadOwnCvProposal(documentId);
  const decidedAt = new Date();
  await prisma.$transaction(async (tx) => {
    const analysis = (document.analysis ?? {}) as Record<string, unknown>;
    await tx.candidateDocument.update({
      where: { id: document.id },
      data: {
        analysis: JSON.parse(JSON.stringify({
          ...analysis,
          profileProposal: { ...proposal, status: "REJECTED", decidedAt: decidedAt.toISOString() },
        })),
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "CANDIDAT",
        action: "CANDIDATE_CV_PROPOSAL_REJECTED",
        targetType: "CANDIDATE_DOCUMENT",
        targetId: document.id,
        details: { candidateId: profile.id },
      },
    });
  });
  try { revalidatePath("/espace/candidat"); } catch { /* test context */ }
}

/**
 * Feedback matching : le candidat écarte une offre recommandée avec un motif
 * (liste fermée + commentaire optionnel borné). Réversible, sans décision
 * automatique ; le motif reste interne au cabinet et n'est jamais transmis
 * à l'entreprise. La clé de persistance dérive uniquement de la session.
 */
export async function dismissRecommendedJob(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CANDIDAT") {
    throw new Error("Accès réservé au candidat connecté.");
  }
  const jobId = String(formData.get("jobId") ?? "").trim();
  const job = await prisma.job.findFirst({
    where: { id: jobId, status: "OPEN" },
    select: { id: true },
  });
  if (!job) throw new Error("Cette offre n'est plus ouverte.");

  const dismissed = await dismissOffer(
    systemSettingJobFeedbackStore,
    { userId: session.user.id, role: session.user.role },
    {
      jobId,
      reason: String(formData.get("reason") ?? ""),
      comment: String(formData.get("comment") ?? ""),
    },
  );
  const entry = dismissed.find((item) => item.jobId === jobId);
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: session.user.id,
        actorRole: "CANDIDAT",
        action: "CANDIDATE_JOB_FEEDBACK_DISMISSED",
        targetType: "JOB",
        targetId: jobId,
        // Motif codé uniquement : le commentaire libre n'est pas journalisé.
        details: { reason: entry?.reason ?? null },
      },
    });
  } catch {
    // L'audit ne doit pas faire échouer le choix du candidat.
  }
  try {
    revalidatePath("/espace/candidat");
    revalidatePath("/espace/candidat/offres");
  } catch { /* test context */ }
}

/** Réaffiche une offre précédemment écartée dans les recommandations. */
export async function restoreDismissedJob(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CANDIDAT") {
    throw new Error("Accès réservé au candidat connecté.");
  }
  const jobId = String(formData.get("jobId") ?? "").trim();
  await restoreOffer(
    systemSettingJobFeedbackStore,
    { userId: session.user.id, role: session.user.role },
    { jobId },
  );
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: session.user.id,
        actorRole: "CANDIDAT",
        action: "CANDIDATE_JOB_FEEDBACK_RESTORED",
        targetType: "JOB",
        targetId: jobId,
        details: {},
      },
    });
  } catch {
    // L'audit ne doit pas faire échouer le choix du candidat.
  }
  try {
    revalidatePath("/espace/candidat");
    revalidatePath("/espace/candidat/offres");
  } catch { /* test context */ }
}

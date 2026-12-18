import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { fetchGlobalJobs, fetchGlobalCandidates, fetchFranceTravailJobs, isFranceTravailConfigured, dedupeGlobalJobs, describeJobSource, getConfiguredSourcesAsync, shouldFallbackToInternalCandidatePool, type GlobalJobItem } from "@/lib/sourcing/global";
import { qualifyAndMatchExternalOffer } from "@/lib/jobs/offer-pipeline";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";
import { readBatchOffset, writeBatchOffset } from "@/lib/sourcing/batch-state";
import { selectBatchWindow } from "@/lib/sourcing/batch-window";
import { shouldPreserveSourcedCandidateStatus, shouldRematchSourcedCandidate } from "@/lib/sourcing/candidate-status";
import {
  getBestSourcedCandidateMatchScore,
} from "@/lib/sourcing/candidate-matching-status";

export async function markExpiredGlobalJobs() {
  const now = new Date();
  const updated = await prisma.externalJobOpportunity.updateMany({
    where: {
      closingAt: { lt: now },
      status: { notIn: ["EXPIRED", "ARCHIVED", "REJECTED"] },
    },
    data: {
      status: "EXPIRED",
      updatedAt: now,
    },
  });
  return updated.count;
}

/** Rétention des signaux publics sans consentement : 90 jours, puis purge. */
export const PUBLIC_SIGNAL_RETENTION_DAYS = 90;
export const PUBLIC_SIGNAL_CONSENT_STATUS = "NOT_CONSENTED";

export async function ingestGlobalJobs(sourceUrl: string, actorUserId: string, options?: { maxItems?: number; filterTerms?: string[]; filterCountry?: string }) {
  const fetchedItems = await fetchGlobalJobs(sourceUrl);
  return ingestJobItems(fetchedItems, sourceUrl, actorUserId, options);
}

/** France Travail (API officielle) : inactif sans identifiants serveur, jamais de scraping. */
export async function ingestFranceTravailJobs(actorUserId: string, options?: { maxItems?: number }) {
  if (!isFranceTravailConfigured()) {
    return { configured: false as const, sourceUrl: "france-travail:offres-emploi-v2", fetched: 0, created: 0, updated: 0, duplicatesSkipped: 0 };
  }
  const fetchedItems = await fetchFranceTravailJobs();
  if (!fetchedItems) {
    return { configured: false as const, sourceUrl: "france-travail:offres-emploi-v2", fetched: 0, created: 0, updated: 0, duplicatesSkipped: 0 };
  }
  const result = await ingestJobItems(fetchedItems, "france-travail:offres-emploi-v2", actorUserId, options);
  return { configured: true as const, ...result };
}

async function ingestJobItems(fetchedRawItems: GlobalJobItem[], sourceUrl: string, actorUserId: string, options?: { maxItems?: number; filterTerms?: string[]; filterCountry?: string }) {
  const deduped = dedupeGlobalJobs(fetchedRawItems);
  const fetchedItems = deduped.items;
  const duplicatesSkipped = deduped.duplicates;
  const sourceDescriptor = describeJobSource(sourceUrl);
  const terms = (options?.filterTerms ?? []).map((term) => term.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()).filter(Boolean);
  const countryTerm = options?.filterCountry?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const items = terms.length || countryTerm
    ? fetchedItems.filter((item) => {
        const haystack = [item.title, item.description, item.companyName, item.categoryCode, item.subCategoryCode, item.country, item.city, ...(item.skills ?? [])]
          .filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        return (!terms.length || terms.some((term) => haystack.includes(term))) && (!countryTerm || haystack.includes(countryTerm));
      })
    : fetchedItems;
  const maxItems = Math.min(20, Math.max(1, options?.maxItems ?? 20));
  const criteriaParts = [...terms.slice().sort(), ...(countryTerm ? [`country=${countryTerm}`] : [])];
  const criteriaKey = criteriaParts.length ? `:${encodeURIComponent(criteriaParts.join("|"))}` : "";
  const batchKey = `sourcing:global-jobs-batch:${encodeURIComponent(sourceUrl)}${criteriaKey}`;
  const offset = await readBatchOffset(batchKey, items.length);
  const batch = items.length > maxItems
    ? Array.from({ length: maxItems }, (_, index) => items[(offset + index) % items.length])
    : items;
  let created = 0, updated = 0, qualified = 0, matched = 0, expired = 0;
  const offerIds: string[] = [];
  const now = new Date();

  for (const item of batch) {
    const publishedAt = item.publishedAt ? new Date(item.publishedAt) : null;
    const closingAt = item.closingAt ? new Date(item.closingAt) : null;
    const isExpired = Boolean(closingAt && closingAt < now);
    if (isExpired) expired++;

    const sourceCollectedAt = new Date();
    const provenance = {
      sourceKind: item.sourceKind ?? sourceDescriptor.kind,
      sourceLabel: sourceDescriptor.label,
      source: item.source,
      sourceUrl: item.sourceUrl ?? null,
      collectedAt: sourceCollectedAt.toISOString(),
      publishedAt: item.publishedAt ?? null,
    };
    const rawRecord = item.raw && typeof item.raw === "object" && !Array.isArray(item.raw)
      ? JSON.parse(JSON.stringify(item.raw)) as Record<string, unknown>
      : { value: item.raw === undefined ? null : JSON.parse(JSON.stringify(item.raw)) };
    const rawData = { ...rawRecord, _provenance: provenance } as Prisma.InputJsonValue;
    const country = item.country ?? sourceDescriptor.defaultCountry;

    const existing = await prisma.externalJobOpportunity.findUnique({
      where: { source_externalId: { source: item.source, externalId: item.externalId } },
      select: { id: true, status: true },
    });

    const targetStatus = isExpired
      ? "EXPIRED"
      : existing?.status && ["QUALIFIED", "OUT_OF_SCOPE", "ARCHIVED", "REJECTED"].includes(existing.status)
      ? existing.status
      : "DETECTED";

    const saved = await prisma.externalJobOpportunity.upsert({
      where: { source_externalId: { source: item.source, externalId: item.externalId } },
      create: {
        externalId: item.externalId,
        source: item.source,
        sourceUrl: item.sourceUrl,
        sourceType: "PUBLIC_JOB_SOURCE",
        sourceCollectedAt,
        title: item.title,
        companyName: item.companyName,
        country,
        city: item.city,
        categoryCode: item.categoryCode,
        subCategoryCode: item.subCategoryCode,
        skills: item.skills,
        experienceYears: item.experienceYears,
        language: item.language,
        salary: item.salary,
        publishedAt,
        closingAt,
        description: item.description,
        rawData,
        status: targetStatus,
      },
      update: {
        sourceUrl: item.sourceUrl,
        sourceType: "PUBLIC_JOB_SOURCE",
        sourceCollectedAt,
        title: item.title,
        companyName: item.companyName,
        country,
        city: item.city,
        categoryCode: item.categoryCode,
        subCategoryCode: item.subCategoryCode,
        skills: item.skills,
        experienceYears: item.experienceYears,
        language: item.language,
        salary: item.salary,
        publishedAt,
        closingAt,
        description: item.description,
        rawData,
        status: targetStatus,
        updatedAt: now,
      },
      select: { id: true, status: true },
    });

    offerIds.push(saved.id);
    if (existing) updated++; else created++;

    if (!isExpired && (!existing || ["DETECTED", "A_QUALIFIER"].includes(existing.status))) {
      try {
        const qRes = await qualifyAndMatchExternalOffer(saved.id);
        if (qRes.qualified) {
          qualified++;
          if (qRes.matchesCount > 0) matched++;
        }
      } catch (err) {
        console.warn("[ingestGlobalJobs] Auto qualification error for job", saved.id, err);
      }
    }
  }

  if (items.length > 0 && batch.length > 0) await writeBatchOffset(batchKey, offset + batch.length, items.length);

  const sweptExpired = await markExpiredGlobalJobs();

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "SYSTEM",
      action: "GLOBAL_JOB_SOURCING",
      targetType: "EXTERNAL_JOB_SOURCE",
      details: { sourceUrl, sourceKind: sourceDescriptor.kind, fetched: batch.length, sourceTotal: items.length, fetchedBeforeFilter: fetchedItems.length, duplicatesSkipped, filterTerms: terms, batchLimit: maxItems, created, updated, qualified, matched, expired, sweptExpired },
    },
  });

  return { sourceUrl, sourceKind: sourceDescriptor.kind, fetched: batch.length, sourceTotal: items.length, duplicatesSkipped, batchLimit: maxItems, created, updated, qualified, matched, expired, sweptExpired, offerIds };
}

async function rematchSourcedCandidateAgainstQualifiedOffers(candidateId: string) {
  const candidate = await prisma.sourcedCandidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true, status: true, source: true, consentStatus: true, skills: true, experienceYears: true,
      matchingScore: true,
      headline: true, location: true, matchingDetails: true,
    },
  });
  if (!candidate || !shouldRematchSourcedCandidate(candidate.status) ||
      (candidate.source === "PLATFORM_CV_INTAKE" && candidate.consentStatus !== "AUTHORIZED")) {
    return { candidateId, evaluated: 0, matches: 0, bestScore: 0 };
  }

  const offers = await prisma.externalJobOpportunity.findMany({
    where: { status: { in: ["QUALIFIED", "MATCHING"] } },
    select: {
      id: true, title: true, description: true, country: true, city: true,
      skills: true, experienceYears: true, categoryCode: true, subCategoryCode: true, source: true,
    },
    orderBy: { sourceCollectedAt: "desc" },
    take: 250,
  });

  const matches = offers
    .map((offer) => {
      const result = matchCandidateToJob(
        {
          skills: candidate.skills,
          experienceYears: candidate.experienceYears,
          headline: candidate.headline,
          location: [candidate.location, (candidate.matchingDetails as Record<string, unknown> | null)?.country].filter((v): v is string => typeof v === "string" && Boolean(v.trim())).join(", ") || null,
        },
        {
          requiredSkills: offer.skills,
          requiredExperienceYears: offer.experienceYears,
          title: offer.title,
          description: offer.description,
          location: [offer.city, offer.country].filter(Boolean).join(", ") || null,
          country: offer.country,
          categoryCode: offer.categoryCode,
          subCategoryCode: offer.subCategoryCode,
        },
      );
      return {
        externalJobId: offer.id,
        title: offer.title,
        score: result.score,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        categoryMatchLevel: result.categoryMatchLevel,
        reasons: result.reasons,
        source: offer.source,
      };
    })
    .filter((match) => match.score >= 25)
    .sort((a, b) => b.score - a.score);

  const previousDetails =
    candidate.matchingDetails && typeof candidate.matchingDetails === "object" && !Array.isArray(candidate.matchingDetails)
      ? candidate.matchingDetails as Record<string, unknown>
      : {};
  const bestMatchScore = getBestSourcedCandidateMatchScore(matches);
  const retainedJobMatchScore = typeof previousDetails.jobId === "string" && (candidate.matchingScore ?? 0) > 0
    ? candidate.matchingScore
    : null;

  const updated = await prisma.sourcedCandidate.updateMany({
    where: candidate.source === "PLATFORM_CV_INTAKE"
      ? { id: candidate.id, consentStatus: "AUTHORIZED" }
      : { id: candidate.id },
    data: {
      matchingScore: bestMatchScore ?? retainedJobMatchScore,
      matchingDetails: {
        ...previousDetails,
        mode: previousDetails.mode || "CANDIDATE_TO_OFFER",
        rematchedAt: new Date().toISOString(),
        offersEvaluated: offers.length,
        matchedOffers: matches.slice(0, 20),
        humanValidated: candidate.status === "VALIDATED",
      } as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    candidateId: candidate.id,
    evaluated: offers.length,
    matches: updated.count ? matches.length : 0,
    bestScore: updated.count ? bestMatchScore ?? retainedJobMatchScore ?? 0 : 0,
  };
}

export async function refreshProactiveCandidatePool(actorUserId: string) {
  const demandRows = await prisma.externalJobOpportunity.findMany({
    where: {
      status: { in: ["QUALIFIED", "MATCHING"] },
    },
    select: { skills: true, categoryCode: true, subCategoryCode: true },
    orderBy: { sourceCollectedAt: "desc" },
    take: 200,
  });

  const demand = new Map<string, number>();
  for (const row of demandRows) {
    for (const skill of Array.isArray(row.skills) ? row.skills : []) {
      if (typeof skill !== "string" || !skill.trim()) continue;
      const key = skill.trim().toLowerCase();
      demand.set(key, (demand.get(key) ?? 0) + 1);
    }
  }
  const topDemand = [...demand.entries()].sort((a, b) => b[1] - a[1]).slice(0, 50);

  const candidateWhere = { status: "ACTIVE" as const };
  const candidateSourceTotal = await prisma.candidateProfile.count({ where: candidateWhere });
  const candidateBatchKey = "sourcing:proactive-pool-batch";
  const candidateOffset = await readBatchOffset(candidateBatchKey, candidateSourceTotal);
  const candidateBatchLimit = 10;
  const candidateWindow = selectBatchWindow(candidateSourceTotal, candidateOffset, candidateBatchLimit);
  const candidateBatch = candidateWindow.take > 0
    ? await prisma.candidateProfile.findMany({
        where: candidateWhere,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: candidateWindow.skip,
        take: candidateWindow.take,
        include: { user: { select: { name: true } } },
      })
    : [];

  let created = 0;
  let updated = 0;
  for (const candidate of candidateBatch) {
    const candidateSkills = Array.isArray(candidate.skills)
      ? candidate.skills.filter((v): v is string => typeof v === "string").map((v) => v.toLowerCase())
      : [];
    const demandMatches = topDemand.filter(([skill]) => candidateSkills.includes(skill));
    const demandScore = demandMatches.reduce((sum, [, weight]) => sum + weight, 0);
    const potentialScore = Math.min(100, demandScore * 5 + Math.min(20, (candidate.experienceYears ?? 0) * 2) + (candidate.headline ? 10 : 0));
    const matchingDetails = {
      mode: "PROACTIVE_TALENT_POOL",
      demandScore,
      potentialScore,
      matchedDemandSkills: demandMatches.slice(0, 10).map(([skill]) => skill),
      humanValidated: false,
    } as unknown as Prisma.InputJsonValue;

    const externalId = `platform:${candidate.id}`;
    const existing = await prisma.sourcedCandidate.findUnique({
      where: { source_externalId: { source: "PLATFORM_CVTHEQUE", externalId } },
      select: { id: true, status: true },
    });
    const finished = existing && shouldPreserveSourcedCandidateStatus(existing.status);
    const data = {
      source: "PLATFORM_CVTHEQUE",
      sourceProfileUrl: null,
      sourceCollectedAt: new Date(),
      name: candidate.user.name || null,
      headline: candidate.headline || null,
      location: candidate.location || candidate.country || null,
      skills: candidateSkills.length ? (candidateSkills as unknown as Prisma.InputJsonValue) : undefined,
      experienceYears: candidate.experienceYears ?? null,
      matchingScore: potentialScore,
      matchingDetails,
      notes: "Viviers proactif : candidat classé selon la demande du marché, sans contact automatique.",
      createdByUserId: actorUserId,
    };

    if (existing) {
      await prisma.sourcedCandidate.update({
        where: { id: existing.id },
        data: { ...data, status: finished ? existing.status : "DETECTED", updatedAt: new Date() },
      });
      // A human-reviewed status must not suppress technical rematching.
      if (shouldRematchSourcedCandidate(existing.status)) {
        await rematchSourcedCandidateAgainstQualifiedOffers(existing.id);
      }
      updated++;
    } else {
      const createdCandidate = await prisma.sourcedCandidate.create({ data: { ...data, externalId, status: "DETECTED" } });
      await rematchSourcedCandidateAgainstQualifiedOffers(createdCandidate.id);
      created++;
    }
  }

  if (candidateSourceTotal > 0 && candidateBatch.length > 0) {
    await writeBatchOffset(candidateBatchKey, candidateOffset + candidateBatch.length, candidateSourceTotal);
  }

  let internalCvIntakeSync: Awaited<ReturnType<typeof ingestAnalyzedCvIntakes>> | null = null;
  try {
    // Keep already-analyzed, unlinked CV imports in the sourcing pool on the scheduled path too,
    // not only when an OWNER manually launches a proactive search.
    internalCvIntakeSync = await ingestAnalyzedCvIntakes(actorUserId, 20);
  } catch (error) {
    console.warn("[proactive candidate pool CV intake sync] failed", error instanceof Error ? error.name : "UnknownError");
  }

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "SYSTEM",
      action: "GLOBAL_CANDIDATE_SOURCING",
      targetType: "PROACTIVE_TALENT_POOL",
      details: {
        mode: "PROACTIVE_TALENT_POOL",
        demandSignals: topDemand.slice(0, 20).map(([skill, count]) => ({ skill, count })),
        candidatesEvaluated: candidateBatch.length,
        candidateSourceTotal,
        batchLimit: candidateBatchLimit,
        created,
        updated,
        humanValidated: false,
        internalCvIntakes: internalCvIntakeSync ? { sourceTotal: internalCvIntakeSync.sourceTotal, batchFetched: internalCvIntakeSync.batchFetched, synced: internalCvIntakeSync.synced, skipped: internalCvIntakeSync.skipped, matched: internalCvIntakeSync.matched } : { failed: true },
      },
    },
  });

  return { mode: "PROACTIVE_TALENT_POOL", demandSignals: topDemand.length, candidatesEvaluated: candidateBatch.length, candidateSourceTotal, batchLimit: candidateBatchLimit, created, updated, internalCvIntakes: internalCvIntakeSync ? { sourceTotal: internalCvIntakeSync.sourceTotal, batchFetched: internalCvIntakeSync.batchFetched, synced: internalCvIntakeSync.synced, skipped: internalCvIntakeSync.skipped, matched: internalCvIntakeSync.matched } : { failed: true } };
}

export async function ingestAnalyzedCvIntakes(actorUserId: string, maxItems = 20, intakeIds?: string[]) {
  const take = Math.min(20, Math.max(1, Math.trunc(maxItems)));
  const intakeWhere = { status: "ANALYSE_OK", candidateId: null, matching: { path: ["consent", "status"], equals: "AUTHORIZED" }, ...(intakeIds?.length ? { id: { in: intakeIds } } : {}) };
  const sourceTotal = await prisma.cvIntake.count({ where: intakeWhere });
  const intakes = await prisma.cvIntake.findMany({
    where: intakeWhere,
    orderBy: [{ analyzedAt: "desc" }, { createdAt: "desc" }],
    take,
    select: { id: true, candidateName: true, analysis: true, matching: true, analyzedAt: true, updatedAt: true },
  });

  const candidateIds: string[] = [];
  const createdCandidateIds: string[] = [];
  let skipped = 0;
  let matched = 0;

  for (const intake of intakes) {
    const externalId = `cv-intake:${intake.id}`;
    const syncedIntake = await prisma.$transaction(async (tx) => {
      const locked = await tx.cvIntake.updateMany({
        where: {
          id: intake.id,
          status: "ANALYSE_OK",
          candidateId: null,
          matching: { path: ["consent", "status"], equals: "AUTHORIZED" },
        },
        data: { updatedAt: new Date() },
      });
      if (!locked.count) return null;

      const currentIntake = await tx.cvIntake.findUnique({
        where: { id: intake.id },
        select: { id: true, candidateName: true, analysis: true, matching: true, analyzedAt: true, updatedAt: true },
      });
      if (!currentIntake) return null;
      const analysis = currentIntake.analysis && typeof currentIntake.analysis === "object" && !Array.isArray(currentIntake.analysis)
        ? currentIntake.analysis as Record<string, unknown>
        : null;
      if (!analysis || !Array.isArray(analysis.skills) || !Array.isArray(analysis.subCategoryCodes) ||
          !Object.prototype.hasOwnProperty.call(analysis, "primaryCategoryCode")) {
        return { invalidAnalysis: true as const };
      }

      const existing = await tx.sourcedCandidate.findUnique({
        where: { source_externalId: { source: "PLATFORM_CV_INTAKE", externalId } },
        select: { id: true, status: true, consentStatus: true, matchingDetails: true },
      });
      const intakeMatching = currentIntake.matching && typeof currentIntake.matching === "object" && !Array.isArray(currentIntake.matching) ? currentIntake.matching as Record<string, unknown> : {};
      const intakeConsent = intakeMatching.consent && typeof intakeMatching.consent === "object" && !Array.isArray(intakeMatching.consent) ? intakeMatching.consent as Record<string, unknown> : {};
      const previousDetails = existing?.matchingDetails && typeof existing.matchingDetails === "object" && !Array.isArray(existing.matchingDetails) ? existing.matchingDetails as Record<string, unknown> : {};
      const wasConsentRevoked = typeof previousDetails.consentRevokedAt === "string";
      const finished = Boolean(existing && !wasConsentRevoked && shouldPreserveSourcedCandidateStatus(existing.status));
      const skills = analysis.skills.filter((value): value is string => typeof value === "string");
      const locationParts = [analysis.location, analysis.country].filter((value): value is string => typeof value === "string" && Boolean(value.trim()));
      const data = {
        source: "PLATFORM_CV_INTAKE",
        consentStatus: "AUTHORIZED",
        sourceProfileUrl: null,
        sourceCollectedAt: currentIntake.analyzedAt || currentIntake.updatedAt,
        name: currentIntake.candidateName || null,
        headline: typeof analysis.headline === "string" ? analysis.headline : null,
        location: locationParts.join(", ") || null,
        skills: skills as unknown as Prisma.InputJsonValue,
        experienceYears: typeof analysis.experienceYears === "number" && Number.isFinite(analysis.experienceYears)
          ? Math.max(0, Math.min(60, Math.trunc(analysis.experienceYears)))
          : null,
        matchingDetails: {
          mode: "ANALYZED_CV_INTAKE",
          cvAnalyzed: true,
          humanValidated: false,
          consentStatus: "AUTHORIZED",
          consentVerifiedAt: typeof intakeConsent.verifiedAt === "string" ? intakeConsent.verifiedAt : null,
          consentEvidence: typeof intakeConsent.evidence === "string" ? intakeConsent.evidence : null,
          analyzedAt: currentIntake.analyzedAt?.toISOString() || null,
        } as unknown as Prisma.InputJsonValue,
        notes: "CV importé en interne après vérification de l’autorisation par l’OWNER. Matching indicatif ; validation humaine obligatoire ; aucun contact automatique.",
        createdByUserId: actorUserId,
      };

      const saved = await tx.sourcedCandidate.upsert({
        where: { source_externalId: { source: "PLATFORM_CV_INTAKE", externalId } },
        create: { ...data, externalId, status: "DETECTED" },
        update: { ...data, status: finished ? existing!.status : "DETECTED", updatedAt: new Date() },
        select: { id: true },
      });
      return { saved, existing, currentIntake, intakeMatching, intakeConsent, wasConsentRevoked };
    });
    if (!syncedIntake) {
      skipped++;
      continue;
    }
    if ("invalidAnalysis" in syncedIntake) {
      skipped++;
      continue;
    }

    candidateIds.push(syncedIntake.saved.id);
    if (!syncedIntake.existing) createdCandidateIds.push(syncedIntake.saved.id);
    const currentDetails = syncedIntake.existing?.matchingDetails && typeof syncedIntake.existing.matchingDetails === "object" && !Array.isArray(syncedIntake.existing.matchingDetails)
      ? syncedIntake.existing.matchingDetails as Record<string, unknown>
      : {};
    if (syncedIntake.wasConsentRevoked || !Array.isArray(currentDetails.matchedOffers) || typeof currentDetails.rematchedAt !== "string") {
      const rematch = await rematchSourcedCandidateAgainstQualifiedOffers(syncedIntake.saved.id);
      matched += rematch.matches;
      const refreshed = await prisma.sourcedCandidate.findUnique({ where: { id: syncedIntake.saved.id }, select: { matchingDetails: true } });
      const refreshedDetails = refreshed?.matchingDetails && typeof refreshed.matchingDetails === "object" && !Array.isArray(refreshed.matchingDetails) ? refreshed.matchingDetails as Record<string, unknown> : {};
      const matchedOffers = Array.isArray(refreshedDetails.matchedOffers) ? refreshedDetails.matchedOffers.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)) : [];
      await prisma.$transaction(async (tx) => {
        const locked = await tx.cvIntake.updateMany({
          where: { id: intake.id, matching: { path: ["consent", "status"], equals: "AUTHORIZED" } },
          data: { updatedAt: new Date() },
        });
        if (!locked.count) return;
        const latestIntake = await tx.cvIntake.findUnique({ where: { id: intake.id }, select: { matching: true } });
        const latestMatching = latestIntake?.matching && typeof latestIntake.matching === "object" && !Array.isArray(latestIntake.matching) ? latestIntake.matching as Record<string, unknown> : {};
        const latestConsent = latestMatching.consent && typeof latestMatching.consent === "object" && !Array.isArray(latestMatching.consent) ? latestMatching.consent as Record<string, unknown> : {};
        if (latestConsent.status !== "AUTHORIZED") return;
        await tx.cvIntake.update({
          where: { id: intake.id },
          data: { matching: ({ ...latestMatching, source: "AUTHORIZED_EXTERNAL_OFFERS", suggestedMatches: matchedOffers.slice(0, 20).map((item) => ({ jobId: typeof item.externalJobId === "string" ? item.externalJobId : "", title: typeof item.title === "string" ? item.title : "", score: typeof item.score === "number" ? item.score : 0 })), generatedAt: new Date().toISOString(), consentVerified: true } as Prisma.InputJsonValue) },
        });
      });
    }
  }

  return { candidateIds, createdCandidateIds, sourceTotal, batchFetched: intakes.length, synced: candidateIds.length, skipped, matched };
}

export type CandidateSourcingFilter = {
  query?: string;
  skills?: string[];
  country?: string;
  jobId?: string;
};

async function ingestPlatformCvthequeCandidates(
  actorUserId: string,
  options?: { maxItems?: number; filter?: CandidateSourcingFilter },
) {
  const maxItems = Math.min(20, Math.max(1, options?.maxItems ?? 10));
  const filter = options?.filter;
  const candidates = await prisma.candidateProfile.findMany({
    where: { status: "ACTIVE" },
    include: { user: { select: { name: true } } },
    take: 1000,
  });

  const filteredCandidates = candidates.filter((candidate) => {
    if (filter?.query) {
      const q = filter.query.toLowerCase().trim();
      const matchHeadline = (candidate.headline || "").toLowerCase().includes(q);
      const matchSkills = (Array.isArray(candidate.skills) ? candidate.skills : [])
        .some((skill) => typeof skill === "string" && skill.toLowerCase().includes(q));
      if (!matchHeadline && !matchSkills) return false;
    }
    if (filter?.country) {
      const target = filter.country.toLowerCase().trim();
      const location = [candidate.country, candidate.location].filter(Boolean).join(" ").toLowerCase();
      if (!location.includes(target)) return false;
    }
    if (filter?.skills?.length) {
      const candidateSkills = (Array.isArray(candidate.skills) ? candidate.skills : [])
        .filter((skill): skill is string => typeof skill === "string")
        .map((skill) => skill.toLowerCase());
      if (!filter.skills.some((skill) => candidateSkills.includes(skill.toLowerCase()))) return false;
    }
    return true;
  });

  const candidateBatch = filteredCandidates.slice(0, maxItems);
  let created = 0;
  let updated = 0;
  let matched = 0;
  const candidateIds: string[] = [];
  const createdCandidateIds: string[] = [];

  for (const candidate of candidateBatch) {
    const externalId = `platform:${candidate.id}`;
    const data = {
      source: "PLATFORM_CVTHEQUE",
      sourceProfileUrl: null,
      sourceCollectedAt: new Date(),
      name: candidate.user.name || null,
      headline: candidate.headline || null,
      location: [candidate.location, candidate.country].filter((value): value is string => typeof value === "string" && Boolean(value.trim())).join(", ") || null,
      skills: candidate.skills && Array.isArray(candidate.skills)
        ? candidate.skills as Prisma.InputJsonValue
        : undefined,
      experienceYears: candidate.experienceYears ?? null,
      notes: "Projection interne de la CVthèque : utilisée pour le matching, jamais contactée automatiquement.",
      createdByUserId: actorUserId,
    };

    const existing = await prisma.sourcedCandidate.findUnique({
      where: { source_externalId: { source: "PLATFORM_CVTHEQUE", externalId } },
      select: { id: true, status: true },
    });

    if (existing) {
      const isFinished = shouldPreserveSourcedCandidateStatus(existing.status);
      await prisma.sourcedCandidate.update({
        where: { id: existing.id },
        data: {
          ...data,
          status: isFinished ? existing.status : "DETECTED",
          updatedAt: new Date(),
        },
      });
      // Keep the workflow status intact while refreshing technical match results.
      if (shouldRematchSourcedCandidate(existing.status)) {
        const rematch = await rematchSourcedCandidateAgainstQualifiedOffers(existing.id);
        matched += rematch.matches;
      }
      updated++;
      candidateIds.push(existing.id);
    } else {
      const saved = await prisma.sourcedCandidate.create({
        data: { ...data, externalId, status: "DETECTED" },
      });
      const rematch = await rematchSourcedCandidateAgainstQualifiedOffers(saved.id);
      matched += rematch.matches;
      created++;
      candidateIds.push(saved.id);
      createdCandidateIds.push(saved.id);
    }
  }

  return { fetched: candidateBatch.length, sourceTotal: candidates.length, batchLimit: maxItems, created, updated, matched, candidateIds, createdCandidateIds };
}

export async function ingestGlobalCandidates(params: {
  sourceUrl?: string;
  filter?: CandidateSourcingFilter;
  actorUserId: string;
  maxItems?: number;
}) {
  const { sourceUrl, filter, actorUserId } = params;
  const maxItems = Math.min(20, Math.max(1, params.maxItems ?? 10));
  const sources = sourceUrl && /^https:\/\//i.test(sourceUrl)
    ? [sourceUrl]
    : await getConfiguredSourcesAsync("RP_GLOBAL_CANDIDATE_SOURCES");

  if (!sources.length) {
    const internal = await ingestPlatformCvthequeCandidates(actorUserId, { maxItems, filter });
    await prisma.auditLog.create({
      data: {
        actorUserId,
        actorRole: "SYSTEM",
        action: "GLOBAL_CANDIDATE_SOURCING",
        targetType: "PLATFORM_CVTHEQUE",
        details: {
          activeSourcesCount: 0,
          fallbackSource: "PLATFORM_CVTHEQUE",
          ...internal,
          matched: internal.matched,
        },
      },
    });
    return {
      ok: true,
      activeSourcesCount: 1,
      fallbackSource: "PLATFORM_CVTHEQUE",
      externalSourcesAllFailed: false,
      message: "Aucune source externe configurée : la CVthèque interne alimente le sourcing candidat et le matching.",
      fetched: internal.fetched,
      sourceTotal: internal.sourceTotal,
      batchLimit: internal.batchLimit,
      created: internal.created,
      updated: internal.updated,
      matched: internal.matched,
      candidateIds: internal.candidateIds,
      createdCandidateIds: internal.createdCandidateIds,
      results: [{
        sourceUrl: "PLATFORM_CVTHEQUE",
        fetched: internal.fetched,
        sourceTotal: internal.sourceTotal,
        batchLimit: internal.batchLimit,
        created: internal.created,
        updated: internal.updated,
        matched: internal.matched,
      }],
    };
  }

  const targetJob = filter?.jobId
    ? await prisma.job.findUnique({
        where: { id: filter.jobId },
        include: { jobCategory: { select: { code: true } }, subCategory: { select: { code: true } }, company: { select: { country: true } } },
      })
    : null;

  let totalFetched = 0;
  let totalCreated = 0;
  let totalUpdated = 0;
  let totalMatched = 0;
  const candidateIds: string[] = [];
  const createdCandidateIds: string[] = [];
  const results: Array<{ sourceUrl: string; fetched: number; sourceTotal: number; filteredTotal?: number; batchLimit: number; created: number; updated: number; matched: number; error?: string }> = [];

  const sourceCollectedAt = new Date();

  for (const source of sources) {
    try {
      const candidates = await fetchGlobalCandidates(source);
      const filteredCandidates = candidates.filter((candidate) => {
        if (filter?.query) {
          const q = filter.query.toLowerCase().trim();
          const matchHeadline = (candidate.headline || "").toLowerCase().includes(q);
          const matchSkills = (candidate.skills || []).some((skill) => skill.toLowerCase().includes(q));
          if (!matchHeadline && !matchSkills) return false;
        }
        if (filter?.country) {
          const target = filter.country.toLowerCase().trim();
          const location = [candidate.country, candidate.location].filter(Boolean).join(" ").toLowerCase();
          if (!location.includes(target)) return false;
        }
        if (filter?.skills?.length) {
          const candidateSkills = (candidate.skills || []).map((skill) => skill.toLowerCase());
          if (!filter.skills.some((skill) => candidateSkills.includes(skill.toLowerCase()))) return false;
        }
        return true;
      });
      const filterKey = JSON.stringify({
        query: filter?.query?.trim().toLowerCase() || "",
        country: filter?.country?.trim().toLowerCase() || "",
        skills: [...(filter?.skills || [])].map((skill) => skill.trim().toLowerCase()).filter(Boolean).sort(),
        jobId: filter?.jobId || "",
      });
      const batchKey = `sourcing:global-candidates-batch:${encodeURIComponent(source)}:${encodeURIComponent(filterKey)}`;
      const offset = await readBatchOffset(batchKey, filteredCandidates.length);
      const batch = filteredCandidates.length > maxItems
        ? Array.from({ length: maxItems }, (_, index) => filteredCandidates[(offset + index) % filteredCandidates.length])
        : filteredCandidates;
      let created = 0;
      let updated = 0;
      let matched = 0;

      for (const candidate of batch) {
        let score: number | null = null;
        let matchDetails: Prisma.InputJsonValue | undefined = undefined;

        if (targetJob) {
          const result = matchCandidateToJob(
            {
              skills: candidate.skills,
              experienceYears: candidate.experienceYears,
              headline: candidate.headline,
              location: candidate.location,
              country: candidate.country,
            },
            {
              requiredSkills: targetJob.requiredSkills,
              requiredExperienceYears: targetJob.requiredExperienceYears,
              title: targetJob.title,
              description: targetJob.description,
              location: targetJob.location,
              country: targetJob.company?.country,
              categoryCode: targetJob.jobCategory?.code,
              subCategoryCode: targetJob.subCategory?.code,
            }
          );
          score = result.score;
          matchDetails = { jobId: targetJob.id, externalId: candidate.externalId, country: candidate.country ?? null, match: result } as unknown as Prisma.InputJsonValue;
          if (score >= 25) matched++;
        }

        // Profil public sans consentement : signal interne non contactable,
        // jamais un candidat présentable/contactable, rétention limitée.
        const retentionExpiresAt = new Date(sourceCollectedAt.getTime() + PUBLIC_SIGNAL_RETENTION_DAYS * 24 * 60 * 60 * 1000);
        const signalDetails = {
          ...(matchDetails && typeof matchDetails === "object" && !Array.isArray(matchDetails) ? matchDetails as Record<string, unknown> : {}),
          signalOnly: true,
          contactable: false,
          consentStatus: PUBLIC_SIGNAL_CONSENT_STATUS,
          provenance: { source, sourceProfileUrl: candidate.sourceProfileUrl ?? null, collectedAt: sourceCollectedAt.toISOString() },
          retentionExpiresAt: retentionExpiresAt.toISOString(),
        } as unknown as Prisma.InputJsonValue;

        const data = {
          source: candidate.source,
          sourceProfileUrl: candidate.sourceProfileUrl,
          sourceCollectedAt,
          name: candidate.name || null,
          headline: candidate.headline || null,
          location: [candidate.location, candidate.country].filter((value): value is string => typeof value === "string" && Boolean(value.trim())).join(", ") || null,
          skills: candidate.skills && candidate.skills.length ? (candidate.skills as unknown as Prisma.InputJsonValue) : undefined,
          experienceYears: candidate.experienceYears ?? null,
          status: "DETECTED" as const,
          consentStatus: PUBLIC_SIGNAL_CONSENT_STATUS,
          matchingScore: score,
          matchingDetails: signalDetails,
          notes: `Signal public sans consentement — non contactable, aucune présentation ni outreach. Rétention jusqu'au ${retentionExpiresAt.toISOString().slice(0, 10)}.${candidate.country ? ` Pays source : ${candidate.country}.` : ""}`,
          createdByUserId: actorUserId,
        };

        if (candidate.externalId) {
          const existing = await prisma.sourcedCandidate.findUnique({
            where: { source_externalId: { source: candidate.source, externalId: candidate.externalId } },
            select: { id: true, status: true, consentStatus: true },
          });

          if (existing) {
            const isFinished = shouldPreserveSourcedCandidateStatus(existing.status);
            const statusToSet = isFinished ? existing.status : data.status;

            await prisma.sourcedCandidate.update({
              where: { id: existing.id },
              data: {
                ...data,
                // Un consentement déjà autorisé n'est jamais rétrogradé par un re-sourcing.
                consentStatus: existing.consentStatus === "AUTHORIZED" ? "AUTHORIZED" : data.consentStatus,
                status: statusToSet,
                updatedAt: new Date(),
              },
            });
            // Recompute technical matching even for human-reviewed candidates; preserve their workflow status separately.
            if (!['REJECTED', 'ARCHIVED'].includes(existing.status)) {
              await rematchSourcedCandidateAgainstQualifiedOffers(existing.id);
            }
            updated++;
            candidateIds.push(existing.id);
          } else {
            const createdCandidate = await prisma.sourcedCandidate.create({
              data: { ...data, externalId: candidate.externalId },
            });
            await rematchSourcedCandidateAgainstQualifiedOffers(createdCandidate.id);
            created++;
            candidateIds.push(createdCandidate.id);
            createdCandidateIds.push(createdCandidate.id);
          }
        } else {
          const createdCandidate = await prisma.sourcedCandidate.create({ data });
          await rematchSourcedCandidateAgainstQualifiedOffers(createdCandidate.id);
          created++;
          candidateIds.push(createdCandidate.id);
          createdCandidateIds.push(createdCandidate.id);
        }
      }

      if (filteredCandidates.length > 0 && batch.length > 0) {
        await writeBatchOffset(batchKey, offset + batch.length, filteredCandidates.length);
      }

      totalFetched += batch.length;
      totalCreated += created;
      totalUpdated += updated;
      totalMatched += matched;

      results.push({
        sourceUrl: source,
        fetched: batch.length,
        sourceTotal: candidates.length,
        filteredTotal: filteredCandidates.length,
        batchLimit: maxItems,
        created,
        updated,
        matched,
      });
    } catch (err) {
      results.push({
        sourceUrl: source,
        fetched: 0,
        sourceTotal: 0,
        batchLimit: maxItems,
        created: 0,
        updated: 0,
        matched: 0,
        error: err instanceof Error ? err.message : "Source inaccessible",
      });
    }
  }

  // If every external source fails, keep sourcing useful by falling back to the internal CV library.
  const externalSourcesAllFailed = shouldFallbackToInternalCandidatePool(results);
  let fallback: Awaited<ReturnType<typeof ingestPlatformCvthequeCandidates>> | null = null;
  if (externalSourcesAllFailed) {
    fallback = await ingestPlatformCvthequeCandidates(actorUserId, { maxItems, filter });
    totalFetched += fallback.fetched;
    totalCreated += fallback.created;
    totalUpdated += fallback.updated;
    totalMatched += fallback.matched;
    candidateIds.push(...fallback.candidateIds);
    createdCandidateIds.push(...fallback.createdCandidateIds);
    results.push({
      sourceUrl: "PLATFORM_CVTHEQUE",
      fetched: fallback.fetched,
      sourceTotal: fallback.sourceTotal,
      batchLimit: fallback.batchLimit,
      created: fallback.created,
      updated: fallback.updated,
      matched: fallback.matched,
    });
  }

  await prisma.auditLog.create({
    data: {
      actorUserId,
      actorRole: "SYSTEM",
      action: "GLOBAL_CANDIDATE_SOURCING",
      targetType: fallback ? "PLATFORM_CVTHEQUE_FALLBACK" : targetJob ? "JOB" : "GLOBAL_CANDIDATE_SOURCING",
      targetId: targetJob?.id || null,
      details: {
        activeSourcesCount: sources.length,
        fetched: totalFetched,
        batchLimit: maxItems,
        created: totalCreated,
        updated: totalUpdated,
        matched: totalMatched,
        fallbackSource: fallback ? "PLATFORM_CVTHEQUE" : null,
        externalSourcesAllFailed,
        results,
      },
    },
  });

  return {
    ok: true,
    activeSourcesCount: sources.length,
    fetched: totalFetched,
    batchLimit: maxItems,
    created: totalCreated,
    updated: totalUpdated,
    matched: totalMatched,
    candidateIds,
    createdCandidateIds,
    fallbackSource: fallback ? "PLATFORM_CVTHEQUE" : null,
    externalSourcesAllFailed,
    results,
  };
}

/**
 * Purge des signaux publics sans consentement au-delà de la rétention définie.
 * Ne touche ni la CVthèque interne, ni les CV importés autorisés.
 */
export async function purgeExpiredPublicSignals(actorUserId: string, now = new Date()) {
  const cutoff = new Date(now.getTime() - PUBLIC_SIGNAL_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const deleted = await prisma.sourcedCandidate.deleteMany({
    where: {
      consentStatus: PUBLIC_SIGNAL_CONSENT_STATUS,
      source: { notIn: ["PLATFORM_CVTHEQUE", "PLATFORM_CV_INTAKE"] },
      sourceCollectedAt: { lt: cutoff },
    },
  });
  if (deleted.count > 0) {
    await prisma.auditLog.create({
      data: {
        actorUserId,
        actorRole: "SYSTEM",
        action: "PUBLIC_SIGNAL_RETENTION_PURGE",
        targetType: "SOURCED_CANDIDATE",
        details: { purged: deleted.count, retentionDays: PUBLIC_SIGNAL_RETENTION_DAYS, cutoff: cutoff.toISOString() },
      },
    });
  }
  return { purged: deleted.count, retentionDays: PUBLIC_SIGNAL_RETENTION_DAYS, cutoff: cutoff.toISOString() };
}

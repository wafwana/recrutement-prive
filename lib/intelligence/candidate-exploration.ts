import { prisma } from "@/lib/prisma";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";

export const CANDIDATE_MATCH_THRESHOLD = 25;

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : null;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (typeof value === "string") return value.split(/[,;\n|]/).map((item) => item.trim()).filter(Boolean);
  if (value && typeof value === "object") return Object.values(value).filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return [];
}

function safeSourceUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export type CandidateOpportunityMatch = {
  relationKey: string;
  relationType: "CANDIDATE_TO_PLATFORM_JOB" | "CANDIDATE_TO_EXTERNAL_OFFER";
  sourceClass: "PUBLISHED_PLATFORM_JOB" | "SOURCED_RECRUITMENT_SIGNAL";
  resultStatus: "POTENTIAL_MATCH" | "NO_MATCH";
  candidateProfileId: string;
  companyId: string | null;
  jobId: string | null;
  externalJobOpportunityId: string | null;
  title: string;
  companyName: string | null;
  companyNameSnapshot: string | null;
  location: string;
  score: number;
  confidence: "NOT_ASSESSED";
  evidence: {
    reasons: string[];
    matchedSkills: string[];
    missingSkills: string[];
    sourceStatus: string;
    calculatedAt: string;
  };
  sourceName: string | null;
  sourceUrl: string | null;
  sourceCollectedAt: Date | null;
  sourceVerifiedAt: Date | null;
  updatedAt: Date;
  href: string;
};

export async function collectCandidateOpportunityMatches(candidateProfileId: string) {
  const candidate = await prisma.candidateProfile.findFirst({
    where: { id: candidateProfileId, status: "ACTIVE", user: { role: "CANDIDAT", status: "ACTIVE" } },
    select: {
      id: true,
      headline: true,
      bio: true,
      skills: true,
      experienceYears: true,
      location: true,
      country: true,
      subCategoryIds: true,
      updatedAt: true,
      primaryCategory: { select: { code: true } },
      documents: {
        where: { docType: "CV" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { analysis: true },
      },
    },
  });
  if (!candidate) return null;

  const categoryIds = Array.isArray(candidate.subCategoryIds)
    ? candidate.subCategoryIds.filter((value): value is string => typeof value === "string")
    : [];
  const [subcategoryRows, jobs, sourcedOffers] = await Promise.all([
    categoryIds.length
      ? prisma.jobCategory.findMany({ where: { id: { in: categoryIds } }, select: { code: true } })
      : Promise.resolve([]),
    prisma.job.findMany({
      where: { status: "OPEN", company: { status: "ACTIVE" } },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        companyId: true,
        title: true,
        description: true,
        location: true,
        requiredSkills: true,
        requiredExperienceYears: true,
        jobCategory: { select: { code: true } },
        subCategory: { select: { code: true } },
        company: { select: { id: true, name: true, country: true } },
        updatedAt: true,
      },
    }),
    prisma.externalJobOpportunity.findMany({
      where: {
        status: { in: ["QUALIFIED", "MATCHING"] },
        sourceUrl: { not: null },
        sourceCollectedAt: { not: null },
        OR: [{ closingAt: null }, { closingAt: { gte: new Date() } }],
      },
      orderBy: { sourceCollectedAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        description: true,
        country: true,
        city: true,
        skills: true,
        experienceYears: true,
        categoryCode: true,
        subCategoryCode: true,
        companyName: true,
        source: true,
        sourceUrl: true,
        sourceCollectedAt: true,
        status: true,
        enterpriseMatches: { take: 2, select: { companyId: true } },
      },
    }),
  ]);

  const analysis = asRecord(candidate.documents[0]?.analysis);
  const matchingCandidate = {
    headline: candidate.headline || (typeof analysis?.headline === "string" ? analysis.headline : null),
    bio: [candidate.bio, analysis?.summary].filter((value): value is string => typeof value === "string").join(" "),
    skills: [...new Set([...asStringList(candidate.skills), ...asStringList(analysis?.skills)])],
    experienceYears: candidate.experienceYears ?? (typeof analysis?.experienceYears === "number" ? analysis.experienceYears : null),
    location: candidate.location,
    country: candidate.country,
    primaryCategoryCode: candidate.primaryCategory?.code ?? (typeof analysis?.primaryCategoryCode === "string" ? analysis.primaryCategoryCode : null),
    subCategoryCodes: [...new Set([...subcategoryRows.map((row) => row.code), ...asStringList(analysis?.subCategoryCodes)])],
  };
  const observedAt = new Date();
  const matches: CandidateOpportunityMatch[] = [
    ...jobs.map((job): CandidateOpportunityMatch => {
      const result = matchCandidateToJob(matchingCandidate, {
        title: job.title,
        description: job.description,
        requiredSkills: job.requiredSkills,
        requiredExperienceYears: job.requiredExperienceYears,
        location: job.location,
        country: job.company.country,
        categoryCode: job.jobCategory?.code ?? null,
        subCategoryCode: job.subCategory?.code ?? null,
      });
      return {
        relationKey: `${candidate.id}:PLATFORM_JOB:${job.id}`,
        relationType: "CANDIDATE_TO_PLATFORM_JOB",
        sourceClass: "PUBLISHED_PLATFORM_JOB",
        resultStatus: result.score >= CANDIDATE_MATCH_THRESHOLD ? "POTENTIAL_MATCH" : "NO_MATCH",
        candidateProfileId: candidate.id,
        companyId: job.companyId,
        jobId: job.id,
        externalJobOpportunityId: null,
        title: job.title,
        companyName: job.company.name,
        companyNameSnapshot: job.company.name,
        location: job.location || job.company.country || "Localisation non renseignée",
        score: result.score,
        confidence: "NOT_ASSESSED",
        evidence: {
          reasons: result.reasons,
          matchedSkills: result.matchedSkills,
          missingSkills: result.missingSkills,
          sourceStatus: "OPEN",
          calculatedAt: result.calculatedAt,
        },
        sourceName: "Recrutement Privé",
        sourceUrl: null,
        sourceCollectedAt: job.updatedAt,
        sourceVerifiedAt: observedAt,
        updatedAt: job.updatedAt,
        href: "/espace/owner/matching",
      };
    }),
    ...sourcedOffers
      .filter((offer) => Boolean(offer.source.trim()) && safeSourceUrl(offer.sourceUrl) !== null)
      .map((offer): CandidateOpportunityMatch => {
      const result = matchCandidateToJob(matchingCandidate, {
        title: offer.title,
        description: offer.description,
        requiredSkills: offer.skills,
        requiredExperienceYears: offer.experienceYears,
        location: [offer.city, offer.country].filter(Boolean).join(", "),
        country: offer.country,
        categoryCode: offer.categoryCode,
        subCategoryCode: offer.subCategoryCode,
      });
      const verifiedSourceUrl = safeSourceUrl(offer.sourceUrl);
      const linkedCompanyIds = [...new Set(offer.enterpriseMatches.map((item) => item.companyId))];
      return {
        relationKey: `${candidate.id}:EXTERNAL_OFFER:${offer.id}`,
        relationType: "CANDIDATE_TO_EXTERNAL_OFFER",
        sourceClass: "SOURCED_RECRUITMENT_SIGNAL",
        resultStatus: result.score >= CANDIDATE_MATCH_THRESHOLD ? "POTENTIAL_MATCH" : "NO_MATCH",
        candidateProfileId: candidate.id,
        companyId: linkedCompanyIds.length === 1 ? linkedCompanyIds[0] : null,
        jobId: null,
        externalJobOpportunityId: offer.id,
        title: offer.title,
        companyName: offer.companyName,
        companyNameSnapshot: offer.companyName,
        location: [offer.city, offer.country].filter(Boolean).join(", ") || "Localisation non renseignée",
        score: result.score,
        confidence: "NOT_ASSESSED",
        evidence: {
          reasons: result.reasons,
          matchedSkills: result.matchedSkills,
          missingSkills: result.missingSkills,
          sourceStatus: offer.status,
          calculatedAt: result.calculatedAt,
        },
        sourceName: offer.source,
        sourceUrl: verifiedSourceUrl,
        sourceCollectedAt: offer.sourceCollectedAt,
        sourceVerifiedAt: null,
        updatedAt: offer.sourceCollectedAt!,
        href: `/espace/owner/offres-vivier/${offer.id}`,
      };
    }),
  ].sort((a, b) => b.score - a.score || b.updatedAt.getTime() - a.updatedAt.getTime());

  return {
    candidate,
    matches,
    observedAt,
    evaluatedCount: matches.length,
    potentialCount: matches.filter((match) => match.resultStatus === "POTENTIAL_MATCH").length,
    negativeCount: matches.filter((match) => match.resultStatus === "NO_MATCH").length,
    criteria: {
      candidateProfileId: candidate.id,
      candidateProfileUpdatedAt: candidate.updatedAt.toISOString(),
      cvAnalysisIncluded: Boolean(candidate.documents[0]?.analysis),
      candidateCategoryCode: matchingCandidate.primaryCategoryCode,
      candidateSubCategoryCodes: matchingCandidate.subCategoryCodes,
      geographyCriteriaProvided: Boolean(candidate.location || candidate.country),
      matchThreshold: CANDIDATE_MATCH_THRESHOLD,
      limits: { platformJobs: 100, externalOffers: 100 },
    },
  };
}

import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isCandidateIntelligenceEnabled } from "@/lib/intelligence/feature-flags";
import { collectCandidateOpportunityMatches } from "@/lib/intelligence/candidate-exploration";

export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ candidateId: string }> },
) {
  const session = await auth();
  const actorUserId = session?.user?.id;
  if (!actorUserId || session.user.role !== "OWNER") {
    return NextResponse.json({ error: "Cette exploration est réservée à l’OWNER." }, { status: 403 });
  }
  if (!isCandidateIntelligenceEnabled()) {
    return NextResponse.json({ error: "L’exploration est désactivée tant que son stockage n’est pas préparé dans cet environnement." }, { status: 503 });
  }

  const { candidateId } = await params;
  const exploration = await collectCandidateOpportunityMatches(candidateId);
  if (!exploration) return NextResponse.json({ error: "Candidat actif introuvable." }, { status: 404 });

  const sourceSummary = {
    platformJobs: exploration.matches.filter((match) => match.relationType === "CANDIDATE_TO_PLATFORM_JOB").length,
    sourcedSignals: exploration.matches.filter((match) => match.relationType === "CANDIDATE_TO_EXTERNAL_OFFER").length,
    potentialMatches: exploration.potentialCount,
    negativeResults: exploration.negativeCount,
  };
  const search = await prisma.$transaction(async (tx) => {
    const createdSearch = await tx.candidateIntelligenceSearch.create({
      data: {
        candidateProfileId: candidateId,
        actorUserId,
        direction: "CANDIDATE_TO_OPPORTUNITIES",
        status: "COMPLETED",
        criteria: exploration.criteria as Prisma.InputJsonValue,
        evaluatedCount: exploration.evaluatedCount,
        potentialCount: exploration.potentialCount,
        negativeCount: exploration.negativeCount,
        sourceSummary: sourceSummary as Prisma.InputJsonValue,
        completedAt: exploration.observedAt,
      },
      select: { id: true },
    });

    const results: Array<{
      searchId: string;
      relationId: string;
      resultStatus: string;
      score: number;
      confidence: string;
      evidence: Prisma.InputJsonValue;
      sourceClass: string;
      sourceName: string | null;
      sourceUrl: string | null;
      sourceCollectedAt: Date | null;
      sourceVerifiedAt: Date | null;
      companyNameSnapshot: string | null;
      titleSnapshot: string;
      locationSnapshot: string;
      observedAt: Date;
    }> = [];
    for (const match of exploration.matches) {
      const relation = await tx.candidateIntelligenceRelation.upsert({
        where: { relationKey: match.relationKey },
        create: {
          relationKey: match.relationKey,
          candidateProfileId: match.candidateProfileId,
          companyId: match.companyId,
          jobId: match.jobId,
          externalJobOpportunityId: match.externalJobOpportunityId,
          relationType: match.relationType,
          sourceClass: match.sourceClass,
          resultStatus: match.resultStatus,
          score: match.score,
          confidence: match.confidence,
          evidence: match.evidence as Prisma.InputJsonValue,
          sourceName: match.sourceName,
          sourceUrl: match.sourceUrl,
          sourceCollectedAt: match.sourceCollectedAt,
          sourceVerifiedAt: match.sourceVerifiedAt,
          companyNameSnapshot: match.companyNameSnapshot,
          titleSnapshot: match.title,
          locationSnapshot: match.location,
          firstSeenAt: exploration.observedAt,
          lastSeenAt: exploration.observedAt,
          updatedAt: exploration.observedAt,
        },
        update: {
          companyId: match.companyId,
          jobId: match.jobId,
          externalJobOpportunityId: match.externalJobOpportunityId,
          relationType: match.relationType,
          sourceClass: match.sourceClass,
          resultStatus: match.resultStatus,
          score: match.score,
          confidence: match.confidence,
          evidence: match.evidence as Prisma.InputJsonValue,
          sourceName: match.sourceName,
          sourceUrl: match.sourceUrl,
          sourceCollectedAt: match.sourceCollectedAt,
          sourceVerifiedAt: match.sourceVerifiedAt,
          companyNameSnapshot: match.companyNameSnapshot,
          titleSnapshot: match.title,
          locationSnapshot: match.location,
          lastSeenAt: exploration.observedAt,
          updatedAt: exploration.observedAt,
        },
        select: { id: true },
      });
      results.push({
        searchId: createdSearch.id,
        relationId: relation.id,
        resultStatus: match.resultStatus,
        score: match.score,
        confidence: match.confidence,
        evidence: match.evidence as Prisma.InputJsonValue,
        sourceClass: match.sourceClass,
        sourceName: match.sourceName,
        sourceUrl: match.sourceUrl,
        sourceCollectedAt: match.sourceCollectedAt,
        sourceVerifiedAt: match.sourceVerifiedAt,
        companyNameSnapshot: match.companyNameSnapshot,
        titleSnapshot: match.title,
        locationSnapshot: match.location,
        observedAt: exploration.observedAt,
      });
    }

    if (results.length) await tx.candidateIntelligenceSearchResult.createMany({ data: results });
    await tx.auditLog.create({
      data: {
        actorUserId,
        actorRole: "OWNER",
        action: "CANDIDATE_INTELLIGENCE_SEARCHED",
        targetType: "CANDIDATE_PROFILE",
        targetId: candidateId,
        details: { searchId: createdSearch.id, ...sourceSummary },
      },
    });
    return createdSearch;
  }, { timeout: 30000 });

  return NextResponse.redirect(
    new URL(`/espace/owner/candidats/${candidateId}?exploration=${search.id}`, request.url),
    303,
  );
}

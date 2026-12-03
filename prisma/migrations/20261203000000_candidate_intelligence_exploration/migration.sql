CREATE TABLE "CandidateIntelligenceSearch" (
    "id" TEXT NOT NULL,
    "candidateProfileId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "direction" TEXT NOT NULL DEFAULT 'CANDIDATE_TO_OPPORTUNITIES',
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "criteria" JSONB NOT NULL,
    "evaluatedCount" INTEGER NOT NULL DEFAULT 0,
    "potentialCount" INTEGER NOT NULL DEFAULT 0,
    "negativeCount" INTEGER NOT NULL DEFAULT 0,
    "sourceSummary" JSONB NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateIntelligenceSearch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CandidateIntelligenceRelation" (
    "id" TEXT NOT NULL,
    "relationKey" TEXT NOT NULL,
    "candidateProfileId" TEXT NOT NULL,
    "companyId" TEXT,
    "jobId" TEXT,
    "externalJobOpportunityId" TEXT,
    "relationType" TEXT NOT NULL,
    "sourceClass" TEXT NOT NULL,
    "resultStatus" TEXT NOT NULL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'UNREVIEWED',
    "reviewNote" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "score" INTEGER NOT NULL,
    "confidence" TEXT NOT NULL DEFAULT 'NOT_ASSESSED',
    "evidence" JSONB NOT NULL,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "sourceCollectedAt" TIMESTAMP(3),
    "sourceVerifiedAt" TIMESTAMP(3),
    "companyNameSnapshot" TEXT,
    "titleSnapshot" TEXT,
    "locationSnapshot" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateIntelligenceRelation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CandidateIntelligenceSearchResult" (
    "id" TEXT NOT NULL,
    "searchId" TEXT NOT NULL,
    "relationId" TEXT NOT NULL,
    "resultStatus" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "confidence" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "sourceClass" TEXT NOT NULL,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "sourceCollectedAt" TIMESTAMP(3),
    "sourceVerifiedAt" TIMESTAMP(3),
    "companyNameSnapshot" TEXT,
    "titleSnapshot" TEXT,
    "locationSnapshot" TEXT,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateIntelligenceSearchResult_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CandidateIntelligenceRelation_relationKey_key"
    ON "CandidateIntelligenceRelation"("relationKey");
CREATE INDEX "CandidateIntelligenceSearch_candidateProfileId_createdAt_idx"
    ON "CandidateIntelligenceSearch"("candidateProfileId", "createdAt");
CREATE INDEX "CandidateIntelligenceSearch_actorUserId_createdAt_idx"
    ON "CandidateIntelligenceSearch"("actorUserId", "createdAt");
CREATE INDEX "CandidateIntelligenceRelation_candidateProfileId_resultStat_idx"
    ON "CandidateIntelligenceRelation"("candidateProfileId", "resultStatus", "lastSeenAt");
CREATE INDEX "CandidateIntelligenceRelation_companyId_resultStatus_lastSe_idx"
    ON "CandidateIntelligenceRelation"("companyId", "resultStatus", "lastSeenAt");
CREATE INDEX "CandidateIntelligenceRelation_jobId_idx"
    ON "CandidateIntelligenceRelation"("jobId");
CREATE INDEX "CandidateIntelligenceRelation_externalJobOpportunityId_idx"
    ON "CandidateIntelligenceRelation"("externalJobOpportunityId");
CREATE INDEX "CandidateIntelligenceRelation_reviewStatus_lastSeenAt_idx"
    ON "CandidateIntelligenceRelation"("reviewStatus", "lastSeenAt");
CREATE UNIQUE INDEX "CandidateIntelligenceSearchResult_searchId_relationId_key"
    ON "CandidateIntelligenceSearchResult"("searchId", "relationId");
CREATE INDEX "CandidateIntelligenceSearchResult_searchId_resultStatus_sco_idx"
    ON "CandidateIntelligenceSearchResult"("searchId", "resultStatus", "score");
CREATE INDEX "CandidateIntelligenceSearchResult_relationId_observedAt_idx"
    ON "CandidateIntelligenceSearchResult"("relationId", "observedAt");

ALTER TABLE "CandidateIntelligenceSearch"
    ADD CONSTRAINT "CandidateIntelligenceSearch_candidateProfileId_fkey"
    FOREIGN KEY ("candidateProfileId") REFERENCES "CandidateProfile"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceSearch"
    ADD CONSTRAINT "CandidateIntelligenceSearch_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceRelation"
    ADD CONSTRAINT "CandidateIntelligenceRelation_candidateProfileId_fkey"
    FOREIGN KEY ("candidateProfileId") REFERENCES "CandidateProfile"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceRelation"
    ADD CONSTRAINT "CandidateIntelligenceRelation_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceRelation"
    ADD CONSTRAINT "CandidateIntelligenceRelation_jobId_fkey"
    FOREIGN KEY ("jobId") REFERENCES "Job"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceRelation"
    ADD CONSTRAINT "CandidateIntelligenceRelation_externalJobOpportunityId_fkey"
    FOREIGN KEY ("externalJobOpportunityId") REFERENCES "ExternalJobOpportunity"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceRelation"
    ADD CONSTRAINT "CandidateIntelligenceRelation_reviewedByUserId_fkey"
    FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceSearchResult"
    ADD CONSTRAINT "CandidateIntelligenceSearchResult_searchId_fkey"
    FOREIGN KEY ("searchId") REFERENCES "CandidateIntelligenceSearch"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CandidateIntelligenceSearchResult"
    ADD CONSTRAINT "CandidateIntelligenceSearchResult_relationId_fkey"
    FOREIGN KEY ("relationId") REFERENCES "CandidateIntelligenceRelation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

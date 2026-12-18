-- Pôle 3 — Fondations formateur en profil complémentaire (décision OWNER 17/12/2026).
-- Migration additive préparée en PR, NON appliquée : application production
-- par l'OWNER uniquement, AVANT le déploiement du code qui lit ces tables.
-- Aucune modification des tables Pôle 1/2, aucun nouveau rôle, FK Restrict.
-- Le code répond « indisponible » (fail-closed) tant que ces tables sont absentes.

-- CreateTable
CREATE TABLE "TrainerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "applicationRecordId" TEXT,
    "displayCode" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "verificationStatus" TEXT NOT NULL DEFAULT 'EN_ATTENTE_VERIFICATION',
    "presentation" TEXT NOT NULL,
    "expertise" TEXT NOT NULL,
    "zones" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "languages" TEXT,
    "publicHeadline" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "internalNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainerDocument" (
    "id" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "fileData" BYTEA NOT NULL,
    "scanStatus" TEXT NOT NULL DEFAULT 'CLEAN',
    "reviewStatus" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "reviewedAt" TIMESTAMP(3),
    "reviewedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainerAvailability" (
    "id" TEXT NOT NULL,
    "trainerProfileId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'DISPONIBLE',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingMission" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "requestRecordId" TEXT,
    "trainerProfileId" TEXT,
    "family" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "modality" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "headcount" INTEGER NOT NULL,
    "objectives" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'A_ASSIGNER',
    "assignedAt" TIMESTAMP(3),
    "assignedByUserId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingMission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingSession" (
    "id" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "modality" TEXT NOT NULL,
    "location" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANIFIEE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingLearner" (
    "id" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT,
    "displayName" TEXT NOT NULL,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingLearner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingEvaluation" (
    "id" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "sessionId" TEXT,
    "learnerId" TEXT,
    "authorKind" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "rating" INTEGER,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainingEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingCertificate" (
    "id" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EMISE',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedByUserId" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TrainerProfile_userId_key" ON "TrainerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerProfile_displayCode_key" ON "TrainerProfile"("displayCode");

-- CreateIndex
CREATE INDEX "TrainerProfile_verificationStatus_category_idx" ON "TrainerProfile"("verificationStatus", "category");

-- CreateIndex
CREATE INDEX "TrainerDocument_trainerProfileId_reviewStatus_idx" ON "TrainerDocument"("trainerProfileId", "reviewStatus");

-- CreateIndex
CREATE INDEX "TrainerAvailability_trainerProfileId_startsAt_idx" ON "TrainerAvailability"("trainerProfileId", "startsAt");

-- CreateIndex
CREATE INDEX "TrainingMission_companyId_status_idx" ON "TrainingMission"("companyId", "status");

-- CreateIndex
CREATE INDEX "TrainingMission_trainerProfileId_status_idx" ON "TrainingMission"("trainerProfileId", "status");

-- CreateIndex
CREATE INDEX "TrainingSession_missionId_startsAt_idx" ON "TrainingSession"("missionId", "startsAt");

-- CreateIndex
CREATE INDEX "TrainingLearner_companyId_missionId_idx" ON "TrainingLearner"("companyId", "missionId");

-- CreateIndex
CREATE INDEX "TrainingLearner_userId_idx" ON "TrainingLearner"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingLearner_missionId_userId_key" ON "TrainingLearner"("missionId", "userId");

-- CreateIndex
CREATE INDEX "TrainingEvaluation_missionId_createdAt_idx" ON "TrainingEvaluation"("missionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingCertificate_reference_key" ON "TrainingCertificate"("reference");

-- CreateIndex
CREATE INDEX "TrainingCertificate_learnerId_idx" ON "TrainingCertificate"("learnerId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingCertificate_missionId_learnerId_key" ON "TrainingCertificate"("missionId", "learnerId");

-- AddForeignKey
ALTER TABLE "TrainerProfile" ADD CONSTRAINT "TrainerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerDocument" ADD CONSTRAINT "TrainerDocument_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "TrainerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerAvailability" ADD CONSTRAINT "TrainerAvailability_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "TrainerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingMission" ADD CONSTRAINT "TrainingMission_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingMission" ADD CONSTRAINT "TrainingMission_trainerProfileId_fkey" FOREIGN KEY ("trainerProfileId") REFERENCES "TrainerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "TrainingMission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingLearner" ADD CONSTRAINT "TrainingLearner_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "TrainingMission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingLearner" ADD CONSTRAINT "TrainingLearner_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingLearner" ADD CONSTRAINT "TrainingLearner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingEvaluation" ADD CONSTRAINT "TrainingEvaluation_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "TrainingMission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingEvaluation" ADD CONSTRAINT "TrainingEvaluation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingEvaluation" ADD CONSTRAINT "TrainingEvaluation_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "TrainingLearner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingCertificate" ADD CONSTRAINT "TrainingCertificate_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "TrainingMission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingCertificate" ADD CONSTRAINT "TrainingCertificate_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "TrainingLearner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Listes fermées et invariants, en défense en profondeur du code serveur.
ALTER TABLE "TrainerProfile" ADD CONSTRAINT "TrainerProfile_category_check"
  CHECK ("category" IN ('INDEPENDANT', 'ORGANISME', 'EXPERT_CERTIFIE', 'INTERNE'));
ALTER TABLE "TrainerProfile" ADD CONSTRAINT "TrainerProfile_verificationStatus_check"
  CHECK ("verificationStatus" IN ('EN_ATTENTE_VERIFICATION', 'VERIFIE', 'SUSPENDU', 'REFUSE'));
ALTER TABLE "TrainerDocument" ADD CONSTRAINT "TrainerDocument_kind_check"
  CHECK ("kind" IN ('IDENTITE', 'DIPLOME', 'CERTIFICATION', 'DECLARATION_ACTIVITE', 'ASSURANCE', 'AUTRE'));
ALTER TABLE "TrainerDocument" ADD CONSTRAINT "TrainerDocument_reviewStatus_check"
  CHECK ("reviewStatus" IN ('EN_ATTENTE', 'ACCEPTE', 'REFUSE'));
ALTER TABLE "TrainerDocument" ADD CONSTRAINT "TrainerDocument_scanStatus_check"
  CHECK ("scanStatus" = 'CLEAN');
ALTER TABLE "TrainerAvailability" ADD CONSTRAINT "TrainerAvailability_kind_check"
  CHECK ("kind" IN ('DISPONIBLE', 'INDISPONIBLE'));
ALTER TABLE "TrainerAvailability" ADD CONSTRAINT "TrainerAvailability_period_check"
  CHECK ("endsAt" > "startsAt");
ALTER TABLE "TrainingMission" ADD CONSTRAINT "TrainingMission_status_check"
  CHECK ("status" IN ('A_ASSIGNER', 'ASSIGNEE', 'PLANIFIEE', 'EN_COURS', 'TERMINEE', 'ANNULEE'));
ALTER TABLE "TrainingMission" ADD CONSTRAINT "TrainingMission_headcount_check"
  CHECK ("headcount" >= 1);
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_status_check"
  CHECK ("status" IN ('PLANIFIEE', 'REALISEE', 'ANNULEE'));
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_period_check"
  CHECK ("endsAt" > "startsAt");
ALTER TABLE "TrainingEvaluation" ADD CONSTRAINT "TrainingEvaluation_authorKind_check"
  CHECK ("authorKind" IN ('ENTREPRISE', 'SALARIE', 'FORMATEUR', 'OWNER'));
ALTER TABLE "TrainingEvaluation" ADD CONSTRAINT "TrainingEvaluation_rating_check"
  CHECK ("rating" IS NULL OR ("rating" >= 1 AND "rating" <= 5));
ALTER TABLE "TrainingCertificate" ADD CONSTRAINT "TrainingCertificate_status_check"
  CHECK ("status" IN ('EMISE', 'REVOQUEE'));

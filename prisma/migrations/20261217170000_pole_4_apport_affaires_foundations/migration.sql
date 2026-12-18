-- Pôle 4 — fondations apport d'affaires (migration préparée, NON appliquée).
-- Ordre obligatoire : 1) fusion OWNER, 2) migration production appliquée par
-- l'OWNER AVANT déploiement du code, 3) déploiement OWNER, 4) vérification
-- des parcours réels. Si le code était déployé avant cette migration, les
-- API/pages Pôle 4 répondent 503 fail-closed (tables absentes détectées).
-- Additive uniquement : aucune table existante modifiée, aucun DROP.

-- CreateTable
CREATE TABLE "public"."ReferrerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'EN_ATTENTE_VALIDATION',
    "activity" TEXT NOT NULL,
    "presentation" TEXT,
    "sectors" JSONB,
    "zones" TEXT,
    "validatedByUserId" TEXT,
    "validatedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferrerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessNetworkCompany" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "legalName" TEXT,
    "siren" TEXT,
    "siret" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'CLIENT',
    "sector" TEXT,
    "country" TEXT,
    "city" TEXT,
    "website" TEXT,
    "sizeBand" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIF',
    "sourceType" TEXT NOT NULL,
    "sourceRef" TEXT,
    "sourceCollectedAt" TIMESTAMP(3),
    "verificationStatus" TEXT NOT NULL DEFAULT 'NON_VERIFIE',
    "verifiedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessNetworkCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessContact" (
    "id" TEXT NOT NULL,
    "networkCompanyId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "roleTitle" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "consentStatus" TEXT NOT NULL DEFAULT 'INCONNU',
    "sourceType" TEXT NOT NULL,
    "sourceRef" TEXT,
    "sourceCollectedAt" TIMESTAMP(3),
    "verificationStatus" TEXT NOT NULL DEFAULT 'NON_VERIFIE',
    "verifiedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessOpportunity" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "sector" TEXT,
    "country" TEXT,
    "partnershipType" TEXT,
    "description" TEXT NOT NULL,
    "needOrOffer" TEXT,
    "keywords" JSONB,
    "origin" TEXT NOT NULL,
    "ownerKind" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "referrerProfileId" TEXT,
    "networkCompanyId" TEXT,
    "contactId" TEXT,
    "companyNameSnapshot" TEXT,
    "qualification" TEXT NOT NULL DEFAULT 'A_QUALIFIER',
    "potentialAmount" DOUBLE PRECISION,
    "potentialCurrency" TEXT NOT NULL DEFAULT 'EUR',
    "potentialBasis" TEXT NOT NULL DEFAULT 'DECLARE',
    "status" TEXT NOT NULL DEFAULT 'DECLARATION',
    "outcome" TEXT NOT NULL DEFAULT 'EN_COURS',
    "resultNote" TEXT,
    "nextAction" TEXT,
    "nextActionAt" TIMESTAMP(3),
    "diagnosticSummary" TEXT,
    "diagnosticBasis" TEXT,
    "sourceType" TEXT NOT NULL,
    "sourceRef" TEXT,
    "sourceCollectedAt" TIMESTAMP(3),
    "verificationStatus" TEXT NOT NULL DEFAULT 'NON_VERIFIE',
    "verifiedAt" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessOpportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessExchange" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "status" TEXT NOT NULL DEFAULT 'A_FAIRE',
    "dueAt" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "visibility" TEXT NOT NULL DEFAULT 'OWNER_ONLY',
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessExchange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessCommission" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "beneficiaryKind" TEXT NOT NULL,
    "beneficiaryUserId" TEXT,
    "referrerProfileId" TEXT,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION,
    "ratePercent" DOUBLE PRECISION,
    "baseAmount" DOUBLE PRECISION,
    "baseDescription" TEXT,
    "trigger" TEXT NOT NULL,
    "contractRef" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" TEXT NOT NULL DEFAULT 'PREVUE',
    "dueAt" TIMESTAMP(3),
    "validatedByUserId" TEXT,
    "validatedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessCommission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessContract" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "reference" TEXT,
    "parties" TEXT,
    "amount" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" TEXT NOT NULL DEFAULT 'BROUILLON',
    "signedAt" TIMESTAMP(3),
    "documentRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessInvoice" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "contractId" TEXT,
    "commissionId" TEXT,
    "reference" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'HONORAIRES',
    "amountHt" DOUBLE PRECISION NOT NULL,
    "amountTtc" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" TEXT NOT NULL DEFAULT 'BROUILLON',
    "issuedAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessPayment" (
    "id" TEXT NOT NULL,
    "opportunityId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "direction" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" TEXT NOT NULL DEFAULT 'PREVU',
    "method" TEXT,
    "reference" TEXT,
    "dueAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."BusinessMatch" (
    "id" TEXT NOT NULL,
    "sourceOpportunityId" TEXT NOT NULL,
    "targetOpportunityId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "reasons" JSONB NOT NULL,
    "gaps" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROPOSE',
    "validatedByUserId" TEXT,
    "validatedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReferrerProfile_userId_key" ON "public"."ReferrerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferrerProfile_displayCode_key" ON "public"."ReferrerProfile"("displayCode");

-- CreateIndex
CREATE INDEX "ReferrerProfile_status_createdAt_idx" ON "public"."ReferrerProfile"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessNetworkCompany_normalizedName_idx" ON "public"."BusinessNetworkCompany"("normalizedName");

-- CreateIndex
CREATE INDEX "BusinessNetworkCompany_siren_idx" ON "public"."BusinessNetworkCompany"("siren");

-- CreateIndex
CREATE INDEX "BusinessNetworkCompany_kind_sector_country_idx" ON "public"."BusinessNetworkCompany"("kind", "sector", "country");

-- CreateIndex
CREATE INDEX "BusinessNetworkCompany_status_createdAt_idx" ON "public"."BusinessNetworkCompany"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessContact_networkCompanyId_idx" ON "public"."BusinessContact"("networkCompanyId");

-- CreateIndex
CREATE INDEX "BusinessContact_email_idx" ON "public"."BusinessContact"("email");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessOpportunity_reference_key" ON "public"."BusinessOpportunity"("reference");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_ownerKind_status_createdAt_idx" ON "public"."BusinessOpportunity"("ownerKind", "status", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_ownerUserId_status_idx" ON "public"."BusinessOpportunity"("ownerUserId", "status");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_domain_sector_country_idx" ON "public"."BusinessOpportunity"("domain", "sector", "country");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_outcome_nextActionAt_idx" ON "public"."BusinessOpportunity"("outcome", "nextActionAt");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_referrerProfileId_idx" ON "public"."BusinessOpportunity"("referrerProfileId");

-- CreateIndex
CREATE INDEX "BusinessOpportunity_networkCompanyId_idx" ON "public"."BusinessOpportunity"("networkCompanyId");

-- CreateIndex
CREATE INDEX "BusinessExchange_opportunityId_createdAt_idx" ON "public"."BusinessExchange"("opportunityId", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessExchange_status_dueAt_idx" ON "public"."BusinessExchange"("status", "dueAt");

-- CreateIndex
CREATE INDEX "BusinessCommission_opportunityId_status_idx" ON "public"."BusinessCommission"("opportunityId", "status");

-- CreateIndex
CREATE INDEX "BusinessCommission_beneficiaryKind_status_idx" ON "public"."BusinessCommission"("beneficiaryKind", "status");

-- CreateIndex
CREATE INDEX "BusinessCommission_referrerProfileId_status_idx" ON "public"."BusinessCommission"("referrerProfileId", "status");

-- CreateIndex
CREATE INDEX "BusinessContract_opportunityId_status_idx" ON "public"."BusinessContract"("opportunityId", "status");

-- CreateIndex
CREATE INDEX "BusinessInvoice_opportunityId_status_idx" ON "public"."BusinessInvoice"("opportunityId", "status");

-- CreateIndex
CREATE INDEX "BusinessInvoice_status_dueAt_idx" ON "public"."BusinessInvoice"("status", "dueAt");

-- CreateIndex
CREATE INDEX "BusinessPayment_opportunityId_status_idx" ON "public"."BusinessPayment"("opportunityId", "status");

-- CreateIndex
CREATE INDEX "BusinessPayment_direction_status_idx" ON "public"."BusinessPayment"("direction", "status");

-- CreateIndex
CREATE INDEX "BusinessMatch_status_score_idx" ON "public"."BusinessMatch"("status", "score");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessMatch_sourceOpportunityId_targetOpportunityId_key" ON "public"."BusinessMatch"("sourceOpportunityId", "targetOpportunityId");

-- AddForeignKey
ALTER TABLE "public"."ReferrerProfile" ADD CONSTRAINT "ReferrerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessContact" ADD CONSTRAINT "BusinessContact_networkCompanyId_fkey" FOREIGN KEY ("networkCompanyId") REFERENCES "public"."BusinessNetworkCompany"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_referrerProfileId_fkey" FOREIGN KEY ("referrerProfileId") REFERENCES "public"."ReferrerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_networkCompanyId_fkey" FOREIGN KEY ("networkCompanyId") REFERENCES "public"."BusinessNetworkCompany"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "public"."BusinessContact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessExchange" ADD CONSTRAINT "BusinessExchange_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessCommission" ADD CONSTRAINT "BusinessCommission_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessCommission" ADD CONSTRAINT "BusinessCommission_referrerProfileId_fkey" FOREIGN KEY ("referrerProfileId") REFERENCES "public"."ReferrerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessContract" ADD CONSTRAINT "BusinessContract_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessInvoice" ADD CONSTRAINT "BusinessInvoice_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessInvoice" ADD CONSTRAINT "BusinessInvoice_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "public"."BusinessContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessInvoice" ADD CONSTRAINT "BusinessInvoice_commissionId_fkey" FOREIGN KEY ("commissionId") REFERENCES "public"."BusinessCommission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessPayment" ADD CONSTRAINT "BusinessPayment_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessPayment" ADD CONSTRAINT "BusinessPayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."BusinessInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessMatch" ADD CONSTRAINT "BusinessMatch_sourceOpportunityId_fkey" FOREIGN KEY ("sourceOpportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BusinessMatch" ADD CONSTRAINT "BusinessMatch_targetOpportunityId_fkey" FOREIGN KEY ("targetOpportunityId") REFERENCES "public"."BusinessOpportunity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Listes fermées (défense en profondeur, en plus des parsers applicatifs).
ALTER TABLE "ReferrerProfile" ADD CONSTRAINT "ReferrerProfile_status_check" CHECK ("status" IN ('EN_ATTENTE_VALIDATION','VALIDE','SUSPENDU','REFUSE'));
ALTER TABLE "BusinessNetworkCompany" ADD CONSTRAINT "BusinessNetworkCompany_kind_check" CHECK ("kind" IN ('CLIENT','FOURNISSEUR','PARTENAIRE','PRESTATAIRE','INVESTISSEUR','REPRENEUR','AUTRE'));
ALTER TABLE "BusinessNetworkCompany" ADD CONSTRAINT "BusinessNetworkCompany_status_check" CHECK ("status" IN ('ACTIF','ARCHIVE'));
ALTER TABLE "BusinessNetworkCompany" ADD CONSTRAINT "BusinessNetworkCompany_verification_check" CHECK ("verificationStatus" IN ('NON_VERIFIE','DECLARE','VERIFIE'));
ALTER TABLE "BusinessContact" ADD CONSTRAINT "BusinessContact_consent_check" CHECK ("consentStatus" IN ('INCONNU','AUTORISE','REFUSE'));
ALTER TABLE "BusinessContact" ADD CONSTRAINT "BusinessContact_verification_check" CHECK ("verificationStatus" IN ('NON_VERIFIE','DECLARE','VERIFIE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_kind_check" CHECK ("kind" IN ('BESOIN','OFFRE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_domain_check" CHECK ("domain" IN ('A','B','C','D','E','F','G'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_ownerKind_check" CHECK ("ownerKind" IN ('OWNER','EXTERNE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_origin_check" CHECK ("origin" IN ('OWNER_PERSONNEL','APPORTEUR_EXTERNE','ENTREPRISE','SOURCING','PARTENAIRE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_status_check" CHECK ("status" IN ('RECHERCHE','DECLARATION','QUALIFICATION','VERIFICATION','MATCHING','PROPOSITION','MISE_EN_RELATION','NEGOCIATION','CONTRAT','REALISATION','FACTURATION','PAIEMENT','CLOTURE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_outcome_check" CHECK ("outcome" IN ('EN_COURS','EN_ATTENTE','CONCLUE','PERDUE','ABANDONNEE','LITIGIEUSE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_qualification_check" CHECK ("qualification" IN ('A_QUALIFIER','EN_QUALIFICATION','QUALIFIE','NON_QUALIFIE'));
ALTER TABLE "BusinessOpportunity" ADD CONSTRAINT "BusinessOpportunity_potentialBasis_check" CHECK ("potentialBasis" IN ('CONSTATE','DECLARE','ESTIME','OBJECTIF'));
ALTER TABLE "BusinessExchange" ADD CONSTRAINT "BusinessExchange_kind_check" CHECK ("kind" IN ('ECHANGE','TACHE','RELANCE','RDV','APPEL','EMAIL_AUTORISE','NOTE'));
ALTER TABLE "BusinessExchange" ADD CONSTRAINT "BusinessExchange_status_check" CHECK ("status" IN ('A_FAIRE','FAIT','ANNULE'));
ALTER TABLE "BusinessExchange" ADD CONSTRAINT "BusinessExchange_visibility_check" CHECK ("visibility" IN ('OWNER_ONLY','PARTAGE_APPORTEUR'));
ALTER TABLE "BusinessCommission" ADD CONSTRAINT "BusinessCommission_type_check" CHECK ("type" IN ('FORFAITAIRE','PROPORTIONNELLE'));
ALTER TABLE "BusinessCommission" ADD CONSTRAINT "BusinessCommission_beneficiary_check" CHECK ("beneficiaryKind" IN ('OWNER','APPORTEUR','PARTENAIRE','CONSEIL'));
ALTER TABLE "BusinessCommission" ADD CONSTRAINT "BusinessCommission_status_check" CHECK ("status" IN ('PREVUE','A_VALIDER','VALIDEE','FACTUREE','ENCAISSEE','REVERSEE','LITIGIEUSE','ANNULEE'));
ALTER TABLE "BusinessCommission" ADD CONSTRAINT "BusinessCommission_rate_check" CHECK ("ratePercent" IS NULL OR ("ratePercent" >= 0 AND "ratePercent" <= 100));
ALTER TABLE "BusinessContract" ADD CONSTRAINT "BusinessContract_status_check" CHECK ("status" IN ('BROUILLON','EN_NEGOCIATION','SIGNE','EN_COURS','TERMINE','RESILIE','LITIGIEUX'));
ALTER TABLE "BusinessInvoice" ADD CONSTRAINT "BusinessInvoice_status_check" CHECK ("status" IN ('BROUILLON','EMISE','EN_ATTENTE_PAIEMENT','PAYEE','PARTIELLEMENT_PAYEE','EN_RETARD','ANNULEE','LITIGIEUSE'));
ALTER TABLE "BusinessPayment" ADD CONSTRAINT "BusinessPayment_direction_check" CHECK ("direction" IN ('ENCAISSEMENT','REVERSEMENT'));
ALTER TABLE "BusinessPayment" ADD CONSTRAINT "BusinessPayment_status_check" CHECK ("status" IN ('PREVU','ENCAISSE','REVERSE','ECHOUE','ANNULE'));
ALTER TABLE "BusinessMatch" ADD CONSTRAINT "BusinessMatch_status_check" CHECK ("status" IN ('PROPOSE','VALIDE_OWNER','REFUSE_OWNER'));
ALTER TABLE "BusinessMatch" ADD CONSTRAINT "BusinessMatch_distinct_check" CHECK ("sourceOpportunityId" <> "targetOpportunityId");

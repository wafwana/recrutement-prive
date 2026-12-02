ALTER TABLE "RecruitmentInvoice"
  ADD COLUMN "documentType" TEXT NOT NULL DEFAULT 'INVOICE',
  ADD COLUMN "issuerSnapshot" JSONB,
  ADD COLUMN "clientSnapshot" JSONB,
  ADD COLUMN "lineItems" JSONB,
  ADD COLUMN "validUntilAt" TIMESTAMP(3),
  ADD COLUMN "paymentDays" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "depositAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "paymentTerms" TEXT,
  ADD COLUMN "acceptedAt" TIMESTAMP(3),
  ADD COLUMN "acceptanceReference" TEXT,
  ADD COLUMN "sourceQuoteId" TEXT;

CREATE UNIQUE INDEX "RecruitmentInvoice_sourceQuoteId_key"
  ON "RecruitmentInvoice"("sourceQuoteId");

ALTER TABLE "RecruitmentInvoicePayment"
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
  ADD COLUMN "receivedAt" TIMESTAMP(3),
  ADD COLUMN "confirmedAt" TIMESTAMP(3),
  ADD COLUMN "reconciledAt" TIMESTAMP(3);

UPDATE "RecruitmentInvoicePayment"
SET "confirmedAt" = "paidAt"
WHERE "status" = 'CONFIRMED';

CREATE UNIQUE INDEX "RecruitmentInvoicePayment_idempotencyKey_key"
  ON "RecruitmentInvoicePayment"("idempotencyKey");

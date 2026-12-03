ALTER TABLE "RecruitmentInvoice"
  ADD COLUMN "bankAccountKey" TEXT NOT NULL DEFAULT 'FR',
  ADD COLUMN "bankAccountSnapshot" JSONB;

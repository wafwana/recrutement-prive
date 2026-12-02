ALTER TABLE "RecruitmentInvoice"
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "ArchivedDocument"
  ADD COLUMN "recruitmentInvoiceId" TEXT,
  ADD COLUMN "documentRevision" INTEGER;

CREATE UNIQUE INDEX "ArchivedDocument_recruitmentInvoiceId_documentRevision_key"
  ON "ArchivedDocument"("recruitmentInvoiceId", "documentRevision");

ALTER TABLE "ArchivedDocument"
  ADD CONSTRAINT "ArchivedDocument_recruitmentInvoiceId_fkey"
  FOREIGN KEY ("recruitmentInvoiceId") REFERENCES "RecruitmentInvoice"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

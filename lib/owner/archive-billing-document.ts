import { DocumentArchiveStatus, Prisma, type RecruitmentInvoice } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { renderBillingDocumentPdf } from "@/lib/owner/billing-document-pdf";

const MONTH_NAMES = ["JANVIER", "FEVRIER", "MARS", "AVRIL", "MAI", "JUIN", "JUILLET", "AOUT", "SEPTEMBRE", "OCTOBRE", "NOVEMBRE", "DECEMBRE"];

function jsonObject(value: Prisma.JsonValue | null): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function jsonLines(value: Prisma.JsonValue | null): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter((line): line is Prisma.JsonObject => line !== null && typeof line === "object" && !Array.isArray(line)) : [];
}

export async function archiveBillingDocumentPdf(
  tx: Prisma.TransactionClient,
  invoice: RecruitmentInvoice,
  actor: { id: string; email: string },
): Promise<{ id: string; name: string; fileData: Uint8Array }> {
  const where = {
    recruitmentInvoiceId_documentRevision: {
      recruitmentInvoiceId: invoice.id,
      documentRevision: invoice.revision,
    },
  };
  const prior = await tx.archivedDocument.findUnique({
    where,
    select: { id: true, name: true, fileData: true },
  });
  if (prior?.fileData) return { id: prior.id, name: prior.name, fileData: prior.fileData };

  const issuer = jsonObject(invoice.issuerSnapshot);
  const client = jsonObject(invoice.clientSnapshot);
  const bank = jsonObject(invoice.bankAccountSnapshot);
  const lines = jsonLines(invoice.lineItems);
  if (!text(issuer.legalName) || !text(client.name) || !text(bank.iban) || lines.length === 0) {
    throw new Error("Les instantanés de facturation sont incomplets ; impossible de générer le PDF.");
  }
  const pdf = await renderBillingDocumentPdf({
    documentType: invoice.documentType === "QUOTE" ? "QUOTE" : "INVOICE",
    number: invoice.invoiceNumber,
    status: invoice.status,
    revision: invoice.revision,
    createdAt: invoice.createdAt,
    issuedAt: invoice.issuedAt,
    dueAt: invoice.dueAt,
    validUntilAt: invoice.validUntilAt,
    description: invoice.description,
    currency: invoice.currency,
    amountHt: invoice.amountHt,
    vatRate: invoice.vatRate,
    amountTva: invoice.amountTva,
    amountTtc: invoice.amountTtc,
    depositAmount: invoice.depositAmount,
    paymentDays: invoice.paymentDays,
    paymentTerms: invoice.paymentTerms,
    notes: invoice.notes,
    issuer,
    client,
    bank,
    lines,
  });
  if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Le générateur n’a pas produit un PDF valide.");

  const date = invoice.issuedAt ?? invoice.createdAt;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const monthName = MONTH_NAMES[month - 1];
  const circuit = invoice.bankAccountKey === "BE" ? "BE" : "FR";
  const kind = invoice.documentType === "QUOTE" ? "DEVIS" : "FACTURES";
  const name = `${invoice.invoiceNumber}-v${invoice.revision}.pdf`;
  const categoryPath = `ARCHIVAGE/COMPTABILITE/${circuit}/${year}/${monthName}/${kind}`;
  const created = await tx.archivedDocument.create({
    data: {
      name,
      originalName: name,
      mimeType: "application/pdf",
      fileData: pdf,
      size: pdf.byteLength,
      senderUserId: actor.id,
      senderRole: "OWNER",
      senderEmail: actor.email,
      categoryPath,
      status: DocumentArchiveStatus.VERIFIE,
      docType: invoice.documentType === "QUOTE" ? "DEVIS" : "FACTURE",
      companyId: invoice.companyId,
      jobId: invoice.jobId,
      amountHt: invoice.amountHt,
      amountTva: invoice.amountTva,
      amountTtc: invoice.amountTtc,
      year,
      month,
      quarter: Math.ceil(month / 3),
      recruitmentInvoiceId: invoice.id,
      documentRevision: invoice.revision,
      verifiedAt: new Date(),
      verifiedByUserId: actor.id,
    },
    select: { id: true, name: true, fileData: true },
  });
  const fileData = created.fileData;
  if (!fileData) throw new Error("Le PDF généré n’a pas été conservé dans l’archive.");
  await tx.auditLog.create({
    data: {
      actorUserId: actor.id,
      actorRole: "OWNER",
      action: "ARCHIVE_RECRUITMENT_BILLING_PDF",
      targetType: "ARCHIVED_DOCUMENT",
      targetId: created.id,
      details: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, revision: invoice.revision, circuit },
    },
  });
  return { id: created.id, name: created.name, fileData };
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

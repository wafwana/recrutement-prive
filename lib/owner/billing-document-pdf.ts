import PDFDocument from "pdfkit";

export type BillingDocumentPdfInput = {
  documentType: "QUOTE" | "INVOICE";
  number: string;
  status: string;
  revision: number;
  createdAt: Date;
  issuedAt: Date | null;
  dueAt: Date | null;
  validUntilAt: Date | null;
  description: string;
  currency: string;
  amountHt: number;
  vatRate: number;
  amountTva: number;
  amountTtc: number;
  depositAmount: number;
  paymentDays: number;
  paymentTerms: string | null;
  notes: string | null;
  issuer: Record<string, unknown>;
  client: Record<string, unknown>;
  bank: Record<string, unknown>;
  lines: Array<Record<string, unknown>>;
};

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function date(value: Date | null): string {
  return value ? value.toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—";
}

export async function renderBillingDocumentPdf(input: BillingDocumentPdfInput): Promise<Buffer> {
  const document = new PDFDocument({ size: "A4", margin: 48, info: { Title: `${input.documentType === "QUOTE" ? "Devis" : "Facture"} ${input.number}`, Author: "Recrutement Privé" } });
  const chunks: Uint8Array[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Uint8Array) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });
  const money = new Intl.NumberFormat("fr-FR", { style: "currency", currency: input.currency || "EUR" });
  const heading = input.documentType === "QUOTE" ? "DEVIS" : "FACTURE";
  const issuerName = text(input.issuer.legalName);
  const issuerAddress = [input.issuer.address, input.issuer.postalCode, input.issuer.city, input.issuer.country].map(text).filter(Boolean).join(" ");
  const clientName = text(input.client.name);
  const clientAddress = [input.client.address, input.client.postalCode, input.client.city, input.client.country].map(text).filter(Boolean).join(" ");

  document.fillColor("#10243a").font("Helvetica-Bold").fontSize(23).text("RECRUTEMENT PRIVÉ", 48, 42);
  document.fillColor("#9a7734").fontSize(15).text(heading, 390, 48, { align: "right" });
  document.fillColor("#10243a").font("Helvetica-Bold").fontSize(12).text(input.number, 48, 90);
  document.font("Helvetica").fontSize(9).fillColor("#475569").text(
    `${input.status === "DRAFT" ? "BROUILLON — NON ÉMIS" : input.status} · Version ${input.revision}`,
    48, 108,
  );
  document.moveTo(48, 130).lineTo(547, 130).lineWidth(1).strokeColor("#c7a15a").stroke();

  const partiesY = 150;
  document.fillColor("#9a7734").font("Helvetica-Bold").fontSize(8).text("ÉMETTEUR", 48, partiesY);
  document.fillColor("#10243a").fontSize(10).text(issuerName, 48, partiesY + 16, { width: 230 });
  document.font("Helvetica").fontSize(8).fillColor("#475569")
    .text(text(input.issuer.legalForm), 48, partiesY + 31)
    .text(issuerAddress, 48, partiesY + 44, { width: 230 })
    .text(`SIREN ${text(input.issuer.siren)} · SIRET ${text(input.issuer.siret)}`, 48, partiesY + 68)
    .text(text(input.issuer.invoiceEmail), 48, partiesY + 81);

  document.fillColor("#9a7734").font("Helvetica-Bold").fontSize(8).text("CLIENT", 320, partiesY);
  document.fillColor("#10243a").fontSize(10).text(clientName, 320, partiesY + 16, { width: 227 });
  document.font("Helvetica").fontSize(8).fillColor("#475569")
    .text(clientAddress, 320, partiesY + 32, { width: 227 })
    .text(text(input.client.contactEmail), 320, partiesY + 56, { width: 227 });

  const detailsY = partiesY + 110;
  document.fillColor("#475569").font("Helvetica").fontSize(8)
    .text(`Date du document : ${date(input.issuedAt || input.createdAt)}`, 48, detailsY)
    .text(`Échéance : ${date(input.dueAt)}`, 220, detailsY)
    .text(`Valable jusqu’au : ${date(input.validUntilAt)}`, 390, detailsY);
  document.fillColor("#10243a").font("Helvetica-Bold").fontSize(10).text(input.description, 48, detailsY + 25, { width: 499 });

  let tableY = detailsY + 58;
  const drawTableHeader = () => {
    document.rect(48, tableY, 499, 23).fill("#10243a");
    document.fillColor("#ffffff").font("Helvetica-Bold").fontSize(8)
      .text("PRESTATION", 56, tableY + 7, { width: 205 })
      .text("QTÉ", 264, tableY + 7, { width: 36, align: "right" })
      .text("PU HT", 307, tableY + 7, { width: 68, align: "right" })
      .text("REMISE", 382, tableY + 7, { width: 56, align: "right" })
      .text("TOTAL HT", 445, tableY + 7, { width: 94, align: "right" });
    tableY += 23;
  };
  drawTableHeader();
  for (const [index, line] of input.lines.entries()) {
    const description = text(line.description).slice(0, 300);
    document.font("Helvetica").fontSize(8);
    const rowHeight = Math.max(26, document.heightOfString(description, { width: 200 }) + 12);
    if (tableY + rowHeight > 700) {
      document.addPage();
      tableY = 48;
      drawTableHeader();
    }
    if (index % 2 === 0) document.rect(48, tableY, 499, rowHeight).fill("#f5f7fa");
    document.fillColor("#10243a").font("Helvetica").fontSize(8)
      .text(description, 56, tableY + 7, { width: 200 })
      .text(text(line.quantity), 264, tableY + 7, { width: 36, align: "right" })
      .text(money.format(Number(line.unitAmount) || 0), 307, tableY + 7, { width: 68, align: "right" })
      .text(`${Number(line.discountPercent) || 0} %`, 382, tableY + 7, { width: 56, align: "right" })
      .text(money.format(Number(line.totalHt) || 0), 445, tableY + 7, { width: 94, align: "right" });
    tableY += rowHeight;
  }

  tableY += 22;
  if (tableY > 645) {
    document.addPage();
    tableY = 55;
  }
  document.moveTo(320, tableY).lineTo(547, tableY).strokeColor("#cbd5e1").stroke();
  document.fillColor("#475569").font("Helvetica").fontSize(9)
    .text("Total HT", 330, tableY + 12)
    .text(money.format(input.amountHt), 430, tableY + 12, { width: 109, align: "right" })
    .text(`TVA (${input.vatRate} %)`, 330, tableY + 29)
    .text(money.format(input.amountTva), 430, tableY + 29, { width: 109, align: "right" });
  document.fillColor("#10243a").font("Helvetica-Bold").fontSize(12)
    .text("TOTAL TTC", 330, tableY + 50)
    .text(money.format(input.amountTtc), 420, tableY + 48, { width: 119, align: "right" });

  let footerY = tableY + 82;
  const vatRegime = text(input.issuer.vatRegime);
  const legalMention = vatRegime === "FRANCHISE_BASE"
    ? text(input.issuer.vatMention)
    : `N° TVA : ${text(input.issuer.vatNumber)}`;
  if (legalMention.trim()) {
    document.fillColor("#475569").font("Helvetica").fontSize(8).text(legalMention, 48, footerY, { width: 499 });
    footerY = document.y + 8;
  }
  document.fillColor("#9a7734").font("Helvetica-Bold").fontSize(8).text("RÈGLEMENT", 48, footerY);
  document.fillColor("#475569").font("Helvetica").fontSize(8)
    .text(`${text(input.bank.label)} · ${text(input.bank.bankName)} · Titulaire : ${text(input.bank.accountHolder)}`, 48, footerY + 14, { width: 499 })
    .text(`IBAN ${text(input.bank.iban)} · BIC ${text(input.bank.bic)}`, 48, footerY + 27, { width: 499 })
    .text(`Règlement sous ${input.paymentDays} jours · Acompte prévu ${money.format(input.depositAmount)}`, 48, footerY + 40, { width: 499 });
  if (input.bank.paymentInstructions) {
    document.text(text(input.bank.paymentInstructions), 48, footerY + 53, { width: 499 });
    footerY += 13;
  }
  if (input.paymentTerms) {
    document.text(`Conditions : ${input.paymentTerms}`, 48, footerY + 53, { width: 499 });
    footerY += 13;
  }
  if (input.notes) document.text(input.notes, 48, footerY + 66, { width: 499 });
  if (input.documentType === "QUOTE") {
    document.moveTo(48, 730).lineTo(547, 730).strokeColor("#cbd5e1").stroke();
    document.fillColor("#475569").font("Helvetica").fontSize(8)
      .text("Bon pour accord · Nom et qualité : ____________________   Date : __________   Signature :", 48, 740, { width: 499 });
  }
  document.end();
  return result;
}

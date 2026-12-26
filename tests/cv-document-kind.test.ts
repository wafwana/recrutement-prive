// Tests synthétiques uniquement : aucun CV réel, aucune donnée personnelle.
import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyCvUpload, detectDocumentFormat } from "@/lib/cv/document-kind";

const CV_LINES = [
  "Curriculum Vitae",
  "Profil : technicien de maintenance",
  "Experience professionnelle 2019 - 2024 : maintenance industrielle",
  "Formation : BTS maintenance",
  "Competences : hydraulique, pneumatique, diagnostic",
  "Langues : francais, anglais",
  "Contact : candidat.test@example.invalid - 06 00 00 00 00",
];

const INVOICE_LINES = [
  "Facture numero 2026-001",
  "Total TTC : 1200 EUR",
  "IBAN : FR00 0000 0000 0000",
  "Conditions generales de vente applicables",
];

function syntheticPdf(lines: string[]) {
  const stream = lines
    .map((line, i) => `BT /F1 12 Tf 50 ${750 - i * 20} Td (${line.replace(/[()\\]/g, "")}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** ZIP minimal (méthode store) pour fabriquer DOCX/XLSX synthétiques. */
function syntheticZip(entries: Record<string, string>) {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const nameBuffer = Buffer.from(name);
    const data = Buffer.from(content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    chunks.push(local, nameBuffer, data);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt32LE(crc32(data), 16);
    header.writeUInt32LE(data.length, 20);
    header.writeUInt32LE(data.length, 24);
    header.writeUInt16LE(nameBuffer.length, 28);
    header.writeUInt32LE(offset, 42);
    central.push(header, nameBuffer);
    offset += 30 + nameBuffer.length + data.length;
  }
  const centralSize = central.reduce((sum, chunk) => sum + chunk.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(entries).length, 8);
  eocd.writeUInt16LE(Object.keys(entries).length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, eocd]);
}

function syntheticDocx(lines: string[]) {
  const paragraphs = lines
    .map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`)
    .join("");
  return syntheticZip({
    "[Content_Types].xml": '<?xml version="1.0"?><Types/>',
    "word/document.xml": `<?xml version="1.0"?><w:document xmlns:w="urn:x"><w:body>${paragraphs}</w:body></w:document>`,
  });
}

function fakeAnalyzer(calls: Array<{ mimeType: string; text: string | null }>) {
  return async ({ mimeType, text }: { mimeType: string; text: string | null }) => {
    calls.push({ mimeType, text });
    return { skills: ["maintenance"], source: "local-synthetic" };
  };
}

test("CV PDF au nom inhabituel, type explicite CV : accepté et analysé", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "document-final (2)",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(CV_LINES),
    explicitDocType: "CV",
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, true);
  assert.equal(result.docType, "CV");
  assert.equal(result.detectedFormat, "pdf");
  assert.equal(result.shouldAnalyze, true);
  assert.equal(calls.length, 1);
  assert.match(calls[0].text ?? "", /Curriculum Vitae/);
});

test("CV DOCX au nom inhabituel sans extension : accepté et analysé", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "scan_0042",
    declaredMime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: syntheticDocx(CV_LINES),
    explicitDocType: "CV",
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, true);
  assert.equal(result.detectedFormat, "docx");
  assert.equal(result.shouldAnalyze, true);
  assert.match(calls[0].text ?? "", /Competences/);
});

test("sans type explicite, le contenu CV suffit malgré un nom neutre (repli legacy)", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "piece-jointe.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(CV_LINES),
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, true);
  assert.equal(result.docType, "CV");
  assert.equal(calls.length, 1);
});

test("fichier renommé trompeur : DOCX déclaré PDF rejeté, jamais analysé", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "cv.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticDocx(CV_LINES),
    explicitDocType: "CV",
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, false);
  assert.match(result.error ?? "", /ne correspond pas/);
  assert.equal(calls.length, 0);
});

test("XLSX reconnu comme xlsx ; renommé .docx rejeté (MIME incohérent)", async () => {
  const xlsxLike = syntheticZip({
    "[Content_Types].xml": '<?xml version="1.0"?><Types/>',
    "xl/workbook.xml": "<workbook/>",
  });
  assert.equal(detectDocumentFormat(xlsxLike), "xlsx");
  const result = await classifyCvUpload({
    fileName: "cv.docx",
    declaredMime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: xlsxLike,
    explicitDocType: "CV",
  });
  assert.equal(result.ok, false);
});

test("non-CV manifeste (facture) rejeté proprement quand un CV est exigé", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "cv.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(INVOICE_LINES),
    expectedCv: true,
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, false);
  assert.match(result.error ?? "", /ne semble pas être un CV/);
  assert.equal(calls.length, 0);
});

test("type explicite non-CV respecté même si le nom contient « cv » : pas d'analyse", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "cv-diplome.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(CV_LINES),
    explicitDocType: "DIPLOME",
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, true);
  assert.equal(result.docType, "DIPLOME");
  assert.equal(result.shouldAnalyze, false);
  assert.equal(calls.length, 0);
});

test("sans type explicite, une facture nommée cv.pdf devient AUTRE, pas un CV analysé", async () => {
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const result = await classifyCvUpload({
    fileName: "cv.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(INVOICE_LINES),
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(result.ok, true);
  assert.equal(result.docType, "AUTRE");
  assert.equal(calls.length, 0);
});

test("photo JPG/PNG/HEIC de CV acceptée ; exécutable renommé .pdf rejeté", async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const photo = await classifyCvUpload({
    fileName: "cv.jpg", declaredMime: "image/jpeg", buffer: jpeg, explicitDocType: "CV",
  });
  assert.equal(photo.ok, true);
  assert.equal(photo.detectedFormat, "jpeg");
  const png = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0]);
  assert.equal(detectDocumentFormat(png), "png");
  const heic = Buffer.concat([Buffer.from([0,0,0,24]), Buffer.from("ftypheic"), Buffer.alloc(8)]);
  assert.equal(detectDocumentFormat(heic), "heic");
  const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(64, 1)]);
  const renamed = await classifyCvUpload({
    fileName: "cv.pdf", declaredMime: "application/pdf", buffer: exe, explicitDocType: "CV",
  });
  assert.equal(renamed.ok, false);
});

test("antivirus fail-closed inchangé : indisponible ou infecté = rejet avant analyse", async () => {
  for (const status of ["unavailable", "infected"]) {
    const calls: Array<{ mimeType: string; text: string | null }> = [];
    const result = await classifyCvUpload({
      fileName: "document.pdf",
      declaredMime: "application/pdf",
      buffer: syntheticPdf(CV_LINES),
      explicitDocType: "CV",
      scanRequired: true,
      scan: async () => ({ status, reason: "synthetic" }),
      analyze: fakeAnalyzer(calls),
    });
    assert.equal(result.ok, false, status);
    assert.equal(calls.length, 0, status);
  }
  const calls: Array<{ mimeType: string; text: string | null }> = [];
  const clean = await classifyCvUpload({
    fileName: "document.pdf",
    declaredMime: "application/pdf",
    buffer: syntheticPdf(CV_LINES),
    explicitDocType: "CV",
    scanRequired: true,
    scan: async () => ({ status: "clean" }),
    analyze: fakeAnalyzer(calls),
  });
  assert.equal(clean.ok, true);
  assert.equal(calls.length, 1);
});

test("taille : vide et > 10 Mo rejetés", async () => {
  const empty = await classifyCvUpload({ fileName: "cv.pdf", buffer: Buffer.alloc(0), explicitDocType: "CV" });
  assert.equal(empty.ok, false);
  const huge = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(10 * 1024 * 1024, 0x20)]);
  const tooBig = await classifyCvUpload({
    fileName: "cv.pdf", declaredMime: "application/pdf", buffer: huge, explicitDocType: "CV",
  });
  assert.equal(tooBig.ok, false);
});

test("CV PDF scanné sans texte extractible : accepté en type explicite, analyse différée", async () => {
  const scanned = syntheticPdf([]);
  const result = await classifyCvUpload({
    fileName: "IMG_2049.pdf",
    declaredMime: "application/pdf",
    buffer: scanned,
    explicitDocType: "CV",
    expectedCv: true,
  });
  assert.equal(result.ok, true);
  assert.equal(result.docType, "CV");
  assert.equal(result.analysisDeferred, true);
});

test("intégration : le nom ne décide plus du type (regex supprimée, sélecteur UI, signature partout)", async () => {
  const { readFileSync } = await import("node:fs");
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  assert.doesNotMatch(actions, /curriculum\|vitae/);
  assert.match(actions, /resolveCandidateDocType/);
  assert.match(actions, /detectDocumentFormat/);
  const ui = readFileSync("app/espace/candidat/DocumentManager.tsx", "utf8");
  assert.match(ui, /name="docType"/);
  const analyzer = readFileSync("lib/cv/analyzer.ts", "utf8");
  assert.match(analyzer, /detectDocumentFormat\(buffer\)/);
  const cron = readFileSync("app/api/cron/cv-rematch/route.ts", "utf8");
  assert.doesNotMatch(cron, /endsWith\("\.pdf"\) \? "application\/pdf"/);
  const email = readFileSync("lib/email/cv-import.ts", "utf8");
  assert.doesNotMatch(email, /mimeType \|\| "application\/pdf"/);
  assert.match(email, /detectDocumentFormat\(input\.fileBuffer\)/);
});

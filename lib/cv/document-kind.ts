// Reconnaissance d'un CV par signature/contenu et type documentaire
// explicite, jamais par le seul nom de fichier (P0 CV nom inhabituel).
// Classification 100 % locale : aucun envoi IA, aucune donnée personnelle
// ne quitte le serveur. Le scan antivirus fail-closed existant reste
// appliqué par les appelants avant persistance/analyse.
import { inflateSync, inflateRawSync } from "node:zlib";

export const MAX_CV_FILE_SIZE = 10 * 1024 * 1024;

export type DocumentFormat = "pdf" | "doc" | "docx" | "odt" | "rtf" | "text" | "xlsx" | "pptx" | "jpeg" | "png" | "gif" | "webp" | "heic" | "bmp" | "tiff";

export const ACCEPTED_DOCUMENT_ACCEPT = ".pdf,.doc,.docx,.odt,.rtf,.txt,.xls,.xlsx,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.bmp,.tif,.tiff,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/rtf,text/plain,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,image/bmp,image/tiff";
export const ACCEPTED_DOCUMENT_LABEL = "PDF, Word, ODT, RTF, texte, Excel, PowerPoint ou photo/scan (JPG, PNG, HEIC…) — 10 Mo maximum";

export const MIME_BY_FORMAT: Record<DocumentFormat, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  odt: "application/vnd.oasis.opendocument.text",
  rtf: "application/rtf",
  text: "text/plain",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  bmp: "image/bmp",
  tiff: "image/tiff",
};

const FORMAT_BY_MIME = new Map<string, DocumentFormat>(
  Object.entries(MIME_BY_FORMAT).map(([format, mime]) => [mime, format as DocumentFormat]),
);
FORMAT_BY_MIME.set("text/csv", "text");
FORMAT_BY_MIME.set("text/rtf", "rtf");
FORMAT_BY_MIME.set("image/jpg", "jpeg");
FORMAT_BY_MIME.set("image/heif", "heic");
FORMAT_BY_MIME.set("image/x-ms-bmp", "bmp");
FORMAT_BY_MIME.set("application/vnd.ms-excel", "doc");
FORMAT_BY_MIME.set("application/vnd.ms-powerpoint", "doc");

export const CANDIDATE_DOC_TYPES = ["CV", "DIPLOME", "CERTIFICAT", "ATTESTATION", "IDENTITE", "AUTRE"] as const;
export type CandidateDocType = (typeof CANDIDATE_DOC_TYPES)[number];
const DOC_TYPES = new Set<string>(CANDIDATE_DOC_TYPES);

export function formatForMime(mime: string): DocumentFormat | null {
  return FORMAT_BY_MIME.get(mime.trim().toLowerCase()) ?? null;
}

function hasPrefix(buffer: Buffer, prefix: number[]) {
  return prefix.every((value, index) => buffer[index] === value);
}

/** Liste les entrées d'un ZIP (répertoire central) sans dépendance externe. */
type ZipEntry = { name: string; method: number; compressedSize: number; localOffset: number };

export function listZipEntries(buffer: Buffer): ZipEntry[] | null {
  // End Of Central Directory : signature PK\x05\x06, cherchée depuis la fin.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 65536); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) return null;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    entries.push({ name, method, compressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function readZipEntry(buffer: Buffer, entry: ZipEntry): Buffer | null {
  const offset = entry.localOffset;
  if (offset + 30 > buffer.length || buffer.readUInt32LE(offset) !== 0x04034b50) return null;
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const start = offset + 30 + nameLength + extraLength;
  const data = buffer.subarray(start, start + entry.compressedSize);
  try {
    if (entry.method === 0) return Buffer.from(data);
    if (entry.method === 8) return inflateRawSync(data);
  } catch { return null; }
  return null;
}

/**
 * Détecte le format réel par signature binaire, indépendamment du nom
 * et du MIME déclaré. Renvoie null si aucun format CV admis ne correspond.
 * Un ZIP n'est un DOCX que s'il contient la structure WordprocessingML
 * (un XLSX/PPTX/ZIP renommé .docx est donc rejeté, ce que la seule
 * signature PK de validateUploadedDocument ne permet pas aujourd'hui).
 */
export function detectDocumentFormat(buffer: Buffer): DocumentFormat | null {
  if (!buffer || buffer.length === 0) return null;
  if (hasPrefix(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // %PDF-
  if (hasPrefix(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "doc"; // OLE
  if (hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04])) { // ZIP
    const entries = listZipEntries(buffer);
    if (!entries) return null;
    const names = new Set(entries.map((entry) => entry.name));
    if (names.has("[Content_Types].xml") && names.has("word/document.xml")) return "docx";
    if (names.has("[Content_Types].xml") && names.has("xl/workbook.xml")) return "xlsx";
    if (names.has("[Content_Types].xml") && names.has("ppt/presentation.xml")) return "pptx";
    const mimeEntry = entries.find((entry) => entry.name === "mimetype");
    const mime = mimeEntry ? readZipEntry(buffer, mimeEntry)?.toString("utf8").trim() : null;
    if (mime === "application/vnd.oasis.opendocument.text") return "odt";
    return null;
  }
  if (hasPrefix(buffer, [0xff, 0xd8, 0xff])) return "jpeg";
  if (hasPrefix(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (buffer.subarray(0, 4).toString("latin1") === "GIF8") return "gif";
  if (buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (hasPrefix(buffer, [0x42, 0x4d])) return "bmp";
  if (hasPrefix(buffer, [0x49, 0x49, 0x2a, 0x00]) || hasPrefix(buffer, [0x4d, 0x4d, 0x00, 0x2a])) return "tiff";
  if (buffer.subarray(4, 8).toString("latin1") === "ftyp" && /^(heic|heix|hevc|mif1|mif2|heim|heis|hevm|hevs)$/.test(buffer.subarray(8, 12).toString("latin1"))) return "heic";
  if (buffer.subarray(0, 5).toString("latin1") === "{\\rtf") return "rtf";
  // Texte brut : UTF-8 strict, sans octet de contrôle (mêmes règles que
  // la branche texte de validateUploadedDocument, sans exiger l'extension).
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    if (text.trim() && !/\x00|[\x01-\x08\x0B\x0C\x0E-\x1F]/.test(text)) return "text";
  } catch { /* pas du texte */ }
  return null;
}

/** Extraction locale simplifiée du prototype (PDF/DOCX/texte synthétiques).
 *  En intégration : extractTextFromCvBuffer existant (pdf-parse/mammoth),
 *  appelé avec le format détecté plutôt que le nom de fichier. */
export function extractTextLocally(buffer: Buffer, format: DocumentFormat): string | null {
  if (format === "text") return buffer.toString("utf8").trim() || null;
  if (format === "docx") {
    const entries = listZipEntries(buffer) ?? [];
    const documentEntry = entries.find((entry) => entry.name === "word/document.xml");
    const xml = documentEntry ? readZipEntry(buffer, documentEntry)?.toString("utf8") : null;
    if (!xml) return null;
    const text = xml
      .replace(/<w:p[\s>]/g, "\n<w:p ")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .trim();
    return text || null;
  }
  if (format === "pdf") {
    const raw = buffer.toString("latin1");
    const chunks = [];
    for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
      let content = match[1];
      try { content = inflateSync(Buffer.from(content, "latin1")).toString("latin1"); } catch { /* flux non compressé */ }
      for (const literal of content.matchAll(/\((?:\\.|[^\\()])*\)\s*(?:Tj|TJ|'|")/g)) {
        chunks.push(literal[0].slice(1, literal[0].lastIndexOf(")")).replace(/\\([()\\])/g, "$1"));
      }
      for (const array of content.matchAll(/\[((?:\((?:\\.|[^\\()])*\)|[^\]])*)\]\s*TJ/g)) {
        for (const literal of array[1].matchAll(/\((?:\\.|[^\\()])*\)/g)) {
          chunks.push(literal[0].slice(1, -1).replace(/\\([()\\])/g, "$1"));
        }
      }
    }
    const text = chunks.join("\n").trim();
    return text || null;
  }
  return null; // DOC (OLE) : pas d'extraction locale dans le prototype.
}

const CV_SIGNALS = [
  /\bcurriculum\s+vitae\b/i,
  /\bexp[ée]riences?\s+(professionnelles?|de\s+travail)\b/i,
  /\bparcours\s+professionnel\b/i,
  /\bformation(s)?\b/i,
  /\bcomp[ée]tences?\b/i,
  /\blangues?\b/i,
  /\bprofil\b/i,
  /[\w.+-]+@[\w-]+\.[\w.]+/, // e-mail de contact dans le contenu
  /(?:\+33|0)[\s.-]?[1-9](?:[\s.-]?\d{2}){4}/, // téléphone FR
  /\b(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|aujourd'hui|pr[ée]sent)\b/i, // plage de dates
];

const NON_CV_SIGNALS = [
  /\bfacture\b/i,
  /\btotal\s+(ttc|ht)\b/i,
  /\biban\b/i,
  /\bdevis\b/i,
  /\bbon\s+de\s+commande\b/i,
  /\bconditions\s+g[ée]n[ée]rales\s+de\s+vente\b/i,
];

/** Score de contenu : sert uniquement de repli quand aucun type explicite
 *  n'est fourni, et de garde-fou « non-CV manifeste » quand un CV est exigé.
 *  Il ne remplace jamais le choix explicite de l'utilisateur. */
export type CvContentScore = { cvScore: number; nonCvScore: number; looksLikeCv: boolean; looksLikeNonCv: boolean };

export function scoreCvContent(text: string | null): CvContentScore {
  if (!text) return { cvScore: 0, nonCvScore: 0, looksLikeCv: false, looksLikeNonCv: false };
  const cvScore = CV_SIGNALS.filter((rx) => rx.test(text)).length;
  const nonCvScore = NON_CV_SIGNALS.filter((rx) => rx.test(text)).length;
  return {
    cvScore,
    nonCvScore,
    looksLikeCv: cvScore >= 3,
    looksLikeNonCv: nonCvScore >= 2 && cvScore < 3,
  };
}


export type ClassifyCvUploadInput = {
  fileName: string;
  declaredMime?: string;
  buffer: Buffer;
  explicitDocType?: string;
  expectedCv?: boolean;
  scanRequired?: boolean;
  scan?: (buffer: Buffer) => Promise<{ status: string; reason?: string }>;
  analyze?: (args: { fileName: string; mimeType: string; detectedFormat: DocumentFormat; buffer: Buffer; text: string | null }) => Promise<unknown>;
};

export type ClassifyCvUploadResult = {
  ok: boolean;
  error: string | null;
  docType: CandidateDocType | null;
  detectedFormat: DocumentFormat | null;
  mimeType: string | null;
  folderPath: string | null;
  shouldAnalyze: boolean;
  analysis: unknown;
  analysisDeferred: boolean;
  contentScore: CvContentScore | null;
};

function reject(error: string, detectedFormat: DocumentFormat | null = null): ClassifyCvUploadResult {
  return { ok: false, error, docType: null, detectedFormat, mimeType: null, folderPath: null, shouldAnalyze: false, analysis: null, analysisDeferred: false, contentScore: null };
}

/**
 * Résout le type documentaire : choix explicite de l'utilisateur d'abord,
 * repli par score de contenu local si aucun type n'est fourni (anciens
 * clients). Le nom de fichier n'intervient jamais.
 */
export function resolveCandidateDocType(input: {
  explicitDocType?: string;
  expectedCv?: boolean;
  text: string | null;
}): { docType: CandidateDocType; contentScore: CvContentScore } | { error: string } {
  const requestedType = typeof input.explicitDocType === "string" ? input.explicitDocType.trim().toUpperCase() : "";
  if (requestedType && !DOC_TYPES.has(requestedType)) return { error: "Type de document inconnu." };
  if (input.expectedCv && requestedType && requestedType !== "CV") return { error: "Un CV est requis pour ce parcours." };
  const contentScore = scoreCvContent(input.text);
  if (requestedType) return { docType: requestedType as CandidateDocType, contentScore };
  if (input.expectedCv) return { docType: "CV", contentScore };
  return { docType: contentScore.looksLikeCv ? "CV" : "AUTRE", contentScore };
}

/**
 * Classification complète d'un dépôt CV/document : taille, signature
 * (+ structure DOCX), cohérence MIME déclaré, type explicite, antivirus
 * fail-closed injecté avant persistance/analyse, garde-fou non-CV
 * manifeste uniquement quand un CV est exigé et le texte extractible
 * (un CV scanné sans texte reste accepté, analyse différée).
 */
export async function classifyCvUpload(input: ClassifyCvUploadInput): Promise<ClassifyCvUploadResult> {
  const { buffer, declaredMime = "", explicitDocType, expectedCv = false } = input;
  if (!buffer || buffer.length === 0 || buffer.length > MAX_CV_FILE_SIZE) {
    return reject("Le fichier doit être compris entre 1 octet et 10 Mo.");
  }
  const detectedFormat = detectDocumentFormat(buffer);
  if (!detectedFormat) {
    return reject("Format de document non accepté ou contenu illisible. Déposez un PDF, un Word, un texte ou une photo/scan (JPG, PNG, HEIC…) valide.");
  }
  const declaredFormat = declaredMime ? formatForMime(declaredMime) : null;
  if (declaredMime && !declaredFormat) return reject("Format de document non accepté.", detectedFormat);
  if (declaredFormat && declaredFormat !== detectedFormat) {
    return reject("Le contenu réel du fichier ne correspond pas à son type déclaré.", detectedFormat);
  }
  const requestedType = typeof explicitDocType === "string" ? explicitDocType.trim().toUpperCase() : "";
  // Règle OWNER : photo/scan de CV accepté (JPG, PNG, HEIC…) ;
  // analyse différée si le texte n'est pas extractible.
  if (input.scanRequired) {
    if (typeof input.scan !== "function") {
      return reject("Le contrôle antivirus est temporairement indisponible. Votre document n’a pas été enregistré. Réessayez ultérieurement.", detectedFormat);
    }
    const scan = await input.scan(buffer);
    if (scan.status === "infected") return reject("Le document a été bloqué par le contrôle de sécurité.", detectedFormat);
    if (scan.status !== "clean") {
      return reject("Le contrôle antivirus est temporairement indisponible. Votre document n’a pas été enregistré. Réessayez ultérieurement.", detectedFormat);
    }
  }
  const text = extractTextLocally(buffer, detectedFormat);
  const resolved = resolveCandidateDocType({ explicitDocType, expectedCv, text });
  if ("error" in resolved) return reject(resolved.error, detectedFormat);
  const { docType, contentScore } = resolved;
  if (expectedCv && text && contentScore.looksLikeNonCv) {
    return reject("Ce document ne semble pas être un CV. Déposez votre CV en PDF, Word, texte ou photo/scan.", detectedFormat);
  }
  const shouldAnalyze = docType === "CV";
  let analysis: unknown = null;
  if (shouldAnalyze && typeof input.analyze === "function") {
    analysis = await input.analyze({
      fileName: input.fileName,
      mimeType: MIME_BY_FORMAT[detectedFormat],
      detectedFormat,
      buffer,
      text,
    });
  }
  return {
    ok: true,
    error: null,
    docType,
    detectedFormat,
    mimeType: MIME_BY_FORMAT[detectedFormat],
    folderPath: docType === "CV" ? "CANDIDATS/A_CLASSER/A_VERIFIER/CV" : "CANDIDATS/A_CLASSER/A_VERIFIER",
    shouldAnalyze,
    analysis,
    analysisDeferred: shouldAnalyze && !text,
    contentScore,
  };
}

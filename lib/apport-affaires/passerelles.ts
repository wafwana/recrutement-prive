import { createHash } from "crypto";
import type { PublicCompanyIdentity } from "@/lib/company/public-registry";
import { validateUploadedDocument } from "@/lib/security/file-validation";
import { scanBufferWithClamAV } from "@/lib/security/file-scan";
import {
  NETWORK_KINDS, normalizeCompanyName, normalizeSiren, rankBusinessMatches,
  scoreBusinessMatch, type MatchableOpportunity, type MatchScore,
} from "./business";
import { matchSectorToTaxonomy } from "./ecosystem";

// Passerelles Pôle 4 sur le socle Pôle 1, adaptées apporteur d'affaires :
// sourcing entreprises (registre public + entreprises Pôle 1), matching
// normalisé par la taxonomie commune, documents (signature + antivirus du
// socle, fail-closed), paiements (mêmes moyens que le contact sécurisé Pôle 1).
// Aucune coordonnée importée, aucun contact automatique, aucun secret affiché.

export type NetworkCompanyDraft = {
  name: string; normalizedName: string; legalName: string | null;
  siren: string | null; siret: string | null; kind: string;
  sector: string | null; country: string | null; city: string | null;
  website: string | null; sizeBand: string | null;
  sourceType: string; sourceRef: string; sourceCollectedAt: Date;
  verificationStatus: string;
};
function kindOrDefault(kind: unknown): string {
  return typeof kind === "string" && (NETWORK_KINDS as readonly string[]).includes(kind) ? kind : "CLIENT";
}
function clean(value: string | null | undefined, max: number): string | null {
  const text = typeof value === "string" ? value.trim().slice(0, max) : "";
  return text || null;
}

// Registre public Pôle 1 → réseau Pôle 4. L'e-mail éventuel du registre
// n'est jamais importé : pas de coordonnée sans consentement tracé.
export function registryToNetworkCompany(
  identity: PublicCompanyIdentity, kind?: unknown,
): NetworkCompanyDraft | null {
  const name = clean(identity.name, 180);
  if (!name || !normalizeCompanyName(name)) return null;
  return {
    name, normalizedName: normalizeCompanyName(name), legalName: name,
    siren: normalizeSiren(identity.siren), siret: clean(identity.siret, 20),
    kind: kindOrDefault(kind),
    sector: clean(identity.apeCode, 120), country: clean(identity.country, 80) || "France",
    city: clean(identity.city, 120),
    website: identity.website && /^https?:\/\//i.test(identity.website) ? identity.website.slice(0, 300) : null,
    sizeBand: null,
    sourceType: "PUBLIC", sourceRef: identity.sourceUrl.slice(0, 500),
    sourceCollectedAt: new Date(identity.collectedAt),
    verificationStatus: "DECLARE",
  };
}

// Entreprise cliente Pôle 1 → candidate au réseau Pôle 4 (import OWNER,
// anti-doublons ensuite). Coordonnées Pôle 1 jamais reprises.
export function pole1CompanyToNetworkCompany(
  company: {
    name: string; siren?: string | null; siret?: string | null;
    apeCode?: string | null; website?: string | null; country?: string | null;
    sourceUrl?: string | null; sourceCollectedAt?: Date | string | null;
  },
  kind?: unknown,
): NetworkCompanyDraft | null {
  const name = clean(company.name, 180);
  if (!name || !normalizeCompanyName(name)) return null;
  const collected = company.sourceCollectedAt ? new Date(company.sourceCollectedAt) : new Date();
  return {
    name, normalizedName: normalizeCompanyName(name), legalName: name,
    siren: normalizeSiren(company.siren ?? undefined), siret: clean(company.siret, 20),
    kind: kindOrDefault(kind), sector: clean(company.apeCode, 120),
    country: clean(company.country, 80),
    city: null,
    website: company.website && /^https?:\/\//i.test(company.website) ? company.website.slice(0, 300) : null,
    sizeBand: null,
    sourceType: company.sourceUrl ? "PUBLIC" : "RESEAU_OWNER",
    sourceRef: (company.sourceUrl || "Entreprise Pôle 1 importée par l'OWNER").slice(0, 500),
    sourceCollectedAt: Number.isNaN(collected.getTime()) ? new Date() : collected,
    verificationStatus: "DECLARE",
  };
}

// Matching Pôle 4 normalisé par la taxonomie Pôle 1 : « Industrie » et une
// sous-catégorie du même secteur se rapprochent, code taxonomie expliqué.
function withTaxonomySector<T extends MatchableOpportunity>(o: T): T {
  const matched = matchSectorToTaxonomy(o.sector);
  return matched ? { ...o, sector: matched.name } : o;
}
export function scoreBusinessMatchTaxonomy(
  a: MatchableOpportunity, b: MatchableOpportunity,
): MatchScore & { taxonomyCodes: string[] } {
  const scored = scoreBusinessMatch(withTaxonomySector(a), withTaxonomySector(b));
  const codes = [matchSectorToTaxonomy(a.sector)?.code, matchSectorToTaxonomy(b.sector)?.code]
    .filter((c): c is string => Boolean(c));
  const reasons = codes.length && codes[0] === codes[1]
    ? [...scored.reasons, `Taxonomie commune Pôle 1 : ${codes[0]}`] : scored.reasons;
  return { ...scored, reasons, taxonomyCodes: [...new Set(codes)] };
}
export function rankBusinessMatchesTaxonomy<T extends MatchableOpportunity>(opportunities: T[]) {
  return rankBusinessMatches(opportunities.map(withTaxonomySector))
    .map((pair) => {
      const scored = scoreBusinessMatchTaxonomy(pair.source, pair.target);
      return { ...pair, score: scored.score, reasons: scored.reasons, gaps: scored.gaps };
    });
}

// Documents Pôle 4 : même chaîne que le Pôle 1, signature réelle puis
// antivirus fail-closed. Le fichier n'est pas stocké par ce lot : on trace
// l'empreinte et la référence dans le dossier, aucun contenu conservé.
export async function validateBusinessDocument(file: File): Promise<
  | { ok: true; reference: string; sha256: string; size: number; mimeType: string }
  | { ok: false; error: string; status: number }
> {
  const validated = await validateUploadedDocument(file);
  if (!validated.ok) return { ok: false, error: validated.error, status: 400 };
  const buffer = Buffer.from(await file.arrayBuffer());
  const scan = await scanBufferWithClamAV(buffer);
  if (scan.status === "infected") {
    return { ok: false, error: "Document refusé par l'antivirus du socle.", status: 422 };
  }
  if (scan.status === "unavailable") {
    return {
      ok: false, status: 503,
      error: "Antivirus du socle indisponible : dépôt refusé (fail-closed), réessayez quand le service est rétabli.",
    };
  }
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "document";
  return { ok: true, reference: `${safeName} · sha256:${sha256.slice(0, 16)}`, sha256, size: file.size, mimeType: file.type };
}

// Paiements Pôle 4 : mêmes moyens que le contact sécurisé Pôle 1
// (carte, SEPA, virement), montant issu de la facture Pôle 4, aucun taux.
export const BUSINESS_PAYMENT_METHODS = ["CARD", "SEPA_DEBIT", "BANK_TRANSFER"] as const;
export type BusinessPaymentMethod = (typeof BUSINESS_PAYMENT_METHODS)[number];
export function isBusinessPaymentMethod(value: unknown): value is BusinessPaymentMethod {
  return typeof value === "string" && (BUSINESS_PAYMENT_METHODS as readonly string[]).includes(value);
}
export function businessPaymentReference(invoiceReference: string, invoiceId: string): string {
  const base = invoiceReference.replace(/[^\w-]/g, "").slice(0, 40) || "P4";
  return `${base}-${invoiceId.slice(-8).toUpperCase()}`;
}
export function invoicePayable(status: string): boolean {
  return ["EMISE", "EN_ATTENTE_PAIEMENT", "EN_RETARD", "PARTIELLEMENT_PAYEE"].includes(status);
}
export async function createBusinessCheckout(input: {
  invoiceId: string; reference: string; amountTtc: number; currency: string;
  method: BusinessPaymentMethod; opportunityReference: string;
}): Promise<{ provider: string; reference: string; checkoutUrl: string | null }> {
  if (input.method === "BANK_TRANSFER") {
    return {
      provider: "MANUAL_INVOICE",
      reference: businessPaymentReference(input.reference, input.invoiceId),
      checkoutUrl: null,
    };
  }
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    throw new Error("Le paiement en ligne n'est pas encore activé. Utilisez le virement bancaire.");
  }
  const appUrl = (process.env.AUTH_URL || process.env.NEXTAUTH_URL || "https://www.recrutement-prive.com").replace(/\/$/, "");
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", `${appUrl}/espace/owner/apport-affaires?payment=success`);
  params.set("cancel_url", `${appUrl}/espace/owner/apport-affaires?payment=cancel`);
  params.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
  params.set("line_items[0][price_data][product_data][name]",
    `Facture apport d'affaires ${input.reference} (${input.opportunityReference})`);
  params.set("line_items[0][price_data][unit_amount]", String(Math.round(input.amountTtc * 100)));
  params.set("line_items[0][quantity]", "1");
  params.set("metadata[pole]", "4");
  params.set("metadata[businessInvoiceId]", input.invoiceId);
  params.set("payment_method_types[0]", input.method === "SEPA_DEBIT" ? "sepa_debit" : "card");
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params, cache: "no-store",
  });
  if (!response.ok) throw new Error("Le prestataire de paiement n'a pas pu créer la session.");
  const checkout = await response.json() as { id?: string; url?: string };
  if (!checkout.id || !checkout.url) throw new Error("Session de paiement invalide.");
  return { provider: "STRIPE", reference: checkout.id, checkoutUrl: checkout.url };
}

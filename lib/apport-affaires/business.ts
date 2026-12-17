// Pôle 4 — apport d'affaires : logique métier pure (sans base de données).
// Sept domaines, cycle fermé, anti-doublons réseau, matching commercial
// déterministe expliqué, commissions sans taux par défaut, indicateurs
// prévisionnel / contractuel / facturé / encaissé strictement séparés.
// Aucune coordonnée n'est inventée, aucun contact n'est automatique :
// toute mise en relation exige une validation humaine de l'OWNER.

export const BUSINESS_DOMAINS = [
  { code: "A", label: "Prospection B2B", text: "Identifier et qualifier des entreprises cibles, avec provenance et niveau de vérification tracés." },
  { code: "B", label: "Produits, fournisseurs & import-export", text: "Sourcer produits et fournisseurs, comparer les offres et organiser la commercialisation." },
  { code: "C", label: "Apport d'affaires & partenariats", text: "Rapprocher besoins et offres, structurer les partenariats et suivre chaque affaire jusqu'à sa clôture." },
  { code: "D", label: "Investissements, acquisitions & cessions", text: "Préparer et suivre les dossiers ; les opérations réglementées restent réservées aux professionnels habilités." },
  { code: "E", label: "Entreprises en difficulté & rentabilité", text: "Diagnostic, analyse des coûts et des marges, recommandations et pilotage de la rentabilité." },
  { code: "F", label: "Optimisation des coûts & des stocks", text: "Réduire les coûts, fiabiliser les stocks et mesurer les gains constatés, pas seulement estimés." },
  { code: "G", label: "Logiciels, transformation numérique & IA", text: "Choisir et déployer les outils qui font gagner du temps et des clients, en lien avec le Pôle 2." },
] as const;
export type BusinessDomain = (typeof BUSINESS_DOMAINS)[number]["code"];

export const OPPORTUNITY_KINDS = ["BESOIN", "OFFRE"] as const;
export const PARTNERSHIP_TYPES = ["DISTRIBUTION", "FOURNITURE", "PARTENARIAT", "INVESTISSEMENT", "CESSION", "REPRISE", "PRESTATION", "AUTRE"] as const;
export const SOURCE_TYPES = ["DECLARATION", "SOURCING", "RESEAU_OWNER", "APPORTEUR", "PARTENAIRE", "PUBLIC"] as const;
export const VERIFICATION_STATUSES = ["NON_VERIFIE", "DECLARE", "VERIFIE"] as const;
export const POTENTIAL_BASES = ["CONSTATE", "DECLARE", "ESTIME", "OBJECTIF"] as const;
export const NETWORK_KINDS = ["CLIENT", "FOURNISSEUR", "PARTENAIRE", "PRESTATAIRE", "INVESTISSEUR", "REPRENEUR", "AUTRE"] as const;
export const EXCHANGE_KINDS = ["ECHANGE", "TACHE", "RELANCE", "RDV", "APPEL", "EMAIL_AUTORISE", "NOTE"] as const;

export const OPPORTUNITY_STATUSES = [
  "RECHERCHE", "DECLARATION", "QUALIFICATION", "VERIFICATION", "MATCHING",
  "PROPOSITION", "MISE_EN_RELATION", "NEGOCIATION", "CONTRAT", "REALISATION",
  "FACTURATION", "PAIEMENT", "CLOTURE",
] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];

export const STATUS_LABELS: Record<string, string> = {
  RECHERCHE: "Recherche", DECLARATION: "Déclaration", QUALIFICATION: "Qualification",
  VERIFICATION: "Vérification", MATCHING: "Matching", PROPOSITION: "Proposition",
  MISE_EN_RELATION: "Mise en relation", NEGOCIATION: "Négociation", CONTRAT: "Contrat",
  REALISATION: "Réalisation", FACTURATION: "Facturation", PAIEMENT: "Paiement", CLOTURE: "Clôture",
};

// Transitions fermées du cycle : avance d'une étape, retour d'une étape pour
// correction, ou clôture. Aucun saut (ex. déclaration → paiement) n'est permis.
export const STATUS_TRANSITIONS: Record<OpportunityStatus, OpportunityStatus[]> = (() => {
  const map = {} as Record<OpportunityStatus, OpportunityStatus[]>;
  OPPORTUNITY_STATUSES.forEach((status, index) => {
    const next: OpportunityStatus[] = [];
    if (index + 1 < OPPORTUNITY_STATUSES.length) next.push(OPPORTUNITY_STATUSES[index + 1]);
    if (index > 0) next.push(OPPORTUNITY_STATUSES[index - 1]);
    if (status !== "CLOTURE") next.push("CLOTURE");
    map[status] = [...new Set(next)];
  });
  map.CLOTURE = [];
  return map;
})();

export function canTransition(from: string, to: string): boolean {
  const allowed = STATUS_TRANSITIONS[from as OpportunityStatus];
  return Boolean(allowed && (allowed as string[]).includes(to));
}

export const OUTCOMES = ["EN_COURS", "EN_ATTENTE", "CONCLUE", "PERDUE", "ABANDONNEE", "LITIGIEUSE"] as const;
export const TERMINAL_OUTCOMES = ["CONCLUE", "PERDUE", "ABANDONNEE"] as const;
export function canChangeOutcome(from: string, to: string): boolean {
  if (!(OUTCOMES as readonly string[]).includes(to)) return false;
  if ((TERMINAL_OUTCOMES as readonly string[]).includes(from)) return false;
  return from !== to;
}

export const COMMISSION_TYPES = ["FORFAITAIRE", "PROPORTIONNELLE"] as const;
export const COMMISSION_STATUSES = ["PREVUE", "A_VALIDER", "VALIDEE", "FACTUREE", "ENCAISSEE", "REVERSEE", "LITIGIEUSE", "ANNULEE"] as const;
export const COMMISSION_TRANSITIONS: Record<string, string[]> = {
  PREVUE: ["A_VALIDER", "ANNULEE", "LITIGIEUSE"],
  A_VALIDER: ["VALIDEE", "PREVUE", "ANNULEE", "LITIGIEUSE"],
  VALIDEE: ["FACTUREE", "ENCAISSEE", "LITIGIEUSE", "ANNULEE"],
  FACTUREE: ["ENCAISSEE", "LITIGIEUSE"],
  ENCAISSEE: ["REVERSEE", "LITIGIEUSE"],
  REVERSEE: ["LITIGIEUSE"],
  LITIGIEUSE: ["A_VALIDER", "VALIDEE", "ANNULEE"],
  ANNULEE: [],
};
export function canTransitionCommission(from: string, to: string): boolean {
  return Boolean(COMMISSION_TRANSITIONS[from]?.includes(to));
}

// Montant d'une commission : aucun taux ni montant par défaut. Sans assiette
// ou sans taux contractualisé, le montant est inconnu (null), jamais inventé.
export function commissionAmount(c: {
  type: string; amount?: number | null; ratePercent?: number | null; baseAmount?: number | null;
}): number | null {
  if (c.type === "FORFAITAIRE") return typeof c.amount === "number" && Number.isFinite(c.amount) ? c.amount : null;
  if (c.type === "PROPORTIONNELLE") {
    if (typeof c.ratePercent !== "number" || typeof c.baseAmount !== "number") return null;
    if (!Number.isFinite(c.ratePercent) || !Number.isFinite(c.baseAmount)) return null;
    return Math.round(c.baseAmount * c.ratePercent) / 100;
  }
  return null;
}

// --- Anti-doublons réseau -------------------------------------------------
const LEGAL_FORMS = new Set(["sas", "sasu", "sarl", "eurl", "sa", "sci", "snc", "gie", "ets", "ste", "societe", "company", "ltd", "llc", "gmbh", "bv", "srl", "spa"]);
export function normalizeCompanyName(name: string): string {
  return name
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    .split(" ").filter((w) => w && !LEGAL_FORMS.has(w)).join(" ");
}
export function normalizeSiren(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  return digits.length === 9 ? digits : null;
}
export type DuplicateCandidate = { id: string; name: string; reasons: string[] };
export function findCompanyDuplicates(
  candidate: { name: string; siren?: string | null },
  existing: { id: string; name: string; normalizedName?: string; siren?: string | null }[],
): DuplicateCandidate[] {
  const normalized = normalizeCompanyName(candidate.name);
  const siren = normalizeSiren(candidate.siren ?? undefined);
  const out: DuplicateCandidate[] = [];
  for (const item of existing) {
    const reasons: string[] = [];
    if (siren && normalizeSiren(item.siren ?? undefined) === siren) reasons.push("SIREN identique");
    const itemNormalized = item.normalizedName || normalizeCompanyName(item.name);
    if (normalized && itemNormalized === normalized) reasons.push("Nom normalisé identique");
    else if (normalized && itemNormalized) {
      const a = new Set(normalized.split(" ")); const b = new Set(itemNormalized.split(" "));
      const shared = [...a].filter((w) => b.has(w)).length;
      if (shared > 0 && shared / Math.max(a.size, b.size) >= 0.8) reasons.push("Nom très proche");
    }
    if (reasons.length) out.push({ id: item.id, name: item.name, reasons });
  }
  return out;
}

// --- Matching commercial déterministe expliqué ----------------------------
export type MatchableOpportunity = {
  id: string; kind: string; domain: string; sector?: string | null;
  country?: string | null; partnershipType?: string | null; keywords?: unknown;
  qualification?: string; outcome?: string; status?: string;
};
export function normalizeKeywords(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,;]/) : [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const word = item.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().slice(0, 40);
    if (word.length >= 2 && !out.includes(word)) out.push(word);
    if (out.length >= 12) break;
  }
  return out;
}
function normText(value?: string | null): string {
  return (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
export type MatchScore = { eligible: boolean; score: number; reasons: string[]; gaps: string[] };
export function scoreBusinessMatch(a: MatchableOpportunity, b: MatchableOpportunity): MatchScore {
  const reasons: string[] = []; const gaps: string[] = [];
  if (a.id === b.id) return { eligible: false, score: 0, reasons, gaps: ["Même opportunité"] };
  if (!((a.kind === "BESOIN" && b.kind === "OFFRE") || (a.kind === "OFFRE" && b.kind === "BESOIN"))) {
    return { eligible: false, score: 0, reasons, gaps: ["Un besoin se rapproche d'une offre, pas de deux dossiers de même nature"] };
  }
  reasons.push("Besoin et offre complémentaires");
  let score = 10;
  if (a.domain === b.domain) { score += 30; reasons.push(`Même domaine (${a.domain})`); }
  else gaps.push(`Domaines différents (${a.domain} / ${b.domain}) : synergie à vérifier`);
  if (a.sector && b.sector && normText(a.sector) === normText(b.sector)) { score += 20; reasons.push(`Même secteur : ${a.sector}`); }
  else if (a.sector && b.sector) gaps.push(`Secteurs différents (${a.sector} / ${b.sector})`);
  else gaps.push("Secteur non renseigné d'un côté : à qualifier");
  const countryA = normText(a.country); const countryB = normText(b.country);
  if (countryA && countryB && countryA === countryB) { score += 15; reasons.push(`Même pays : ${a.country}`); }
  else if (countryA === "international" || countryB === "international") { score += 8; reasons.push("Périmètre international d'un côté"); }
  else if (countryA && countryB) gaps.push(`Pays différents (${a.country} / ${b.country}) : faisabilité transfrontalière à vérifier`);
  else gaps.push("Pays non renseigné d'un côté : à qualifier");
  if (a.partnershipType && b.partnershipType && a.partnershipType === b.partnershipType) {
    score += 10; reasons.push(`Même type de partenariat : ${a.partnershipType.toLowerCase()}`);
  } else if (a.partnershipType && b.partnershipType) gaps.push("Types de partenariat différents : cadre à aligner");
  const keywordsA = normalizeKeywords(a.keywords); const keywordsB = normalizeKeywords(b.keywords);
  const shared = keywordsA.filter((w) => keywordsB.includes(w));
  if (shared.length) { score += Math.min(15, shared.length * 5); reasons.push(`Mots-clés communs : ${shared.slice(0, 5).join(", ")}`); }
  else gaps.push("Aucun mot-clé commun renseigné");
  return { eligible: score >= 40, score: Math.min(100, score), reasons, gaps };
}
export function rankBusinessMatches<T extends MatchableOpportunity>(opportunities: T[]) {
  const pairs: { source: T; target: T; score: number; reasons: string[]; gaps: string[] }[] = [];
  const open = opportunities.filter((o) => o.outcome !== "CONCLUE" && o.outcome !== "PERDUE" && o.outcome !== "ABANDONNEE" && o.qualification !== "NON_QUALIFIE");
  for (const source of open.filter((o) => o.kind === "BESOIN")) {
    for (const target of open.filter((o) => o.kind === "OFFRE")) {
      const result = scoreBusinessMatch(source, target);
      if (result.eligible) pairs.push({ source, target, score: result.score, reasons: result.reasons, gaps: result.gaps });
    }
  }
  return pairs.sort((x, y) => y.score - x.score).slice(0, 50);
}

// --- Indicateurs : prévisionnel / contractuel / facturé / encaissé --------
export type FinanceSnapshot = {
  opportunities: { potentialAmount?: number | null; potentialCurrency?: string; outcome?: string; qualification?: string; status?: string; domain?: string; country?: string | null; ownerKind?: string }[];
  commissions: { type: string; amount?: number | null; ratePercent?: number | null; baseAmount?: number | null; currency?: string; status: string }[];
  contracts: { amount?: number | null; currency?: string; status: string }[];
  invoices: { amountHt: number; currency?: string; status: string }[];
  payments: { amount: number; currency?: string; status: string; direction: string }[];
};
export type CurrencyTotals = Record<string, number>;
function add(totals: CurrencyTotals, currency: string | undefined, amount: number | null | undefined) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return;
  const key = (currency || "EUR").toUpperCase();
  totals[key] = Math.round(((totals[key] || 0) + amount) * 100) / 100;
}
export function computeBusinessIndicators(data: FinanceSnapshot) {
  const pipelinePotential: CurrencyTotals = {};
  const forecastCommissions: CurrencyTotals = {};
  const contractual: CurrencyTotals = {};
  const invoiced: CurrencyTotals = {};
  const collected: CurrencyTotals = {};
  const paidOut: CurrencyTotals = {};
  const commissionsToValidate: CurrencyTotals = {};
  const commissionsToCollect: CurrencyTotals = {};
  for (const o of data.opportunities) {
    if (o.outcome === "EN_COURS" || o.outcome === "EN_ATTENTE" || !o.outcome) add(pipelinePotential, o.potentialCurrency, o.potentialAmount);
  }
  for (const c of data.commissions) {
    const amount = commissionAmount(c);
    if (c.status === "PREVUE" || c.status === "A_VALIDER") add(forecastCommissions, c.currency, amount);
    if (c.status === "A_VALIDER") add(commissionsToValidate, c.currency, amount);
    if (c.status === "VALIDEE" || c.status === "FACTUREE") { add(contractual, c.currency, amount); add(commissionsToCollect, c.currency, amount); }
  }
  for (const contract of data.contracts) {
    if (contract.status === "SIGNE" || contract.status === "EN_COURS") add(contractual, contract.currency, contract.amount);
  }
  for (const invoice of data.invoices) {
    if (["EMISE", "EN_ATTENTE_PAIEMENT", "PAYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD"].includes(invoice.status)) add(invoiced, invoice.currency, invoice.amountHt);
  }
  for (const payment of data.payments) {
    if (payment.direction === "ENCAISSEMENT" && payment.status === "ENCAISSE") add(collected, payment.currency, payment.amount);
    if (payment.direction === "REVERSEMENT" && payment.status === "REVERSE") add(paidOut, payment.currency, payment.amount);
  }
  const netCollected: CurrencyTotals = {};
  for (const currency of new Set([...Object.keys(collected), ...Object.keys(paidOut)])) {
    netCollected[currency] = Math.round(((collected[currency] || 0) - (paidOut[currency] || 0)) * 100) / 100;
  }
  const qualified = data.opportunities.filter((o) => o.qualification === "QUALIFIE").length;
  const concluded = data.opportunities.filter((o) => o.outcome === "CONCLUE").length;
  const inNegotiation = data.opportunities.filter((o) => o.status === "NEGOCIATION" && o.outcome === "EN_COURS").length;
  return {
    pipelinePotential, forecastCommissions, contractual, invoiced, collected, paidOut, netCollected,
    commissionsToValidate, commissionsToCollect,
    counts: {
      opportunities: data.opportunities.length, qualified, concluded, inNegotiation,
      personal: data.opportunities.filter((o) => o.ownerKind === "OWNER").length,
      external: data.opportunities.filter((o) => o.ownerKind === "EXTERNE").length,
      conversionRate: qualified > 0 ? Math.round((concluded / qualified) * 1000) / 10 : null,
    },
  };
}

// --- Parsers bornés, fail-closed -------------------------------------------
function text(value: unknown, max: number, required = false): string | null | undefined {
  if (value === undefined || value === null || value === "") return required ? undefined : null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (required && !trimmed) return undefined;
  return trimmed.length <= max ? trimmed : undefined;
}
function oneOf<T extends readonly string[]>(value: unknown, list: T, fallback?: T[number]): T[number] | null | undefined {
  if (value === undefined || value === null || value === "") return fallback ?? null;
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T[number]) : undefined;
}
function amount(value: unknown, max = 1_000_000_000): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : undefined;
}
function dateValue(value: unknown): Date | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
function currency(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return "EUR";
  return typeof value === "string" && /^[A-Z]{3}$/.test(value.trim().toUpperCase()) ? value.trim().toUpperCase() : undefined;
}
const DOMAIN_CODES = BUSINESS_DOMAINS.map((d) => d.code) as unknown as readonly BusinessDomain[];

export function parseOpportunityInput(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const title = text(b.title, 180, true);
  const kind = oneOf(b.kind, OPPORTUNITY_KINDS);
  const domain = oneOf(b.domain, DOMAIN_CODES);
  const description = text(b.description, 5000, true);
  const sourceType = oneOf(b.sourceType, SOURCE_TYPES, "DECLARATION");
  if (!title || !kind || !domain || !description || !sourceType) return null;
  const sector = text(b.sector, 120); const country = text(b.country, 80);
  const partnershipType = oneOf(b.partnershipType, PARTNERSHIP_TYPES);
  const needOrOffer = text(b.needOrOffer, 3000);
  const companyNameSnapshot = text(b.companyNameSnapshot, 180);
  const potentialAmount = amount(b.potentialAmount);
  const potentialCurrency = currency(b.potentialCurrency);
  const potentialBasis = oneOf(b.potentialBasis, POTENTIAL_BASES, "DECLARE");
  const nextAction = text(b.nextAction, 300); const nextActionAt = dateValue(b.nextActionAt);
  const sourceRef = text(b.sourceRef, 500);
  const keywords = normalizeKeywords(b.keywords);
  if ([sector, country, partnershipType, needOrOffer, companyNameSnapshot, potentialAmount,
    potentialCurrency, potentialBasis, nextAction, nextActionAt, sourceRef].some((v) => v === undefined)) return null;
  return {
    title, kind, domain, description, sourceType, sector, country, partnershipType,
    needOrOffer, companyNameSnapshot, potentialAmount, potentialCurrency: potentialCurrency!,
    potentialBasis: potentialBasis!, nextAction, nextActionAt, sourceRef, keywords,
  };
}

export function parseNetworkCompanyInput(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const name = text(b.name, 180, true);
  const sourceType = oneOf(b.sourceType, SOURCE_TYPES, "RESEAU_OWNER");
  if (!name || !sourceType) return null;
  const sirenRaw = text(b.siren, 20);
  const siren = sirenRaw ? normalizeSiren(sirenRaw) : null;
  if (sirenRaw && !siren) return null;
  const kind = oneOf(b.kind, NETWORK_KINDS, "CLIENT");
  const verificationStatus = oneOf(b.verificationStatus, VERIFICATION_STATUSES, "NON_VERIFIE");
  const sector = text(b.sector, 120); const country = text(b.country, 80);
  const city = text(b.city, 120); const website = text(b.website, 300);
  const sizeBand = text(b.sizeBand, 60); const sourceRef = text(b.sourceRef, 500);
  const notes = text(b.notes, 3000); const legalName = text(b.legalName, 180);
  const siret = text(b.siret, 20);
  if ([kind, verificationStatus, sector, country, city, website, sizeBand, sourceRef, notes, legalName, siret]
    .some((v) => v === undefined)) return null;
  return {
    name, normalizedName: normalizeCompanyName(name), legalName, siren, siret,
    kind: kind!, sector, country, city, website, sizeBand, sourceType,
    sourceRef, verificationStatus: verificationStatus!, notes,
    confirmDuplicate: b.confirmDuplicate === true || b.confirmDuplicate === "true",
  };
}

export function parseContactInput(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const fullName = text(b.fullName, 180, true);
  const sourceType = oneOf(b.sourceType, SOURCE_TYPES, "RESEAU_OWNER");
  if (!fullName || !sourceType) return null;
  const email = text(b.email, 254); const phone = text(b.phone, 40);
  const sourceRef = text(b.sourceRef, 500);
  // Aucune coordonnée sans provenance déclarée : jamais d'e-mail/téléphone inventé.
  if ((email || phone) && !sourceRef) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const roleTitle = text(b.roleTitle, 160);
  const consentStatus = oneOf(b.consentStatus, ["INCONNU", "AUTORISE", "REFUSE"] as const, "INCONNU");
  const verificationStatus = oneOf(b.verificationStatus, VERIFICATION_STATUSES, "NON_VERIFIE");
  const notes = text(b.notes, 3000);
  if ([email, phone, sourceRef, roleTitle, consentStatus, verificationStatus, notes].some((v) => v === undefined)) return null;
  return { fullName, roleTitle, email, phone, consentStatus: consentStatus!, sourceType, sourceRef, verificationStatus: verificationStatus!, notes };
}

export function parseCommissionInput(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const type = oneOf(b.type, COMMISSION_TYPES);
  const trigger = text(b.trigger, 500, true);
  const beneficiaryKind = oneOf(b.beneficiaryKind, ["OWNER", "APPORTEUR", "PARTENAIRE", "CONSEIL"] as const, "OWNER");
  if (!type || !trigger || !beneficiaryKind) return null;
  const amountValue = amount(b.amount);
  const ratePercent = amount(b.ratePercent, 100);
  const baseAmount = amount(b.baseAmount);
  const baseDescription = text(b.baseDescription, 500);
  const contractRef = text(b.contractRef, 200);
  const cur = currency(b.currency);
  const dueAt = dateValue(b.dueAt);
  if ([amountValue, ratePercent, baseAmount, baseDescription, contractRef, cur, dueAt].some((v) => v === undefined)) return null;
  // Contractualisé avant opération : forfait avec montant, ou proportionnelle
  // avec taux ET assiette décrits. Aucun taux par défaut n'est appliqué.
  if (type === "FORFAITAIRE" && amountValue === null) return null;
  if (type === "PROPORTIONNELLE" && (ratePercent === null || !baseDescription)) return null;
  return {
    type, trigger, beneficiaryKind, amount: amountValue, ratePercent, baseAmount,
    baseDescription, contractRef, currency: cur!, dueAt,
  };
}

export function parseReferrerProfileInput(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const activity = text(b.activity, 300, true);
  if (!activity) return null;
  const presentation = text(b.presentation, 3000);
  const zones = text(b.zones, 300);
  const sectors = normalizeKeywords(b.sectors);
  if (presentation === undefined || zones === undefined) return null;
  return { activity, presentation, zones, sectors };
}

export const POLE4_UNAVAILABLE = {
  available: false,
  code: "POLE4_UNAVAILABLE",
  error: "Le Pôle 4 n'est pas encore activé : la migration des fondations apport d'affaires doit être appliquée par l'OWNER avant l'ouverture de cet espace.",
} as const;

export function isPole4TableMissing(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  if (e.code === "P2021" || e.code === "P2022") return true;
  const message = typeof e.message === "string" ? e.message : "";
  return /relation .* does not exist|table .* does not exist|column .* does not exist/i.test(message)
    && /Business|Referrer/i.test(message);
}

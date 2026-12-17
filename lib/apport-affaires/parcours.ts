// Pôle 4 — parcours acteurs (entreprise, fournisseur, investisseur) des
// sept domaines A-G, propositions validées OWNER, négociations/contrats,
// finance complète et rentabilité. Logique pure, réutilise business.ts.
// Aucun taux par défaut, aucune coordonnée exposée, aucune mise en relation
// sans validation OWNER.
import { BUSINESS_DOMAINS, commissionAmount, parseOpportunityInput } from "./business";

export const ACTOR_KINDS = ["ENTREPRISE", "FOURNISSEUR", "INVESTISSEUR", "PARTENAIRE"] as const;
export type ActorKind = (typeof ACTOR_KINDS)[number];
export const ACTOR_LABELS: Record<ActorKind, string> = {
  ENTREPRISE: "Entreprise cliente", FOURNISSEUR: "Fournisseur / prestataire",
  INVESTISSEUR: "Investisseur / acheteur / repreneur", PARTENAIRE: "Partenaire",
};
// Nature attendue par acteur (modifiable : un investisseur peut aussi offrir).
export const ACTOR_DEFAULT_KIND: Record<ActorKind, "BESOIN" | "OFFRE"> = {
  ENTREPRISE: "BESOIN", FOURNISSEUR: "OFFRE", INVESTISSEUR: "BESOIN", PARTENAIRE: "OFFRE",
};

// Qualification guidée par domaine : questions fermées à renseigner, stockées
// dans la description structurée (aucune migration). Domaine D = réglementé.
export const DOMAIN_QUALIFICATION: Record<string, { prompts: string[]; regulated?: string }> = {
  A: { prompts: ["Marchés et zones visés", "Profil d'entreprise cible", "Objectif de prospection"] },
  B: { prompts: ["Produit ou service", "Capacité / volumes", "Zones de distribution visées"] },
  C: { prompts: ["Partenaire recherché", "Apport de chaque partie", "Cadre de collaboration envisagé"] },
  D: { prompts: ["Type d'opération", "Ticket ou périmètre envisagé", "Horizon"], regulated: "Opérations réglementées : traitement avec les professionnels habilités requis, sans promesse de rendement." },
  E: { prompts: ["Difficultés constatées", "Coûts et marges connus", "Stocks / invendus concernés"] },
  F: { prompts: ["Postes de coûts visés", "Stocks à optimiser ou déstocker", "Économies attendues (base déclarée)"] },
  G: { prompts: ["Besoin numérique", "Outils actuels", "Budget et échéance déclarés"] },
};

export function parseQualifiedRequest(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const actorKind = typeof b.actorKind === "string" && (ACTOR_KINDS as readonly string[]).includes(b.actorKind)
    ? (b.actorKind as ActorKind) : null;
  if (!actorKind) return null;
  const base = parseOpportunityInput({ ...b, kind: b.kind || ACTOR_DEFAULT_KIND[actorKind], sourceType: "DECLARATION" });
  if (!base) return null;
  const qualification = DOMAIN_QUALIFICATION[base.domain];
  const answers: string[] = [];
  if (b.qualificationAnswers !== undefined) {
    if (!Array.isArray(b.qualificationAnswers) || b.qualificationAnswers.length > qualification.prompts.length) return null;
    for (let i = 0; i < b.qualificationAnswers.length; i++) {
      const value = b.qualificationAnswers[i];
      if (value === null || value === undefined || value === "") continue;
      if (typeof value !== "string" || value.trim().length > 1000) return null;
      answers.push(`${qualification.prompts[i]} : ${value.trim()}`);
    }
  }
  const urgency = ["BASSE", "NORMALE", "HAUTE"].includes(String(b.urgency)) ? String(b.urgency) : "NORMALE";
  const description = [
    base.description,
    answers.length ? `\nQualification ${base.domain} :\n- ${answers.join("\n- ")}` : "",
    `\nActeur : ${ACTOR_LABELS[actorKind]} · Urgence déclarée : ${urgency.toLowerCase()}.`,
    qualification.regulated ? `\n${qualification.regulated}` : "",
  ].join("");
  return { ...base, description, actorKind, urgency, qualificationAnswers: answers };
}

// Proposition visible par l'acteur : uniquement un match VALIDE_OWNER, résumé
// anonymisé de la contrepartie (domaine, secteur, pays, score, raisons),
// jamais titre, entreprise, contact ni coordonnée.
export type ProposalView = {
  matchId: string; myReference: string; score: number; reasons: string[]; gaps: string[];
  counterparty: { domain: string; sector: string | null; country: string | null; partnershipType: string | null };
  nextStep: string;
};
export function proposalView(match: any, myOpportunityId: string): ProposalView | null {
  if (!match || match.status !== "VALIDE_OWNER") return null;
  const mine = match.sourceOpportunityId === myOpportunityId ? match.sourceOpportunity
    : match.targetOpportunityId === myOpportunityId ? match.targetOpportunity : null;
  const other = mine === match.sourceOpportunity ? match.targetOpportunity : match.sourceOpportunity;
  if (!mine || !other) return null;
  return {
    matchId: match.id, myReference: mine.reference, score: match.score,
    reasons: Array.isArray(match.reasons) ? match.reasons : [],
    gaps: Array.isArray(match.gaps) ? match.gaps : [],
    counterparty: { domain: other.domain, sector: other.sector ?? null, country: other.country ?? null, partnershipType: other.partnershipType ?? null },
    nextStep: "Mise en relation pilotée par le cabinet : répondez ici, aucun contact direct sans accord des deux parties.",
  };
}

// Transitions fermées négociation/contrat/facture/paiement + litiges.
export const CONTRACT_TRANSITIONS: Record<string, string[]> = {
  BROUILLON: ["EN_NEGOCIATION", "LITIGIEUX"],
  EN_NEGOCIATION: ["SIGNE", "BROUILLON", "LITIGIEUX"],
  SIGNE: ["EN_COURS", "TERMINE", "RESILIE", "LITIGIEUX"],
  EN_COURS: ["TERMINE", "RESILIE", "LITIGIEUX"],
  TERMINE: ["LITIGIEUX"], RESILIE: ["LITIGIEUX"], LITIGIEUX: ["EN_COURS", "TERMINE", "RESILIE"],
};
export const INVOICE_TRANSITIONS: Record<string, string[]> = {
  BROUILLON: ["EMISE", "ANNULEE"],
  EMISE: ["EN_ATTENTE_PAIEMENT", "PARTIELLEMENT_PAYEE", "PAYEE", "EN_RETARD", "LITIGIEUSE", "ANNULEE"],
  EN_ATTENTE_PAIEMENT: ["PARTIELLEMENT_PAYEE", "PAYEE", "EN_RETARD", "LITIGIEUSE", "ANNULEE"],
  PARTIELLEMENT_PAYEE: ["PAYEE", "EN_RETARD", "LITIGIEUSE"],
  EN_RETARD: ["PARTIELLEMENT_PAYEE", "PAYEE", "LITIGIEUSE", "ANNULEE"],
  PAYEE: ["LITIGIEUSE"], LITIGIEUSE: ["EN_ATTENTE_PAIEMENT", "PARTIELLEMENT_PAYEE", "PAYEE", "ANNULEE"], ANNULEE: [],
};
export const PAYMENT_TRANSITIONS: Record<string, string[]> = {
  PREVU: ["ENCAISSE", "REVERSE", "ECHOUE", "ANNULE"],
  ECHOUE: ["PREVU", "ANNULE"], ENCAISSE: [], REVERSE: [], ANNULE: [],
};
export function canTransitionFinance(entity: string, from: string, to: string): boolean {
  const map = entity === "contract" ? CONTRACT_TRANSITIONS : entity === "invoice" ? INVOICE_TRANSITIONS
    : entity === "payment" ? PAYMENT_TRANSITIONS : null;
  return Boolean(map?.[from]?.includes(to));
}

// Rentabilité : par domaine et par pays, prévisionnel/contractuel/facturé/
// encaissé/reversé/net séparés, retards et litiges comptés. Aucun mélange.
export function computeProfitability(data: {
  opportunities: any[]; commissions: any[]; contracts: any[]; invoices: any[]; payments: any[];
}, now = new Date()) {
  const byKey = (keyOf: (o: any) => string) => {
    const groups = new Map<string, any>();
    const group = (key: string) => {
      if (!groups.has(key)) groups.set(key, {
        key, opportunities: 0, qualified: 0, concluded: 0, negotiations: 0,
        forecast: 0, contractual: 0, invoiced: 0, collected: 0, paidOut: 0, net: 0,
        overdueInvoices: 0, disputes: 0, conversionRate: null as number | null,
      });
      return groups.get(key);
    };
    const oppGroup = new Map<string, any>();
    for (const o of data.opportunities) {
      const g = group(keyOf(o)); oppGroup.set(o.id, g);
      g.opportunities++; if (o.qualification === "QUALIFIE") g.qualified++;
      if (o.outcome === "CONCLUE") g.concluded++;
      if (o.status === "NEGOCIATION" && o.outcome === "EN_COURS") g.negotiations++;
      if (o.outcome === "LITIGIEUSE") g.disputes++;
    }
    const add = (oppId: string, field: string, amount: number | null | undefined) => {
      const g = oppGroup.get(oppId);
      if (g && typeof amount === "number" && Number.isFinite(amount)) g[field] = Math.round((g[field] + amount) * 100) / 100;
    };
    for (const c of data.commissions) {
      const amount = commissionAmount(c);
      if (["PREVUE", "A_VALIDER"].includes(c.status)) add(c.opportunityId, "forecast", amount);
      if (["VALIDEE", "FACTUREE"].includes(c.status)) add(c.opportunityId, "contractual", amount);
      if (c.status === "LITIGIEUSE") { const g = oppGroup.get(c.opportunityId); if (g) g.disputes++; }
    }
    for (const c of data.contracts) if (["SIGNE", "EN_COURS"].includes(c.status)) add(c.opportunityId, "contractual", c.amount);
    for (const i of data.invoices) {
      if (["EMISE", "EN_ATTENTE_PAIEMENT", "PAYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD"].includes(i.status)) add(i.opportunityId, "invoiced", i.amountHt);
      const g = oppGroup.get(i.opportunityId);
      if (g && i.status !== "PAYEE" && i.status !== "ANNULEE" && i.dueAt && new Date(i.dueAt) < now) g.overdueInvoices++;
      if (g && i.status === "LITIGIEUSE") g.disputes++;
    }
    for (const p of data.payments) {
      if (p.direction === "ENCAISSEMENT" && p.status === "ENCAISSE") add(p.opportunityId, "collected", p.amount);
      if (p.direction === "REVERSEMENT" && p.status === "REVERSE") add(p.opportunityId, "paidOut", p.amount);
    }
    for (const g of groups.values()) {
      g.net = Math.round((g.collected - g.paidOut) * 100) / 100;
      g.conversionRate = g.qualified > 0 ? Math.round((g.concluded / g.qualified) * 1000) / 10 : null;
    }
    return [...groups.values()].sort((a, b) => b.net - a.net || b.opportunities - a.opportunities);
  };
  return {
    byDomain: byKey((o) => o.domain),
    byCountry: byKey((o) => o.country || "Non renseigné"),
    domains: BUSINESS_DOMAINS.map((d) => d.code),
  };
}

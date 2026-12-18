import { resolveCountryLocation } from "@/lib/geo/country-location";
import { getTaxonomyOptions } from "@/lib/taxonomy/rp-taxonomy";
import { commissionAmount } from "./business";

// Passerelles Pôle 4 sur les moteurs existants du Pôle 1, sans mélanger les
// données ni les permissions : géographie mondiale (resolveCountryLocation,
// même moteur que la carte CRM Pôle 1), taxonomie des secteurs (RP_TAXONOMY),
// notifications OWNER et audit du socle, matching expliqué déterministe.
// L'assistant commercial est local et déterministe : aucun fournisseur IA,
// aucune donnée personnelle, aucune action automatique.

export type CountryZone = {
  countryCode: string; countryName: string; continent: string;
  latitude: number; longitude: number;
  opportunities: number; needs: number; offers: number; companies: number;
  partners: number; potentialEur: number; domains: string[];
};

export function aggregateBusinessByCountry(
  opportunities: {
    country?: string | null; kind?: string; domain?: string;
    potentialAmount?: number | null; potentialCurrency?: string; outcome?: string;
  }[],
  companies: { country?: string | null; kind?: string }[],
): { zones: CountryZone[]; unlocatedOpportunities: number; unlocatedCompanies: number } {
  const zones = new Map<string, CountryZone>();
  let unlocatedOpportunities = 0;
  let unlocatedCompanies = 0;
  const zoneFor = (country: string | null | undefined): CountryZone | null => {
    const location = resolveCountryLocation(country);
    if (!location) return null;
    const existing = zones.get(location.countryCode);
    if (existing) return existing;
    const zone: CountryZone = {
      ...location, opportunities: 0, needs: 0, offers: 0, companies: 0,
      partners: 0, potentialEur: 0, domains: [],
    };
    zones.set(location.countryCode, zone);
    return zone;
  };
  for (const opportunity of opportunities) {
    const zone = zoneFor(opportunity.country);
    if (!zone) { unlocatedOpportunities += 1; continue; }
    zone.opportunities += 1;
    if (opportunity.kind === "BESOIN") zone.needs += 1;
    if (opportunity.kind === "OFFRE") zone.offers += 1;
    if (opportunity.domain && !zone.domains.includes(opportunity.domain)) zone.domains.push(opportunity.domain);
    if ((opportunity.potentialCurrency || "EUR") === "EUR"
      && opportunity.outcome !== "CONCLUE" && opportunity.outcome !== "PERDUE"
      && typeof opportunity.potentialAmount === "number") {
      zone.potentialEur += opportunity.potentialAmount;
    }
  }
  for (const company of companies) {
    const zone = zoneFor(company.country);
    if (!zone) { unlocatedCompanies += 1; continue; }
    zone.companies += 1;
    if (company.kind === "PARTENAIRE") zone.partners += 1;
  }
  return {
    zones: [...zones.values()].sort((a, b) =>
      (b.opportunities + b.companies) - (a.opportunities + a.companies)),
    unlocatedOpportunities, unlocatedCompanies,
  };
}

// Taxonomie Pôle 1 réutilisée comme référentiel de secteurs Pôle 4 : mêmes
// codes et libellés, aucune taxonomie parallèle.
export function businessSectorOptions(): { code: string; name: string }[] {
  return getTaxonomyOptions("fr").map((sector) => ({ code: sector.code, name: sector.name }));
}
function norm(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
export function matchSectorToTaxonomy(sector: string | null | undefined): { code: string; name: string } | null {
  if (!sector?.trim()) return null;
  const target = norm(sector);
  for (const option of getTaxonomyOptions("fr")) {
    if (norm(option.name) === target || norm(option.code) === target) {
      return { code: option.code, name: option.name };
    }
    for (const sub of option.subcategories) {
      if (norm(sub.name) === target || norm(sub.code) === target) {
        return { code: option.code, name: option.name };
      }
    }
  }
  return null;
}

export type AssistantPriority = { level: "HAUTE" | "MOYENNE" | "BASSE"; title: string; detail: string };

// Assistant commercial local à garde-fous : il classe les prochaines actions
// à partir des seuls compteurs du cockpit, n'envoie rien, ne contacte
// personne et rappelle que chaque mise en relation exige la validation OWNER.
export function commercialAssistantBrief(input: {
  overdueCount: number; toQualifyCount: number; negotiationsCount: number;
  commissionsToValidate: { type: string; amount?: number | null; ratePercent?: number | null; baseAmount?: number | null }[];
  referrersPendingCount: number; suggestedMatchesCount: number;
  opportunitiesCount: number; companiesCount: number; unlocatedCount: number;
}): AssistantPriority[] {
  const priorities: AssistantPriority[] = [];
  if (input.overdueCount > 0) priorities.push({
    level: "HAUTE", title: `${input.overdueCount} relance(s) en retard`,
    detail: "Traitez-les d'abord : un dossier qui dort perd sa valeur. Aucun envoi automatique, vous gardez la main.",
  });
  if (input.commissionsToValidate.length > 0) {
    const total = input.commissionsToValidate.reduce((sum, c) => sum + (commissionAmount(c) || 0), 0);
    priorities.push({
      level: "HAUTE", title: `${input.commissionsToValidate.length} commission(s) à arbitrer`,
      detail: `Environ ${Math.round(total)} € en attente de votre validation. Vérifiez déclencheur et contrat avant de valider.`,
    });
  }
  if (input.suggestedMatchesCount > 0) priorities.push({
    level: "MOYENNE", title: `${input.suggestedMatchesCount} rapprochement(s) proposé(s) par le matching`,
    detail: "Lisez raisons et écarts, validez ou refusez : la mise en relation reste votre geste tracé.",
  });
  if (input.toQualifyCount > 0) priorities.push({
    level: "MOYENNE", title: `${input.toQualifyCount} dossier(s) à qualifier`,
    detail: "Secteur (taxonomie commune), pays et mots-clés renseignés = matching plus pertinent.",
  });
  if (input.referrersPendingCount > 0) priorities.push({
    level: "MOYENNE", title: `${input.referrersPendingCount} apporteur(s) en attente de validation`,
    detail: "Validez pour ouvrir leur espace cloisonné et recevoir leurs déclarations.",
  });
  if (input.negotiationsCount > 0) priorities.push({
    level: "MOYENNE", title: `${input.negotiationsCount} négociation(s) en cours`,
    detail: "Préparez contrat et conditions financières avant la signature : aucun taux par défaut.",
  });
  if (input.unlocatedCount > 0) priorities.push({
    level: "BASSE", title: `${input.unlocatedCount} dossier(s) sans pays exploitable sur la carte`,
    detail: "Renseignez le pays pour alimenter la carte mondiale d'implantation.",
  });
  if (input.opportunitiesCount === 0) priorities.push({
    level: "HAUTE", title: "Amorcez le pipeline",
    detail: "Créez une première affaire personnelle (besoin ou offre) et une entreprise du réseau : le matching et la carte prendront le relais.",
  });
  if (input.companiesCount === 0 && input.opportunitiesCount > 0) priorities.push({
    level: "BASSE", title: "Constituez le réseau",
    detail: "Ajoutez entreprises et partenaires avec provenance : l'anti-doublons protège l'historique.",
  });
  return priorities.slice(0, 6);
}

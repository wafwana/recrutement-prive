import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  BUSINESS_DOMAINS, canChangeOutcome, canTransition, canTransitionCommission,
  commissionAmount, computeBusinessIndicators, findCompanyDuplicates,
  isPole4TableMissing, normalizeCompanyName, normalizeSiren,
  parseCommissionInput, parseContactInput, parseNetworkCompanyInput,
  parseOpportunityInput, rankBusinessMatches, scoreBusinessMatch,
} from "../lib/apport-affaires/business";
import {
  aggregateBusinessByCountry, businessSectorOptions, commercialAssistantBrief,
  matchSectorToTaxonomy,
} from "../lib/apport-affaires/ecosystem";

const read = (path: string) => fs.readFileSync(path, "utf8");

test("sept domaines A-G du cahier Pôle 4", () => {
  assert.deepEqual(BUSINESS_DOMAINS.map((d) => d.code), ["A", "B", "C", "D", "E", "F", "G"]);
});

test("cycle fermé : avance étape par étape, aucun saut, clôture terminale", () => {
  assert.equal(canTransition("DECLARATION", "QUALIFICATION"), true);
  assert.equal(canTransition("DECLARATION", "PAIEMENT"), false);
  assert.equal(canTransition("NEGOCIATION", "CONTRAT"), true);
  assert.equal(canTransition("CLOTURE", "RECHERCHE"), false);
  assert.equal(canTransition("MATCHING", "MISE_EN_RELATION"), false); // proposition d'abord
  assert.equal(canChangeOutcome("EN_COURS", "CONCLUE"), true);
  assert.equal(canChangeOutcome("CONCLUE", "EN_COURS"), false);
  assert.equal(canChangeOutcome("EN_COURS", "INVENTE"), false);
});

test("commissions : aucun taux par défaut, montant inconnu sans contractualisation", () => {
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", ratePercent: null, baseAmount: 10000 }), null);
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", ratePercent: 5, baseAmount: null }), null);
  assert.equal(commissionAmount({ type: "PROPORTIONNELLE", ratePercent: 5, baseAmount: 10000 }), 500);
  assert.equal(commissionAmount({ type: "FORFAITAIRE", amount: null }), null);
  assert.equal(commissionAmount({ type: "FORFAITAIRE", amount: 1200 }), 1200);
  assert.equal(parseCommissionInput({ type: "PROPORTIONNELLE", trigger: "Signature" }), null);
  assert.equal(parseCommissionInput({ type: "PROPORTIONNELLE", trigger: "Signature", ratePercent: 5 }), null);
  assert.ok(parseCommissionInput({
    type: "PROPORTIONNELLE", trigger: "Signature", ratePercent: 5, baseDescription: "HT du contrat",
  }));
  assert.equal(parseCommissionInput({ type: "FORFAITAIRE", trigger: "Signature" }), null);
  assert.equal(canTransitionCommission("PREVUE", "VALIDEE"), false); // arbitrage d'abord
  assert.equal(canTransitionCommission("A_VALIDER", "VALIDEE"), true);
  assert.equal(canTransitionCommission("ANNULEE", "VALIDEE"), false);
});

test("anti-doublons réseau : nom normalisé, formes juridiques, SIREN", () => {
  assert.equal(normalizeCompanyName("Société Générale SAS"), "generale");
  assert.equal(normalizeCompanyName("Agro-Nord SARL"), "agro nord");
  assert.equal(normalizeSiren("123 456 789"), "123456789");
  assert.equal(normalizeSiren("12345"), null);
  const existing = [
    { id: "1", name: "Agro Nord SAS", normalizedName: "agro nord", siren: "123456789" },
    { id: "2", name: "Logistique Sud", normalizedName: "logistique sud", siren: null },
  ];
  const byName = findCompanyDuplicates({ name: "AGRO-NORD" }, existing);
  assert.equal(byName.length, 1);
  assert.match(byName[0].reasons.join(" "), /Nom normalisé/);
  const bySiren = findCompanyDuplicates({ name: "Autre Nom", siren: "123456789" }, existing);
  assert.equal(bySiren.length, 1);
  assert.match(bySiren[0].reasons.join(" "), /SIREN/);
  assert.equal(findCompanyDuplicates({ name: "Nouvelle Entreprise" }, existing).length, 0);
});

test("matching commercial expliqué : besoin/offre, raisons, écarts, seuil", () => {
  const besoin = {
    id: "b1", kind: "BESOIN", domain: "B", sector: "Agroalimentaire", country: "France",
    partnershipType: "DISTRIBUTION", keywords: ["distribution", "export"],
  };
  const offre = {
    id: "o1", kind: "OFFRE", domain: "B", sector: "agroalimentaire", country: "France",
    partnershipType: "DISTRIBUTION", keywords: ["distribution"],
  };
  const scored = scoreBusinessMatch(besoin, offre);
  assert.equal(scored.eligible, true);
  assert.ok(scored.score >= 80);
  assert.match(scored.reasons.join(" "), /Même domaine/);
  assert.match(scored.reasons.join(" "), /distribution/);
  const sameKind = scoreBusinessMatch(besoin, { ...besoin, id: "b2" });
  assert.equal(sameKind.eligible, false);
  const far = scoreBusinessMatch(besoin, {
    id: "o2", kind: "OFFRE", domain: "G", sector: "Santé", country: "Canada",
    partnershipType: "PRESTATION", keywords: ["logiciel"],
  });
  assert.equal(far.eligible, false);
  assert.ok(far.gaps.length >= 3);
  const ranked = rankBusinessMatches([
    { ...besoin, outcome: "EN_COURS", qualification: "QUALIFIE" },
    { ...offre, outcome: "EN_COURS", qualification: "QUALIFIE" },
    { ...offre, id: "o3", outcome: "CONCLUE", qualification: "QUALIFIE" },
  ]);
  assert.equal(ranked.length, 1);
});

test("indicateurs : prévisionnel, contractuel, facturé, encaissé séparés", () => {
  const ind = computeBusinessIndicators({
    opportunities: [
      { potentialAmount: 50000, potentialCurrency: "EUR", outcome: "EN_COURS", qualification: "QUALIFIE", status: "NEGOCIATION", ownerKind: "OWNER" },
      { potentialAmount: 20000, potentialCurrency: "EUR", outcome: "CONCLUE", qualification: "QUALIFIE", status: "CLOTURE", ownerKind: "EXTERNE" },
    ],
    commissions: [
      { type: "FORFAITAIRE", amount: 1000, currency: "EUR", status: "PREVUE" },
      { type: "FORFAITAIRE", amount: 2000, currency: "EUR", status: "A_VALIDER" },
      { type: "PROPORTIONNELLE", ratePercent: 10, baseAmount: 30000, currency: "EUR", status: "VALIDEE" },
      { type: "PROPORTIONNELLE", ratePercent: null, baseAmount: 30000, currency: "EUR", status: "PREVUE" },
    ],
    contracts: [{ amount: 30000, currency: "EUR", status: "SIGNE" }, { amount: 9999, currency: "EUR", status: "BROUILLON" }],
    invoices: [
      { amountHt: 3000, currency: "EUR", status: "EMISE" },
      { amountHt: 7777, currency: "EUR", status: "BROUILLON" },
    ],
    payments: [
      { amount: 3000, currency: "EUR", status: "ENCAISSE", direction: "ENCAISSEMENT" },
      { amount: 500, currency: "EUR", status: "REVERSE", direction: "REVERSEMENT" },
      { amount: 8888, currency: "EUR", status: "PREVU", direction: "ENCAISSEMENT" },
    ],
  });
  assert.equal(ind.pipelinePotential.EUR, 50000);
  assert.equal(ind.forecastCommissions.EUR, 3000); // taux absent = jamais inventé
  assert.equal(ind.commissionsToValidate.EUR, 2000);
  assert.equal(ind.contractual.EUR, 33000);
  assert.equal(ind.invoiced.EUR, 3000);
  assert.equal(ind.collected.EUR, 3000);
  assert.equal(ind.netCollected.EUR, 2500);
  assert.equal(ind.counts.conversionRate, 50);
  assert.equal(ind.counts.personal, 1);
  assert.equal(ind.counts.external, 1);
});

test("parsers fail-closed : listes fermées, bornes, provenance des coordonnées", () => {
  assert.equal(parseOpportunityInput({ title: "X", kind: "BESOIN", domain: "Z", description: "d" }), null);
  assert.equal(parseOpportunityInput({ title: "X", kind: "BESOIN", domain: "A", description: "d".repeat(5001) }), null);
  assert.ok(parseOpportunityInput({ title: "X", kind: "OFFRE", domain: "C", description: "d", keywords: "a,b" }));
  assert.equal(parseContactInput({ fullName: "Nom", email: "a@b.fr" }), null); // sans provenance
  assert.ok(parseContactInput({ fullName: "Nom", email: "a@b.fr", sourceRef: "Carte de visite" }));
  assert.equal(parseNetworkCompanyInput({ name: "X", siren: "123" }), null);
  assert.ok(parseNetworkCompanyInput({ name: "X SAS", siren: "123456789" }));
});

test("modèle et migration additifs isolés, aucun nouveau rôle", () => {
  const schema = read("prisma/schema.prisma");
  for (const model of [
    "ReferrerProfile", "BusinessNetworkCompany", "BusinessContact", "BusinessOpportunity",
    "BusinessExchange", "BusinessCommission", "BusinessContract", "BusinessInvoice",
    "BusinessPayment", "BusinessMatch",
  ]) assert.match(schema, new RegExp(`model ${model} \\{`));
  const roleEnum = schema.match(/enum Role \{[^}]*\}/)?.[0] || "";
  assert.doesNotMatch(roleEnum, /APPORTEUR/); // pas de rôle apporteur dans l'enum Role
  const migration = read("prisma/migrations/20261217170000_pole_4_apport_affaires_foundations/migration.sql");
  assert.equal((migration.match(/CREATE TABLE/g) || []).length, 10);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN/);
  assert.match(migration, /NON appliquée/);
  assert.match(migration, /BusinessOpportunity_domain_check/);
  assert.match(migration, /ON DELETE RESTRICT/);
});

test("routes : OWNER strict, apporteur cloisonné, 503 fail-closed, audit", () => {
  const ownerOpportunities = read("app/api/owner/apport/opportunities/route.ts");
  assert.match(ownerOpportunities, /requireOwnerActor/);
  assert.match(ownerOpportunities, /canTransition/);
  assert.match(ownerOpportunities, /POLE4_COCKPIT_READ/);
  const server = read("lib/apport-affaires/server.ts");
  assert.match(server, /actor\.role !== "OWNER"/);
  assert.match(server, /status: 503/);
  assert.match(server, /revérifiées en base/);
  const apporteur = read("app/api/apport/opportunities/route.ts");
  assert.match(apporteur, /ownerUserId: actor\.userId, ownerKind: "EXTERNE"/);
  assert.match(apporteur, /status === "VALIDE"/);
  assert.match(apporteur, /notifyOwnerPole4/);
  assert.doesNotMatch(apporteur, /businessContact|networkCompany\.findMany/);
  const matches = read("app/api/owner/apport/matches/route.ts");
  assert.match(matches, /VALIDE_OWNER/);
  assert.match(matches, /Aucun outreach/);
  const network = read("app/api/owner/apport/network/route.ts");
  assert.match(network, /findCompanyDuplicates/);
  assert.match(network, /status: 409/);
  assert.equal(isPole4TableMissing({ code: "P2021" }), true);
  assert.equal(isPole4TableMissing(new Error('relation "BusinessOpportunity" does not exist')), true);
  assert.equal(isPole4TableMissing(new Error("autre erreur")), false);
});

test("présentation publique : niveau Pôle 1, ordre 1-2-3-4, HERO préservé, sans tarif ni promesse", () => {
  const home = read("app/page.tsx");
  assert.match(home, /Le talent n’a pas de frontières/); // HERO intact
  const pole1 = home.indexOf("Pôle 1 · Cœur de métier");
  const pole2 = home.indexOf("Pôle 2 · Expertise complémentaire");
  const pole3 = home.indexOf("Pôle 3 · Expertise complémentaire");
  const pole4 = home.indexOf("Pôle 4 · Apporteur d’affaires</span>");
  assert.ok(pole1 > -1 && pole1 < pole2 && pole2 < pole3 && pole3 < pole4);
  assert.match(home, /id="apport-affaires"/);
  assert.match(home, /href="\/apport-affaires"/);
  const page = read("app/apport-affaires/page.tsx");
  assert.match(page, /professionnels\s+habilités|professionnels habilités/);
  assert.match(page, /aucun tarif/);
  assert.match(page, /Exemple illustratif/);
  assert.doesNotMatch(page, /\d+\s*%|\d+\s*€|garantie de résultat|rendement garanti/);
  const cockpit = read("app/espace/owner/apport-affaires/OwnerApportCockpit.tsx");
  assert.match(cockpit, /Actions du jour/);
  assert.match(cockpit, /Prévisionnel commissions/);
  assert.match(cockpit, /Encaissé net/);
  const ownerHome = read("app/espace/owner/page.tsx");
  assert.match(ownerHome, /\/espace\/owner\/apport-affaires/);
});

test("passerelles écosystème : carte mondiale, taxonomie commune, assistant local", () => {
  const map = aggregateBusinessByCountry(
    [
      { country: "France", kind: "BESOIN", domain: "B", potentialAmount: 10000, potentialCurrency: "EUR", outcome: "EN_COURS" },
      { country: "FR", kind: "OFFRE", domain: "C", potentialAmount: 5000, potentialCurrency: "EUR", outcome: "EN_COURS" },
      { country: "Belgique", kind: "BESOIN", domain: "A", potentialAmount: null, outcome: "EN_COURS" },
      { country: "Pays imaginaire", kind: "BESOIN", domain: "A", outcome: "EN_COURS" },
    ],
    [
      { country: "France", kind: "PARTENAIRE" },
      { country: null, kind: "CLIENT" },
    ],
  );
  const france = map.zones.find((z) => z.countryCode === "FR");
  assert.ok(france);
  assert.equal(france.opportunities, 2);
  assert.equal(france.needs, 1);
  assert.equal(france.offers, 1);
  assert.equal(france.partners, 1);
  assert.equal(france.potentialEur, 15000);
  assert.equal(map.unlocatedOpportunities, 1);
  assert.equal(map.unlocatedCompanies, 1);
  assert.ok(businessSectorOptions().length >= 10);
  assert.equal(matchSectorToTaxonomy("Industrie")?.code, "INDUSTRIE");
  assert.equal(matchSectorToTaxonomy("secteur inventé xyz"), null);
  const brief = commercialAssistantBrief({
    overdueCount: 2, toQualifyCount: 1, negotiationsCount: 1,
    commissionsToValidate: [{ type: "FORFAITAIRE", amount: 1000 }],
    referrersPendingCount: 1, suggestedMatchesCount: 3,
    opportunitiesCount: 5, companiesCount: 2, unlocatedCount: 1,
  });
  assert.equal(brief[0].level, "HAUTE");
  assert.match(brief.map((b) => b.title).join(" "), /relance/);
  assert.match(brief.map((b) => b.detail).join(" "), /Aucun envoi automatique|votre geste/);
  const cockpit = read("app/espace/owner/apport-affaires/OwnerApportCockpit.tsx");
  assert.match(cockpit, /Carte mondiale d/);
  assert.match(cockpit, /Assistant commercial/);
  assert.match(cockpit, /Sourcing commercial/);
  assert.match(cockpit, /pole4-sectors/);
});

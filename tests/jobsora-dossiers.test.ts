import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { JOBSORA_OFFERS, JOBSORA_SOURCE, jobsoraOfferStillValid } from "../lib/owner/jobsora-dossiers";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("dossiers Jobsora : 20 offres triées, externalId uniques, provenance conservée", () => {
  assert.equal(JOBSORA_SOURCE, "JOBSORA");
  assert.equal(JOBSORA_OFFERS.length, 20);
  assert.equal(new Set(JOBSORA_OFFERS.map((o) => o.externalId)).size, 20);
  const companies = JOBSORA_OFFERS.map((o) => o.companyName);
  for (const name of ["HEINEKEN ENTREPRISE", "SNCF", "Rubix France", "APEI du Valenciennois", "Armée de l'Air et de l'Espace"]) {
    assert.ok(companies.includes(name), name);
  }
  for (const offer of JOBSORA_OFFERS) {
    assert.equal(offer.country, "France");
    assert.ok(offer.description.includes("Jobsora"), offer.externalId);
    assert.ok(!/@/.test(offer.description), `aucun e-mail exposé : ${offer.externalId}`);
  }
});

test("validité dates : récentes au 02/01/2027, écartées après 90 jours", () => {
  const now = new Date("2027-01-02T12:00:00.000Z");
  for (const offer of JOBSORA_OFFERS) assert.equal(jobsoraOfferStillValid(offer, now), true, offer.externalId);
  const later = new Date("2027-06-01T12:00:00.000Z");
  for (const offer of JOBSORA_OFFERS) assert.equal(jobsoraOfferStillValid(offer, later), false, offer.externalId);
});

test("import Jobsora : OWNER seul, dédupliqué, jamais rouvert, alerte banderole", () => {
  const route = read("app/api/owner/ines/jobsora-import/route.ts");
  assert.match(route, /isInesAvailableForRole/);
  assert.match(route, /source_externalId/);
  assert.match(route, /alreadyDecided/);
  assert.match(route, /status: "QUALIFIED"/);
  assert.match(route, /createOwnerAlert\(\s*"TROUVAILLE"/);
  assert.match(route, /automaticContact: false/);
  const page = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(page, /Dossiers Jobsora à traiter/);
  assert.match(page, /JobsoraImportButton/);
  const button = read("components/owner/JobsoraImportButton.tsx");
  assert.match(button, /Mettre les offres Jobsora à traiter/);
  assert.match(button, /router\.refresh\(\)/);
});

test("alertes Ines : boutons directs, étape et prochaine action, pas seulement marquer lu", () => {
  const page = read("app/espace/owner/alertes-ines/page.tsx");
  assert.match(page, /offerById/);
  assert.match(page, /ownerAlertStep/);
  assert.match(page, /ownerAlertActions/);
  const lib = read("lib/owner/alertes-ines.ts");
  assert.match(lib, /Voir les propositions/);
  assert.match(lib, /Suivre le dossier/);
  assert.match(lib, /Accepter \/ refuser cette offre/);
  assert.match(lib, /Accepter \/ refuser une proposition/);
  assert.match(lib, /Étape actuelle/);
  assert.match(lib, /Prochaine action/);
  const route = read("app/api/owner/ines/trouvailles/route.ts");
  assert.match(route, /Dossier créé : \$\{offerLabel/);
});

test("profils trouvés : boutons décider visibles, ancre directe depuis alertes", () => {
  const page = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(page, /id="profils-a-decider"/);
  assert.match(page, /Décider les profils/);
  assert.match(page, /TrouvailleDecisionButtons kind="PROFILE"/);
  const alertes = read("app/espace/owner/alertes-ines/page.tsx");
  assert.match(alertes, /trouvailles#profils-a-decider/);
  assert.match(alertes, /Décider les profils/);
});

// Relance CI 02/01/2027 : verify échoué en 37 s avant les tests (npm ci/audit), OWNER Gate et Vercel verts sur head précédent.

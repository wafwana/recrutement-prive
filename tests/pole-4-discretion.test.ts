import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  POLE4_CONFIDENTIALITY_NOTICE, getPole4CommercialEmail, pole4CommercialMailto,
} from "../lib/apport-affaires/contact";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("mail commercial Pôle 4 : configurable OWNER, aucune adresse inventée", () => {
  assert.equal(getPole4CommercialEmail({}), null);
  assert.equal(getPole4CommercialEmail({ POLE4_COMMERCIAL_EMAIL: "" }), null);
  assert.equal(getPole4CommercialEmail({ POLE4_COMMERCIAL_EMAIL: "pas-un-email" }), null);
  assert.equal(getPole4CommercialEmail({ POLE4_COMMERCIAL_EMAIL: "a@b" }), null);
  assert.equal(
    getPole4CommercialEmail({ POLE4_COMMERCIAL_EMAIL: " Commercial@Exemple.fr " }),
    "commercial@exemple.fr",
  );
  const mailto = pole4CommercialMailto("commercial@exemple.fr");
  assert.match(mailto, /^mailto:commercial@exemple\.fr\?subject=/);
  assert.match(decodeURIComponent(mailto), /confidentielle/);
});

test("discrétion : mention claire, demande cloisonnée, anonymisée avant validation OWNER", () => {
  assert.match(POLE4_CONFIDENTIALITY_NOTICE, /toute discrétion/);
  assert.match(POLE4_CONFIDENTIALITY_NOTICE, /aucune autre entreprise ni à aucun apporteur/);
  assert.match(POLE4_CONFIDENTIALITY_NOTICE, /anonymisée/);
  const route = read("app/api/apport/parcours/route.ts");
  assert.match(route, /ownerUserId: actor\.userId/);
  assert.match(route, /status: "VALIDE_OWNER"/);
  assert.match(route, /notifyCommercialPole4\(opportunity\.reference, opportunity\.domain\)/);
  const server = read("lib/apport-affaires/server.ts");
  assert.match(server, /getPole4CommercialEmail\(\)/);
  const notify = server.slice(server.indexOf("notifyCommercialPole4"), server.indexOf("newOpportunityReference"));
  assert.doesNotMatch(notify, /companyName|description|title/);
  for (const ui of ["app/apport-affaires/page.tsx", "app/espace/entreprise/apport-affaires/ParcoursActeur.tsx"]) {
    const source = read(ui);
    assert.match(source, /POLE4_CONFIDENTIALITY_NOTICE/, ui);
    assert.match(source, /commercialEmail/, ui);
    assert.doesNotMatch(source, /@recrutement-prive\.com/, ui);
  }
});

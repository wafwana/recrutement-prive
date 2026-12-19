import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const home = read("app/page.tsx");
const offres = read("app/offres/page.tsx");
const form = read("app/components/PublicLeadForm.tsx");

test("Pôle 4 : CTA direct /apport-affaires depuis la navigation des pôles", () => {
  assert.match(home, /href="\/apport-affaires"[^>]*>Pôle 4 · Apporteur d’affaires<\/a>/);
  assert.match(home, /href="\/apport-affaires"[^>]*>Présenter un besoin/);
});

test("matching et engagements : pages dédiées liées depuis l'accueil", () => {
  assert.match(home, /href="\/matching"/);
  assert.match(home, /href="\/engagements"/);
  assert.match(read("app/matching/page.tsx"), /validation humaine/i);
  assert.match(read("app/engagements/page.tsx"), /contractualisés avant chaque opération/);
});

test("contact : page dédiée, formulaire pré-rempli, option apport d'affaires", () => {
  assert.match(home, /\["nav_contact", "\/contact"\]/);
  assert.match(read("app/contact/page.tsx"), /PublicLeadForm defaultMessage/);
  assert.match(form, /Apport d’affaires \/ développement commercial/);
  assert.doesNotMatch(home, /href="#candidats"/);
});

test("offres : catégories et métiers cliquables vers un parcours revenu", () => {
  assert.match(offres, /id=\{sector\.code\}/);
  assert.match(offres, /\/contact\?demande=/);
  assert.match(offres, /CONFIER UN BESOIN/);
  assert.match(offres, /href="\/inscription"/);
  assert.match(home, /href=\{`\/offres#\$\{sector\.code\}`\}/);
});

test("Pôle 2 : page publique dédiée et CTA demande qualifiée", () => {
  assert.match(home, /href="\/solutions-technologiques"/);
  const page = read("app/solutions-technologiques/page.tsx");
  assert.match(page, /demande qualifiée/i);
  assert.match(page, /href="\/inscription\/entreprise"/);
  assert.match(page, /href="\/contact"/);
});

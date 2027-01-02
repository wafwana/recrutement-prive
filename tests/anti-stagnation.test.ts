import test from "node:test";
import assert from "node:assert/strict";
import { rebondsStagnation, stagnationDedupeTitle, stagnationMessage, stagnationTotal, type StagnationCounts } from "../lib/owner/anti-stagnation";
import { CIGOGNES, apercuProspectionCigognes } from "../lib/owner/domaine-des-cigognes";

const zero: StagnationCounts = { offresEnAttente: 0, dossiersSansProposition: 0, propositionsPretesNonEnvoyees: 0, propositionsSansReponse: 0, profilsEnAttente: 0, entreprisesSansProspection: 0 };

test("anti-stagnation : aucune attente = aucun rebond", () => {
  assert.equal(stagnationTotal(zero), 0);
  assert.deepEqual(rebondsStagnation(zero), []);
});

test("chaque attente a son rebond rentable avec geste exact", () => {
  const counts = { ...zero, offresEnAttente: 43, dossiersSansProposition: 5, propositionsPretesNonEnvoyees: 3, propositionsSansReponse: 2, profilsEnAttente: 92, entreprisesSansProspection: 7 };
  const rebonds = rebondsStagnation(counts);
  assert.equal(rebonds.length, 6);
  assert.match(rebonds.join(" "), /Accepter le lot prioritaire/);
  assert.match(rebonds.join(" "), /rematching \+ sourcing élargi/);
  assert.match(rebonds.join(" "), /aperçu exact et valider l'envoi/);
  assert.match(rebonds.join(" "), /candidat suivant/);
  assert.equal(stagnationTotal(counts), 152);
  assert.match(stagnationMessage(counts), /Rien ne stagne : 152 attente\(s\) relancée\(s\)\./);
  assert.equal(stagnationDedupeTitle("2027-01-02"), "Anti-stagnation Ines — 2027-01-02");
});

test("Domaine des Cigognes : dossier prospect, aperçu avant envoi, pause mail", () => {
  assert.equal(CIGOGNES.companyName, "Domaine des Cigognes");
  assert.equal(CIGOGNES.city, "Ennevelin");
  assert.match(CIGOGNES.skills.join(" "), /cuisine/);
  const ap = apercuProspectionCigognes();
  assert.equal(ap.destinataire, "contact@domainedescigognes.fr");
  assert.match(ap.corps, /aide chef|Chef de Partie/i);
  assert.match(ap.corps, /anonymisé/);
  assert.equal(ap.peutEnvoyer, false);
  assert.match(ap.raison, /pause mail|aperçu/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { correspondRecherche, dossiersEpingles, rechercherDossiers } from "../lib/owner/recherche-globale";

const vide = { jobs: [], companies: [], users: [], sourced: [] };

test("premier test OWNER : retrouver Cigognes aide chef dès l'entrée", () => {
  for (const q of ["Cigognes", "aide chef", "cuisine Ennevelin", "domaine des cigognes"]) {
    const r = rechercherDossiers(q, vide);
    assert.equal(r.length, 1, q);
    assert.match(r[0].titre, /Domaine des Cigognes/);
    assert.match(r[0].action, /lancer le processus/);
  }
  assert.match(dossiersEpingles()[0].titre, /Aide chef de cuisine/);
});

test("valable toute recherche : offre, entreprise, candidat, profil, accents", () => {
  const donnees = {
    jobs: [{ id: "1", title: "Responsable RH senior", companyName: "Action" }],
    companies: [{ id: "2", name: "Hôtel des Pins" }],
    users: [{ id: "3", name: "Victoria Lohay", email: "v@example.fr", role: "CANDIDAT" }],
    sourced: [{ id: "4", name: "Paul Sanders", source: "Jobsora" }],
  };
  assert.equal(rechercherDossiers("action rh", donnees)[0].type, "offre");
  assert.equal(rechercherDossiers("hotel pins", donnees)[0].type, "entreprise");
  assert.equal(rechercherDossiers("victoria", donnees)[0].type, "candidat");
  assert.equal(rechercherDossiers("paul sanders", donnees)[0].type, "profil");
  assert.equal(correspondRecherche("", "quoi que ce soit"), false);
  assert.equal(rechercherDossiers("introuvable xyz", donnees).length, 0);
});

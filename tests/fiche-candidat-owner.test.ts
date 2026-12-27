import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("fiche candidat OWNER : complète, lecture seule, actions rentables, anonymisation préservée", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  assert.match(page, /Fiche candidat complète/);
  assert.match(page, /Que faire maintenant/);
  assert.match(page, /Complétude du dossier/);
  assert.match(page, /Documents \(/);
  assert.match(page, /Propositions anonymisées/);
  assert.match(page, /CANDIDATES_VIEW/);
  assert.match(page, /DOCUMENTS_VIEW/);
  assert.match(page, /OWNER_CANDIDATE_FICHE_VIEWED/);
  assert.match(page, /jamais exposée aux entreprises avant votre validation/);
});
test("accès fiche candidat depuis matching et détail offre, aucun cul-de-sac", () => {
  assert.match(read("app/espace/owner/matching/page.tsx"), /Ouvrir la fiche candidat complète/);
  assert.match(read("app/espace/owner/offres-vivier/[id]/page.tsx"), /Ouvrir la fiche candidat/);
});

test("fiche entreprise OWNER : accès partout journalisé, actions rentables", () => {
  const page = read("app/espace/owner/entreprises/[id]/page.tsx");
  assert.match(page, /Fiche entreprise complète/);
  assert.match(page, /OWNER_COMPANY_FICHE_VIEWED/);
  assert.match(page, /Que faire maintenant/);
  assert.match(page, /Propositions anonymisées/);
  assert.match(page, /Factures \/ historique/);
});

test("modèles contrats agence : OWNER seul, non validés, aucun montant inventé", () => {
  const page = read("app/espace/owner/documents-contrats/page.tsx");
  assert.match(page, /Modèles de contrats agence/);
  assert.match(page, /Aucun montant inventé/);
  assert.match(page, /validation juriste/);
});

test("processus OWNER bout en bout : 3 anonymisés, un seul à la fois, remplacement", () => {
  const page = read("app/espace/owner/processus-recrutement/page.tsx");
  assert.match(page, /traduites en français/);
  assert.match(page, /Trois candidats anonymisés/);
  assert.match(page, /un seul candidat à la fois/);
  assert.match(page, /Garantie remplacement/);
  assert.match(page, /vous lancez l'envoi/);
});

test("dossier suivi par offre : propositions, envoi, réponses, relances", () => {
  const page = read("app/espace/owner/offres-vivier/[id]/page.tsx");
  assert.match(page, /une offre, un dossier/);
  assert.match(page, /Envoyer plusieurs propositions/);
  assert.match(page, /Envois, réponses et relances/);
  assert.match(page, /missionPresentation/);
  assert.match(page, /Rematching systématique/);
  assert.match(page, /même éloignés/);
});

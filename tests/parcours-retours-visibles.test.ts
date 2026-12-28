import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

test("rentrer une offre manuelle : retour visible succès et erreur française", () => {
  const page = read("app/espace/owner/offres/nouvelle/page.tsx");
  assert.match(page, /manuelle=1/);
  assert.match(page, /✅ Offre rentrée manuellement/);
  assert.match(page, /erreurManuelle/);
  assert.match(page, /Enregistrement en cours/);
  assert.match(page, /name="titleHint"/);
});
test("rentrer une offre : fichier prioritaire, URL seulement sans texte ni fichier", () => {
  const actions = read("app/espace/owner/offres/nouvelle/raw-actions.ts");
  assert.match(actions, /sourceUrl&&rawText\.length<80/);
  assert.match(actions, /titleHint/);
  assert.match(actions, /Offre trop courte ou vide/);
  assert.doesNotMatch(actions, /String must contain/);
});
test("inscription candidat : échec action visible, bouton expliqué, statut", () => {
  const page = read("app/inscription/page.tsx");
  assert.match(page, /catch \{[\s\S]*La création du compte a échoué/);
  assert.match(page, /Pour activer le bouton/);
  assert.match(page, /✅ Compte créé/);
  assert.match(page, /scrollIntoView/);
  const actions = read("app/inscription/actions.ts");
  assert.match(actions, /earlyParse/);
  assert.match(actions, /CV manquant/);
});
test("inscription entreprise : erreurs françaises, bouton expliqué, statut", () => {
  const page = read("app/inscription/entreprise/page.tsx");
  assert.match(page, /Pour activer le bouton/);
  assert.match(page, /✅ Compte entreprise créé/);
  assert.match(page, /scrollIntoView/);
  const actions = read("app/inscription/entreprise/actions.ts");
  assert.match(actions, /Le SIRET doit comporter 14 chiffres/);
  assert.doesNotMatch(actions, /\.url\(\)\.or/);
});
test("CV en attente : clic acceptation jamais sans effet visible, OWNER jamais bloqué par dossier incomplet", () => {
  const page = read("app/espace/owner/cv-en-attente/page.tsx");
  const actions = read("app/espace/owner/cv-en-attente/actions.ts");
  const button = read("app/espace/owner/cv-en-attente/SubmitButton.tsx");
  // État en cours visible pendant l'action
  assert.match(button, /useFormStatus/);
  assert.match(page, /Scan et validation en cours/);
  assert.match(page, /Tout valider/);
  assert.match(page, /Valider ce CV/);
  assert.doesNotMatch(actions, /erreur=scan-indisponible/);
  // Succès/erreur visibles, ancrés sur le message
  assert.match(page, /id="resultat"/);
  assert.match(page, /accepte-incomplet/);
  assert.match(actions, /resultat=accepte-incomplet/);
  assert.match(actions, /#resultat/);
  // Dossier incomplet ne bloque plus l'acceptation du document
  assert.doesNotMatch(actions, /erreur=dossier-incomplet/);
  assert.match(actions, /Document manquant/);
  assert.match(page, /Vous pouvez quand même accepter ce document maintenant/);
});

test("espace candidat : accès immédiat, liste à fournir et progression, aucun blocage", () => {
  const page = read("app/espace/candidat/page.tsx");
  assert.match(page, /espace est ouvert, accès immédiat/);
  assert.match(page, /Progression du dossier/);
  assert.match(page, /Attestation de formation \(à ajouter plus tard/);
  assert.match(page, /Rien ne bloque votre accès/);
});

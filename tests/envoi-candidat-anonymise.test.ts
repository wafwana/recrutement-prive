import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apercuEnvoiAnonymise, deciderStatutEnvoi, statutEnvoiFr } from "../lib/owner/envoi-anonymise";

const read = (p: string) => readFileSync(p, "utf8");

test("aperçu exact anonymisé : aucun nom, prix et garantie visibles", () => {
  const ap = apercuEnvoiAnonymise({ offerTitle: "Commercial Director", companyName: "Bookboost", alias: "Candidat anonymisé 1 — vente", score: 72, matchedSkills: ["vente"], missingSkills: ["anglais"], destinataire: "rh@example.com" });
  assert.match(ap.objet, /anonymisé/);
  assert.match(ap.corps, /identité du candidat reste protégée/);
  assert.match(ap.corps, /249 € TTC/);
  assert.match(ap.corps, /garantie remplacement/);
});

test("jamais de faux envoi : pause, sans contact, consentement", () => {
  assert.equal(deciderStatutEnvoi({ destinataire: "rh@example.com", candidateType: "PLATFORM_CANDIDATE", now: new Date("2027-01-02T20:00:00+01:00") }).statut, "PRET_PAUSE_MAIL");
  assert.equal(deciderStatutEnvoi({ destinataire: null, candidateType: "PLATFORM_CANDIDATE" }).statut, "PRET_SANS_CONTACT");
  assert.equal(deciderStatutEnvoi({ destinataire: "rh@example.com", candidateType: "SOURCED_CANDIDATE" }).peutEnvoyerMail, false);
  assert.equal(deciderStatutEnvoi({ destinataire: "rh@example.com", candidateType: "PLATFORM_CANDIDATE", now: new Date("2027-01-05T10:00:00+01:00") }).peutEnvoyerMail, true);
  assert.match(statutEnvoiFr("MAIL_ENVOYE_ATTENTE_REPONSE"), /ne pas renvoyer/);
});

test("parcours novice : bouton Envoyer partout, étapes numérotées, plus de boucle matching", () => {
  for (const page of ["app/espace/owner/offres-vivier/[id]/dossier/page.tsx", "app/espace/owner/offres-vivier/[id]/propositions/page.tsx", "app/espace/owner/offres-vivier/[id]/page.tsx"]) {
    const s = read(page);
    assert.match(s, /EnvoyerCandidatAnonymise/, page);
    assert.doesNotMatch(s, /Valider et proposer|Proposer ce candidat/, page);
  }
  assert.match(read("app/espace/owner/offres-vivier/[id]/dossier/page.tsx"), /5 étapes simples/);
  assert.match(read("app/espace/owner/offres-vivier/[id]/dossier/page.tsx"), /Suivi des réponses/);
  const btn = read("app/espace/owner/offres-vivier/[id]/components/EnvoyerCandidatAnonymise.tsx");
  assert.match(btn, /Envoyer ce candidat anonymisé/);
  assert.match(btn, /Valider et envoyer/);
  const route = read("app/api/owner/offres-vivier/[id]/propositions/envoyer/route.ts");
  assert.match(route, /role !== "OWNER"/);
  assert.match(route, /dejaEnvoye/);
  assert.match(route, /sendEmail/);
});

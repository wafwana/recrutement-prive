import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  anonymizedProfileLabel,
  buildTrouvailleJournal,
  dossierHrefFor,
  parseTrouvailleDecisionInput,
} from "../lib/owner/ines-trouvailles";
import { buildInesProposals, isInesAvailableForRole } from "../lib/ai/ines-owner";

const read = (path: string) => readFileSync(path, "utf8");

test("décision : refus toujours motivé, entrées bornées", () => {
  assert.deepEqual(
    parseTrouvailleDecisionInput({ kind: "OFFER", id: "abc", decision: "ACCEPT" }),
    { kind: "OFFER", id: "abc", decision: "ACCEPT", reason: null },
  );
  assert.equal(parseTrouvailleDecisionInput({ kind: "OFFER", id: "abc", decision: "REFUSE" }), null);
  assert.equal(parseTrouvailleDecisionInput({ kind: "PROFILE", id: "abc", decision: "REFUSE", reason: "x" }), null);
  assert.deepEqual(
    parseTrouvailleDecisionInput({ kind: "PROFILE", id: "abc", decision: "REFUSE", reason: "hors périmètre" }),
    { kind: "PROFILE", id: "abc", decision: "REFUSE", reason: "hors périmètre" },
  );
  assert.equal(parseTrouvailleDecisionInput({ kind: "OTHER", id: "abc", decision: "ACCEPT" }), null);
  assert.equal(parseTrouvailleDecisionInput({ kind: "OFFER", id: "", decision: "ACCEPT" }), null);
});

test("journal : refus motivé, aucun contact automatique, aucune identité exposée", () => {
  const journal = buildTrouvailleJournal({ kind: "PROFILE", id: "p1", decision: "REFUSE", reason: "doublon" });
  assert.equal(journal.action, "INES_TROUVAILLE_REFUSED");
  assert.equal(journal.details.reason, "doublon");
  assert.equal(journal.details.automaticContact, false);
  assert.equal(journal.details.identityDisclosed, false);
  assert.equal(anonymizedProfileLabel("abcdef123456"), "Profil #123456");
  assert.equal(dossierHrefFor({ kind: "OFFER", id: "o1", decision: "ACCEPT", reason: null }), "/espace/owner/offres-vivier/o1/dossier");
});

test("Ines propose la file de trouvailles à l'OWNER seul", () => {
  assert.equal(isInesAvailableForRole("OWNER"), true);
  for (const role of ["ADMIN", "CONSULTANT", "ENTREPRISE", "CANDIDAT", null]) {
    assert.equal(isInesAvailableForRole(role), false);
  }
  const proposals = buildInesProposals({
    pole1: { candidates: 0, companies: 0, openJobs: 0, applications: 0, cvIntakesPending: 0 },
    pole2: { prospects: 0, projects: 0, proposals: 0 },
    pole3: { requests: 0 },
    pole4: { opportunities: 0 },
    unreadNotifications: 0,
    trouvaillesPending: 3,
  });
  assert.equal(proposals[0].href, "/espace/owner/ines/trouvailles");
  assert.equal(proposals[0].requiresOwnerValidation, true);
});

test("API décision : OWNER revérifié en base, réutilise l'intégration existante, aucun contact", () => {
  const route = read("app/api/owner/ines/trouvailles/route.ts");
  assert.match(route, /isInesAvailableForRole\(user\.role\)/);
  assert.match(route, /status: 403/);
  // Acceptation offre = processus existant réutilisé, pas recréé.
  assert.match(route, /integrateExternalOffer/);
  assert.match(route, /offres-vivier\/\[id\]\/integrate\/route/);
  // Refus journalisé + statut existant, décision atomique anti-double-clic.
  assert.match(route, /INES_TROUVAILLE|buildTrouvailleJournal/);
  assert.match(route, /status: "REJECTED"/);
  assert.match(route, /updateMany/);
  assert.match(route, /updatedAt: offer\.updatedAt/);
  assert.match(route, /updatedAt: profile\.updatedAt/);
  // Profil accepté = validé dans le vivier, jamais contacté.
  assert.match(route, /status: "VALIDATED"/);
  assert.doesNotMatch(route, /CONTACTED|sendMail|sendEmail|outreachContacts\.create|fetch\(/);
  // Garde consentement CV déposé préservée.
  assert.match(route, /PLATFORM_CV_INTAKE/);
  assert.match(route, /AUTHORIZED/);
});

test("page OWNER visible : file Accepter/Refuser + dossiers en cours où ils sont", () => {
  const page = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(page, /role !== "OWNER"/);
  assert.match(page, /owner\?\.role !== "OWNER"/);
  assert.match(page, /Ines — trouvailles à valider/);
  assert.match(page, /Dossiers en cours — où ils sont/);
  assert.match(page, /TrouvailleDecisionButtons/);
  assert.match(page, /anonymizedProfileLabel/);
  assert.doesNotMatch(page, /profile\.name|candidateName|user\.email/);
  const buttons = read("components/owner/TrouvailleDecisionButtons.tsx");
  assert.match(buttons, /Accepter — créer le dossier/);
  assert.match(buttons, /Confirmer le refus motivé/);
  assert.match(buttons, /\/api\/owner\/ines\/trouvailles/);
  const nav = read("components/owner/OwnerWorkspaceNavigation.tsx");
  assert.match(nav, /\/espace\/owner\/ines\/trouvailles/);
  assert.match(nav, /Ines · Trouvailles à valider/);
});

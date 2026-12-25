import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { registrationAlertData, registrationHref, REGISTRATION_ALERT_PREFIX } from "../lib/owner/registration-alerts";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("alerte : préfixe, type, fiche, aucun contact", () => {
  const d = registrationAlertData("CANDIDAT", "  Marie   Dupont ", "user_1");
  assert.ok(d.title.startsWith(REGISTRATION_ALERT_PREFIX));
  assert.equal(d.senderRole, "CANDIDAT");
  assert.equal(d.documentId, "user_1");
  assert.equal(d.status, "UNREAD");
  assert.doesNotMatch(JSON.stringify(d), /@|\+33|CV/);
});

test("liens directs internes par type, id invalide neutralisé", () => {
  assert.equal(registrationHref("CANDIDAT", "abc"), "/espace/owner/candidats?fiche=abc");
  assert.equal(registrationHref("ENTREPRISE", "abc"), "/espace/owner?entreprise=abc#entreprises");
  assert.equal(registrationHref("PARTENAIRE", "abc"), "/espace/owner/partenaires?fiche=abc");
  assert.equal(registrationHref("FORMATEUR", "abc"), "/espace/owner/formation-ia");
  assert.equal(registrationHref("APPORTEUR", "abc"), "/espace/owner/apport-affaires");
  assert.equal(registrationHref("CANDIDAT", "https://evil.example"), "/espace/owner/candidats");
  assert.equal(registrationHref("INCONNU", "abc"), "/espace/owner/nouvelles-inscriptions");
});

test("branchements inscription candidat/entreprise/formateur/apporteur/partenaire", () => {
  assert.match(read("app/inscription/actions.ts"), /createRegistrationAlertTx\(tx, "CANDIDAT"/);
  assert.match(read("app/inscription/entreprise/actions.ts"), /createRegistrationAlertTx\(tx, "ENTREPRISE"/);
  assert.match(read("app/api/formation/requests/route.ts"), /createRegistrationAlert\(/);
  assert.match(read("app/api/apport/profile/route.ts"), /createRegistrationAlert\("APPORTEUR"/);
  assert.match(read("lib/partenaires/partner-service.ts"), /createRegistrationAlert\("PARTENAIRE"/);
});

test("visibilité OWNER : bannière, badge nav, page, marquage lu OWNER seul", () => {
  assert.match(read("app/espace/layout.tsx"), /role === "OWNER" \? <><NewRegistrationsAlert \/>/);
  assert.match(read("components/owner/OwnerWorkspaceNavigation.tsx"), /Nouvelles inscriptions/);
  assert.match(read("components/owner/NewRegistrationsAlert.tsx"), /Ouvrir la fiche/);
  assert.match(read("app/espace/owner/nouvelles-inscriptions/page.tsx"), /role !== "OWNER"/);
  const api = read("app/api/owner/nouvelles-inscriptions/route.ts");
  assert.match(api, /me\.role !== "OWNER"/);
  assert.match(api, /REGISTRATION_ALERT_PREFIX/);
});

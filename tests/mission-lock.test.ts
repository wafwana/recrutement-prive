import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { canDiscloseMissionIdentity, isIdentityUnlocked } from "@/lib/mission-lock";

test("identity remains locked for every pre-unlock mission state", () => {
  const states = [
    "MISSION_ACTIVE",
    "CANDIDAT_ANONYME",
    "CONDITION_FINANCIERE_EN_ATTENTE",
    "PAIEMENT_OU_CONDITION_CONFIRME",
    "MISSION_TERMINEE",
  ];

  for (const state of states) {
    assert.equal(isIdentityUnlocked(state, "PENDING"), false);
    assert.equal(isIdentityUnlocked(state, "CONFIRMED"), false);
  }
});

test("identity unlock requires the exact server-side confirmed state", () => {
  assert.equal(isIdentityUnlocked("IDENTITE_DEBLOQUEE", "CONFIRMED"), true);
  assert.equal(isIdentityUnlocked("IDENTITE_DEBLOQUEE", "PENDING"), false);
  assert.equal(isIdentityUnlocked("IDENTITE_DEBLOQUEE", "FAILED"), false);
  assert.equal(isIdentityUnlocked("IDENTITE_DEBLOQUEE", "EXPIRED"), false);
  assert.equal(isIdentityUnlocked("PAIEMENT_OU_CONDITION_CONFIRME", "CONFIRMED"), false);
});

test("identity disclosure requires candidate consent, active anonymous messaging, and confirmed financial condition", () => {
  const permitted = {
    state: "PAIEMENT_OU_CONDITION_CONFIRME",
    financialConditionStatus: "CONFIRMED",
    anonymousMessagingEnabled: true,
    candidateConsent: true,
  };
  assert.equal(canDiscloseMissionIdentity(permitted), true);
  assert.equal(canDiscloseMissionIdentity({ ...permitted, candidateConsent: false }), false);
  assert.equal(canDiscloseMissionIdentity({ ...permitted, financialConditionStatus: "PENDING" }), false);
  assert.equal(canDiscloseMissionIdentity({ ...permitted, state: "MISSION_ACTIVE" }), false);
  assert.equal(canDiscloseMissionIdentity({ ...permitted, anonymousMessagingEnabled: false }), false);
});

test("owner unlock endpoint delegates to the consent-enforcing mission lock helper", () => {
  const endpoint = fs.readFileSync(path.join(process.cwd(), "app/api/owner/presentations/confirm-condition/route.ts"), "utf8");
  const helper = fs.readFileSync(path.join(process.cwd(), "lib/mission-lock.ts"), "utf8");
  assert.match(endpoint, /unlockMissionPresentation\(parsed\.data\.presentationId, session\.user\.id\)/);
  const unlockFunction = helper.split("export async function unlockMissionPresentation")[1] || "";
  assert.match(unlockFunction, /requestedByUserId: presentation\.candidateUserId/);
  assert.match(unlockFunction, /financialConditionStatus !== "CONFIRMED"/);
  assert.match(unlockFunction, /state !== "PAIEMENT_OU_CONDITION_CONFIRME"/);
});

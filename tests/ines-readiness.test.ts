import assert from "node:assert/strict";
import test from "node:test";
import { buildInesReadiness, inesReadinessSummary } from "../lib/ai/ines-readiness";
import { buildInesAnswer, buildInesProposals } from "../lib/ai/ines-owner";

test("aucune configuration : tout est à finir, aucun secret inventé ni exposé", () => {
  const items = buildInesReadiness({});
  assert.equal(items.length, 8);
  assert.ok(items.every((i) => !i.ready));
  const summary = inesReadinessSummary(items);
  assert.match(summary, /0\/8/);
  assert.match(summary, /France Travail/);
  assert.match(summary, /#478/);
  assert.match(summary, /#476/);
  assert.doesNotMatch(summary, /sk_|secret=/i);
});

test("présence de configuration seulement, valeurs jamais renvoyées", () => {
  const items = buildInesReadiness({
    POLE_MAIL_2_ACTIVE: "true", POLE_MAIL_3_ACTIVE: "true", POLE_MAIL_4_ACTIVE: "true",
    FRANCE_TRAVAIL_CLIENT_ID: "x", FRANCE_TRAVAIL_CLIENT_SECRET: "valeur-a-ne-pas-exposer",
    STRIPE_SECRET_KEY: "x", STRIPE_WEBHOOK_SECRET: "x",
    RESEND_API_KEY: "x", RESEND_WEBHOOK_SECRET: "x", CLAMAV_HOST: "clamav",
  });
  assert.equal(items.filter((i) => i.ready).length, 5);
  assert.doesNotMatch(JSON.stringify(items), /valeur-a-ne-pas-exposer/);
  // #476, légal et parcours authentifiés exigent toujours l'OWNER.
  assert.deepEqual(items.filter((i) => !i.ready).map((i) => i.id),
    ["consentement-476", "legal", "parcours-authentifies"]);
});

test("Ines propose chaque branchement manquant, validation OWNER requise", () => {
  const snapshot = {
    pole1: { candidates: 0, companies: 0, openJobs: 0, applications: 0, cvIntakesPending: 0 },
    pole2: { prospects: 0, projects: 0, proposals: 0 },
    pole3: { requests: 0 }, pole4: { opportunities: 0 },
    unreadNotifications: 0, readiness: buildInesReadiness({}),
  };
  const proposals = buildInesProposals(snapshot);
  assert.equal(proposals.length, 8);
  assert.ok(proposals.every((p) => p.requiresOwnerValidation && p.href.startsWith("/espace/owner")));
  const { answer } = buildInesAnswer("rentabilité bout en bout, teste", snapshot);
  assert.match(answer, /Rentabilité bout en bout : 0\/8/);
  assert.match(answer, /session réelle OWNER\/Ines/);
});

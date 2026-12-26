import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("candidate document uploads quarantined, never shared, when antivirus unavailable (règle OWNER 26/12)", () => {
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  const upload = actions.slice(actions.indexOf("export async function uploadCandidateDocument"));
  assert.match(upload, /requireFileScanInProduction\(\)/);
  assert.match(upload, /scan\.status === "infected"/);
  assert.match(upload, /scan\.status === "unavailable"/);
  assert.match(upload, /quarantined = true/);
  assert.match(upload, /isCv && !quarantined/);
  assert.doesNotMatch(upload, /upload blocked/);
  const handler = readFileSync("app/api/candidats/documents/[documentId]/handler.ts", "utf8");
  assert.match(handler, /isDocumentQuarantined/);
});

test("candidate self-service remains scoped to the authenticated candidate profile", () => {
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  assert.match(actions, /session\.user\.role !== "CANDIDAT" && session\.user\.role !== "OWNER"/);
  assert.match(actions, /where: \{ userId: session\.user\.id \}/);
  assert.match(actions, /candidateId: profile\.id/);
});

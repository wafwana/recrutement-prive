import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("candidate document uploads fail closed when production antivirus is unavailable", () => {
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  const upload = actions.slice(actions.indexOf("export async function uploadCandidateDocument"));
  assert.match(upload, /requireFileScanInProduction\(\)/);
  assert.match(upload, /scan\.status === "infected"/);
  assert.match(upload, /scan\.status === "unavailable"/);
  assert.match(upload, /throw new Error\("Le contrôle antivirus est temporairement indisponible/);
  assert.doesNotMatch(upload, /upload continues after file validation/);
});

test("candidate self-service remains scoped to the authenticated candidate profile", () => {
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  assert.match(actions, /session\.user\.role !== "CANDIDAT" && session\.user\.role !== "OWNER"/);
  assert.match(actions, /where: \{ userId: session\.user\.id \}/);
  assert.match(actions, /candidateId: profile\.id/);
});

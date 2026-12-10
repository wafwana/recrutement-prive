import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("OWNER candidate register exposes reversible active/archive views", () => {
  const page = readFileSync("app/espace/owner/candidats/page.tsx", "utf8");
  const archiveRoute = readFileSync("app/api/owner/candidates/archive/route.ts", "utf8");

  assert.match(page, /status=ACTIVE/);
  assert.match(page, /status=ARCHIVED/);
  assert.match(page, /Archiver ce candidat/);
  assert.match(page, /Réactiver ce candidat/);
  assert.match(archiveRoute, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(archiveRoute, /"ARCHIVE", "RESTORE"/);
  assert.match(archiveRoute, /tx\.user\.update/);
  assert.match(archiveRoute, /tx\.candidateProfile\.update/);
  assert.match(archiveRoute, /reversible: true/);
  assert.match(archiveRoute, /recordsDeleted: false/);
});

test("candidate document deposit supports accounts without a profile and preserves prior CV documents", () => {
  const page = readFileSync("app/espace/owner/candidats/page.tsx", "utf8");
  const route = readFileSync("app/api/owner/candidates/documents/route.ts", "utf8");

  assert.match(page, /name="candidateUserId"/);
  assert.match(route, /candidateUserId/);
  assert.match(route, /tx\.candidateProfile\.upsert/);
  assert.match(route, /tx\.candidateDocument\.updateMany/);
  assert.match(route, /isPrimaryCv: false/);
  assert.match(route, /tx\.candidateDocument\.create/);
  assert.match(route, /scanBufferWithClamAV/);
  assert.match(route, /scan\.status === "unavailable"/);
  assert.match(route, /"CANDIDATES_MANAGE"/);
  assert.match(route, /"DOCUMENTS_DEPOSIT"/);
});

test("candidate administration never performs an automatic account merge", () => {
  const page = readFileSync("app/espace/owner/candidats/page.tsx", "utf8");
  const archiveRoute = readFileSync("app/api/owner/candidates/archive/route.ts", "utf8");
  assert.doesNotMatch(page, /merge.*account/i);
  assert.doesNotMatch(archiveRoute, /deleteMany|delete\(/);
});

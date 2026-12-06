import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("CV intake registry uses stable cursor pagination and returns every page", () => {
  const route = read("app/api/owner/cv-intake/route.ts");
  const page = read("app/espace/owner/cv-intake/page.tsx");
  assert.match(route, /orderBy: \[\{ createdAt: "desc" \}, \{ id: "desc" \}\]/);
  assert.match(route, /take: 101/);
  assert.match(route, /cursor: \{ id: cursor \}, skip: 1/);
  assert.match(route, /items\.slice\(0, 100\)/);
  assert.match(route, /nextCursor/);
  assert.match(page, /do \{/);
  assert.match(page, /cursor = typeof data\.nextCursor/);
  assert.match(page, /documents\.push/);
});

test("only OWNER can correct the identity details of an unlinked imported CV", () => {
  const route = read("app/api/owner/cv-intake/[id]/identity/route.ts");
  const page = read("app/espace/owner/cv-intake/page.tsx");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /hasPermission\(userId, role, "CV_INTAKE"\)/);
  assert.match(route, /if \(intake\.candidateId\)/);
  assert.match(route, /CV_INTAKE_IDENTITY_CORRECTED/);
  assert.doesNotMatch(route, /sendEmail\(/);
  assert.match(page, /saveCandidateIdentity/);
  assert.match(page, /identity\/route/);
});

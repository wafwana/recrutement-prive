import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("Owner candidate directory links active profiles to a dossier", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /href=\{`\/espace\/owner\/candidats\/\$\{profile\.id\}`\}/);
  assert.match(page, /Ouvrir le dossier intelligent/);
});

test("candidate dossier is owner-only and reads only active platform candidates", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  assert.match(page, /session\.user\.role !== "OWNER"/);
  assert.match(page, /where: \{ id: candidateId, status: "ACTIVE", user: \{ role: "CANDIDAT", status: "ACTIVE" \} \}/);
  assert.match(page, /prisma\.job\.findMany\(\{\s*where: \{ status: "OPEN", company: \{ status: "ACTIVE" \} \}/);
});

test("candidate dossier reuses explainable matching and requires provenance on external offers", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  assert.match(page, /import \{ matchCandidateToJob \} from "@\/lib\/matching\/candidate-job"/);
  assert.match(page, /status: \{ in: \["QUALIFIED", "MATCHING"\] \}/);
  assert.match(page, /sourceUrl: \{ not: null \}/);
  assert.match(page, /sourceCollectedAt: \{ not: null \}/);
  assert.match(page, /Signal sourcé/);
  assert.match(page, /à vérifier/);
  assert.match(page, /Aucun contact n’est déclenché/);
  assert.doesNotMatch(page, /prisma\.(?:company|candidateProfile|job)\.(?:create|upsert|update)\(/);
});

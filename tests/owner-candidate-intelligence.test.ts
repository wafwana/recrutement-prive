import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isCandidateIntelligenceEnabled } from "@/lib/intelligence/feature-flags";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("candidate intelligence stays disabled unless the exact feature flag is enabled", () => {
  const previous = process.env.CANDIDATE_INTELLIGENCE_ENABLED;
  try {
    delete process.env.CANDIDATE_INTELLIGENCE_ENABLED;
    assert.equal(isCandidateIntelligenceEnabled(), false);
    process.env.CANDIDATE_INTELLIGENCE_ENABLED = "1";
    assert.equal(isCandidateIntelligenceEnabled(), false);
    process.env.CANDIDATE_INTELLIGENCE_ENABLED = "true";
    assert.equal(isCandidateIntelligenceEnabled(), true);
  } finally {
    if (previous === undefined) delete process.env.CANDIDATE_INTELLIGENCE_ENABLED;
    else process.env.CANDIDATE_INTELLIGENCE_ENABLED = previous;
  }
});

test("Owner candidate directory links active profiles to a dossier", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /href=\{`\/espace\/owner\/candidats\/\$\{profile\.id\}`\}/);
  assert.match(page, /Ouvrir le dossier intelligent/);
});

test("candidate dossier is owner-only and reads only active platform candidates", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  const service = read("lib/intelligence/candidate-exploration.ts");
  assert.match(page, /session\.user\.role !== "OWNER"/);
  assert.match(page, /where: \{ id: candidateId, status: "ACTIVE", user: \{ role: "CANDIDAT", status: "ACTIVE" \} \}/);
  assert.match(service, /where: \{ status: "OPEN", company: \{ status: "ACTIVE" \} \}/);
});

test("OWNER personal dossier is visible only through the authenticated OWNER user id and never runs candidate matching", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  assert.match(page, /userId: session\\.user\\.id/);
  assert.match(page, /candidateIntelligenceEnabled && candidate\\.user\\.role === "CANDIDAT"/);
});

test("candidate dossier reuses explainable matching and requires provenance on external offers", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  const service = read("lib/intelligence/candidate-exploration.ts");
  assert.match(service, /import \{ matchCandidateToJob \} from "@\/lib\/matching\/candidate-job"/);
  assert.match(service, /status: \{ in: \["QUALIFIED", "MATCHING"\] \}/);
  assert.match(service, /sourceUrl: \{ not: null \}/);
  assert.match(service, /sourceCollectedAt: \{ not: null \}/);
  assert.match(page, /Signal sourcé/);
  assert.match(page, /à vérifier/);
  assert.match(page, /Aucun contact n’est déclenché/);
  assert.doesNotMatch(page, /prisma\.(?:company|candidateProfile|job)\.(?:create|upsert|update)\(/);
});

test("candidate exploration persists bounded positive and negative match history with OWNER review", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  const service = read("lib/intelligence/candidate-exploration.ts");
  const searchRoute = read("app/api/owner/candidates/[candidateId]/exploration/route.ts");
  const reviewRoute = read("app/api/owner/candidate-intelligence/relations/[relationId]/route.ts");
  const schema = read("prisma/schema.prisma");
  const flags = read("lib/intelligence/feature-flags.ts");
  assert.match(flags, /CANDIDATE_INTELLIGENCE_ENABLED === "true"/);
  assert.match(service, /take: 100/);
  assert.match(service, /"POTENTIAL_MATCH" : "NO_MATCH"/);
  assert.match(searchRoute, /session\.user\.role !== "OWNER"/);
  assert.match(searchRoute, /isCandidateIntelligenceEnabled\(\)/);
  assert.match(searchRoute, /candidateIntelligenceSearch\.create/);
  assert.match(searchRoute, /candidateIntelligenceRelation\.upsert/);
  assert.match(searchRoute, /candidateIntelligenceSearchResult\.createMany/);
  assert.match(searchRoute, /titleSnapshot: match\.title/);
  assert.match(searchRoute, /locationSnapshot: match\.location/);
  assert.match(searchRoute, /sourceCollectedAt: match\.sourceCollectedAt/);
  assert.match(searchRoute, /sourceVerifiedAt: match\.sourceVerifiedAt/);
  assert.match(searchRoute, /CANDIDATE_INTELLIGENCE_SEARCHED/);
  assert.match(reviewRoute, /session\.user\.role !== "OWNER"/);
  assert.match(reviewRoute, /isCandidateIntelligenceEnabled\(\)/);
  assert.match(reviewRoute, /CONFIRMED", "REJECTED/);
  assert.match(reviewRoute, /reviewNote\.trim\(\)\.length < 10/);
  assert.match(reviewRoute, /CANDIDATE_INTELLIGENCE_RELATION_CONFIRMED/);
  assert.match(reviewRoute, /CANDIDATE_INTELLIGENCE_RELATION_REJECTED/);
  assert.match(schema, /model CandidateIntelligenceSearchResult/);
  assert.match(schema, /@@unique\(\[searchId, relationId\]\)/);
  assert.match(page, /Voir les résultats historiques/);
  assert.match(schema, /sourceCollectedAt DateTime\?/);
  assert.match(schema, /companyNameSnapshot String\?/);
  assert.match(schema, /titleSnapshot String\?/);
  assert.match(schema, /locationSnapshot String\?/);
});

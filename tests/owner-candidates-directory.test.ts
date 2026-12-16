import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("Candidate directory is server-protected and exposes active and archived candidate accounts", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /const session = await auth\(\)/);
  assert.match(page, /const canViewCandidates = isOwner \|\| role === "ADMIN" && await hasPermission\(userId, role, "CANDIDATES_VIEW"\)/);
  assert.match(page, /const canManageCandidates = isOwner \|\| role === "ADMIN" && await hasPermission\(userId, role, "CANDIDATES_MANAGE"\)/);
  assert.match(page, /if \(!canViewCandidates && !canManageCandidates\)/);
  assert.match(page, /hasPermission\(userId, role, "DOCUMENTS_VIEW"\)/);
  assert.match(page, /documents: canViewDocuments/);
  assert.match(page, /canManageCandidates && canDepositDocuments/);
  assert.match(page, /role: "CANDIDAT", status: "ACTIVE"/);
  assert.match(page, /id: userId, role: "OWNER" as const, status: "ACTIVE" as const/);
  assert.match(page, /Dossier professionnel OWNER/);
  assert.match(page, /status: "ARCHIVED"/);
  assert.match(page, /primaryCategory: \{ select: \{ name: true \} \}/);
  assert.match(page, /docType: true/);
  assert.doesNotMatch(page, /cvUrl|storageUrl|documentUrl/);
  assert.match(page, /\/api\/candidats\/documents\/\$\{doc\.id\}/);
});

test("Only OWNER sees links to the intelligent candidate dossier", () => {
  const page = read("app/espace/owner/candidats/page.tsx");
  assert.match(page, /isOwner && profile\?\.id[\s\S]*?href=\{\`\/espace\/owner\/candidats\/\$\{profile\.id\}\`\}/);
  assert.match(page, /isOwner && profile\?\.id[\s\S]*?Ouvrir le dossier intelligent/);
});

test("ADMIN direct requests to the intelligent dossier and its APIs are rejected", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  const explorationRoute = read("app/api/owner/candidates/[candidateId]/exploration/route.ts");
  const reviewRoute = read("app/api/owner/candidate-intelligence/relations/[relationId]/route.ts");
  assert.match(page, /if \(!session\?\.user\?\.id \|\| session\.user\.role !== "OWNER"\) redirect\("\/connexion"\)/);
  assert.ok(page.indexOf('session.user.role !== "OWNER"') < page.indexOf("prisma.candidateProfile.findFirst"));
  assert.match(explorationRoute, /if \(!actorUserId \|\| session\.user\.role !== "OWNER"\)[\s\S]*?status: 403/);
  assert.match(reviewRoute, /if \(!actorUserId \|\| session\.user\.role !== "OWNER"\)[\s\S]*?status: 403/);
});

test("Candidate document uploads require view, manage and deposit permissions and audit the actor role", () => {
  const route = read("app/api/owner/candidates/documents/route.ts");
  for (const permission of ["CANDIDATES_VIEW", "CANDIDATES_MANAGE", "DOCUMENTS_DEPOSIT"]) {
    assert.ok(route.includes(`hasPermission(actorUserId, actorRole, "${permission}")`));
  }
  assert.match(route, /actorRole === "OWNER" \? "OWNER_CANDIDATE_DOCUMENT_UPLOAD" : "ADMIN_CANDIDATE_DOCUMENT_UPLOAD"/);
  assert.match(route, /provenance: actorRole === "OWNER" \? "OWNER_MANUAL_UPLOAD" : "ADMIN_MANUAL_UPLOAD"/);
  assert.match(route, /scan\.status === "infected"[\s\S]*?status: 422/);
  assert.match(route, /scan\.status === "unavailable"[\s\S]*?status: 503/);
  assert.match(route, /"Retry-After": "60"/);
  assert.doesNotMatch(route, /antivirus unavailable; upload continues/);
});

test("Owner cockpit count matches active CANDIDAT accounts and links the dedicated directory", () => {
  const page = read("app/espace/owner/page.tsx");
  assert.match(page, /prisma\.user\.count\(\{ where: \{ role: "CANDIDAT", status: "ACTIVE" \} \}\)/);
  assert.match(page, /\["Candidats", candidates, "\/espace\/owner\/candidats", "Voir les candidats"\]/);
});

test("ADMIN candidate permission scopes the dashboard query to candidate accounts without changing OWNER", () => {
  const page = read("app/espace/admin/page.tsx");
  assert.match(page, /canViewCandidates \|\| isOwner\s*\?\s*prisma\.user\.findMany\(\{\s*where: isOwner \? undefined : \{ role: "CANDIDAT" \}/);
  assert.match(page, /isOwner \? "Utilisateurs" : "Candidats"/);
});

test("ADMIN with candidate visibility has a direct link to the dedicated candidate directory", () => {
  const page = read("app/espace/admin/page.tsx");
  assert.match(page, /\{canViewCandidates && \([\s\S]*?href="\/espace\/owner\/candidats"/);
  assert.match(page, /Ouvrir le vivier candidats/);
});


test("OWNER can open only their own personal candidate workspace without changing their role", () => {
  const page = read("app/espace/candidat/page.tsx");
  const actions = read("app/espace/candidat/actions.ts");
  const entry = read("app/espace/page.tsx");
  assert.match(page, /session\.user\.role !== "CANDIDAT" && session\.user\.role !== "OWNER"/);
  assert.match(page, /where: \{ userId: session\.user\.id \}/);
  assert.match(entry, /session\.user\.role === "OWNER" && space\.role === "CANDIDAT"/);
  assert.match(actions, /session\.user\.role !== "CANDIDAT" && session\.user\.role !== "OWNER"/);
  assert.match(actions, /where: \{ userId: session\.user\.id \}/);
  assert.doesNotMatch(actions, /update\(\{[^}]*role:/);
});

test("candidate-side matching uses candidate taxonomy and all open offers", () => {
  const page = read("app/espace/candidat/page.tsx");
  assert.match(page, /primaryCategoryCode: profile\?\.primaryCategory\?\.code/);
  // Matching candidat : codes taxonomie résolus côté serveur (Lot 4 taxonomyCodesForIds
  // via profileForForm), jamais les identifiants de base bruts subCategoryIds.
  assert.match(page, /subCategoryCodes: profileForForm\?\.subCategoryCodes/);
  assert.match(page, /taxonomyCodesForIds\(/);
  assert.doesNotMatch(page, /subCategoryCodes: Array\.isArray\(profile\?\.subCategoryIds\)/);
  assert.doesNotMatch(page, /subCategoryCodes:[^\n]*subCategoryIds/);
  assert.match(page, /jobCategory: \{ select: \{ code: true \} \}/);
  assert.match(page, /subCategory: \{ select: \{ code: true \} \}/);
  assert.match(page, /categoryCode: job\.jobCategory\?\.code/);
  assert.match(page, /subCategoryCode: job\.subCategory\?\.code/);
  assert.doesNotMatch(page, /take: 100,/);
});

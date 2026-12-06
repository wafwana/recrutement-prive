import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("provisional CV matching requires OWNER, analysis, documented consent and verified source provenance", () => {
  const route = read("app/api/owner/cv-intake/[id]/matching/route.ts");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /hasPermission\(userId, role, "CV_INTAKE"\)/);
  assert.match(route, /intake\.candidateId/);
  assert.match(route, /intake\.status !== "ANALYSE_OK"/);
  assert.match(route, /consent\.status !== "AUTHORIZED"/);
  assert.match(route, /consent\.evidence/);
  assert.match(route, /provenance\.sourceType/);
  assert.match(route, /provenance\.sourceReference/);
  assert.match(route, /provenance\.sourceCollectedAt/);
  assert.match(route, /matchCandidateToJob\(/);
  assert.match(route, /take: 501/);
  assert.match(route, /slice\(0, 500\)/);
  assert.match(route, /CV_INTAKE_INTERNAL_MATCHED/);
  assert.match(route, /noCandidateAccountCreated: true/);
  assert.match(route, /noEmailSent: true/);
  assert.doesNotMatch(route, /sendEmail\(/);
  assert.doesNotMatch(route, /tx\.user\.create/);
  assert.doesNotMatch(route, /tx\.candidateProfile\.create/);
});

test("OWNER must document the true source and collection date before a legacy CV can be matched or contacted", () => {
  const route = read("app/api/owner/cv-intake/[id]/identity/route.ts");
  const page = read("app/espace/owner/cv-intake/page.tsx");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /sourceTypes/);
  assert.match(route, /sourceReference\.length < 10/);
  assert.match(route, /sourceDate/);
  assert.match(route, /CV_INTAKE_IDENTITY_CORRECTED/);
  assert.match(route, /noInvitationSent: true/);
  assert.match(page, /Origine réelle du CV/);
  assert.match(page, /Date de collecte du CV/);
  assert.match(page, /Référence précise \/ URL \/ preuve de provenance/);
});

test("job-specific candidate invitation rechecks matching, evidence, consent and provenance before creating a suspended account", () => {
  const route = read("app/api/owner/cv-intake/invite/route.ts");
  assert.match(route, /role !== "OWNER"/);
  assert.match(route, /jobId/);
  assert.match(route, /consent\.status !== "AUTHORIZED"/);
  assert.match(route, /consent\.evidence/);
  assert.match(route, /provenance\.sourceType/);
  assert.match(route, /provenance\.sourceReference/);
  assert.match(route, /provenance\.sourceCollectedAt/);
  assert.match(route, /internalJobMatches/);
  assert.match(route, /currentMatch\.score < 25/);
  assert.match(route, /currentMatching\.invitationStatus/);
  assert.match(route, /status: "SUSPENDED"/);
  assert.match(route, /invitationPending: true/);
  assert.match(route, /invitationJobId: jobId/);
  assert.match(route, /candidateName/);
  assert.match(route, /currentIntake\.candidateEmail/);
  assert.match(route, /sourceCollectedAt/);
  assert.match(route, /politique-confidentialite/);
  assert.match(route, /sendEmail\(/);
  assert.match(route, /CANDIDATE_INVITATION_SENT/);
});

test("candidate activation requires an unused, unexpired token still linked to an authorized intake", () => {
  const action = read("app/reinitialisation-mot-de-passe/actions.ts");
  assert.match(action, /passwordResetToken\.updateMany/);
  assert.match(action, /invitationPending === true/);
  assert.match(action, /cvIntake\.updateMany/);
  assert.match(action, /invitationTokenHash/);
  assert.match(action, /consent\.status !== "AUTHORIZED"/);
  assert.match(action, /invitationStatus !== "SENT"/);
  assert.match(action, /status: "ACTIVE"/);
  assert.match(action, /invitationStatus: "ACTIVATED"/);
  assert.match(action, /CANDIDATE_ACCOUNT_ACTIVATED/);
});

test("a revoked or replaced invitation cannot activate a suspended candidate account", () => {
  const activation = read("app/reinitialisation-mot-de-passe/actions.ts");
  const consent = read("app/api/owner/cv-intake/[id]/consent/route.ts");
  assert.match(activation, /matching: \{ path: \["invitationTokenHash"\], equals: tokenHash \}/);
  assert.match(activation, /consent\.status !== "AUTHORIZED"/);
  assert.match(consent, /passwordResetToken\.deleteMany/);
  assert.match(consent, /delete nextMatching\.invitationTokenHash/);
});

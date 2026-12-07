import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("matching outreach is available only after OWNER confirms a current internal job relation", () => {
  const route = read("app/api/owner/outreach/prepare/route.ts");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /relation\.reviewStatus !== "CONFIRMED"/);
  assert.match(route, /status: "OPEN"/);
  assert.match(route, /contactEmailSourceUrl/);
  assert.match(route, /optedOutAt: \{ not: null \}/);
  assert.match(route, /status: "QUEUED"/);
});

test("company matching message remains anonymized and candidate messages require an active platform account", () => {
  const route = read("app/api/owner/outreach/prepare/route.ts");
  assert.match(route, /Profil #/);
  assert.match(route, /Aucune présentation nominative à l’entreprise/);
  assert.match(route, /candidate\.user\.email/);
  const companyStart = route.indexOf("  } else {");
  const companyEnd = route.indexOf("  const record", companyStart);
  const companyTemplate = route.slice(companyStart, companyEnd);
  assert.doesNotMatch(companyTemplate, /candidate\.user\.name/);
});

test("outreach dispatch requires a queued draft, revalidates the match, honors opt-outs and audits the result", () => {
  const route = read("app/api/owner/outreach/[outreachId]/send/route.ts");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /contact\.status !== "QUEUED"/);
  assert.match(route, /optedOutAt: \{ not: null \}/);
  assert.match(route, /relation\.reviewStatus !== "CONFIRMED"/);
  assert.match(route, /status: "SENDING"/);
  assert.match(route, /sendEmail\(/);
  assert.match(route, /MATCH_OUTREACH_SENT/);
});

test("OWNER can edit a queued matching email while preserving required privacy notices", () => {
  const route = read("app/api/owner/outreach/[outreachId]/route.ts");
  const component = read("app/espace/owner/candidats/[candidateId]/CandidateMatchOutreach.tsx");
  assert.match(route, /session\?\.user\?\.role !== "OWNER"/);
  assert.match(route, /contact\.status !== "QUEUED"/);
  assert.match(route, /candidateName.*toLocaleLowerCase/);
  assert.match(route, /identityTokens\.some/);
  assert.match(route, /candidate\.user\.email/);
  assert.match(route, /Aucune présentation nominative/);
  assert.match(route, /L’identité et les coordonnées du candidat restent confidentielles/);
  assert.match(route, /MATCH_OUTREACH_UPDATED/);
  assert.match(component, /method: "PUT"/);
  assert.match(component, /Enregistrer le brouillon/);
  assert.match(component, /Valider et envoyer/);
});

test("candidate dossier exposes both matching-driven outreach actions", () => {
  const page = read("app/espace/owner/candidats/[candidateId]/page.tsx");
  const component = read("app/espace/owner/candidats/[candidateId]/CandidateMatchOutreach.tsx");
  assert.match(page, /CandidateMatchOutreach/);
  assert.match(page, /relation\.reviewStatus === "CONFIRMED"/);
  assert.match(component, /Préparer un e-mail au candidat/);
  assert.match(component, /Préparer une proposition à l’entreprise/);
  assert.match(component, /Valider et envoyer/);
});

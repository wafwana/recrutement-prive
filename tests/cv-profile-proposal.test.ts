import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCvTextLocally } from "../lib/cv/analyzer";
import { applyValidatedProposal, buildCvProfileProposal, parseCvProfileProposal } from "../lib/cv/profile-proposal";

const TAXONOMY = [
  { code: "INDUSTRIE", name: "Industrie" },
  { code: "LOGISTIQUE", name: "Logistique & Supply Chain" },
  { code: "COMMERCE", name: "Commerce & Business" },
];

test("extraction locale structurée : expériences, formation, langues avec niveau, contact", () => {
  const analysis = parseCvTextLocally(
    [
      "Responsable logistique et supply chain",
      "contact@exemple.fr — 06 12 34 56 78",
      "2018-2024 Responsable entrepôt chez LogiTrans",
      "2014-2018 Chef d'équipe préparation de commandes - DistriNord",
      "Master logistique et supply chain, Université de Lille",
      "Certification CACES R489, habilitation électrique",
      "Anglais courant, Espagnol B1",
      "Compétences : gestion de stock, WMS, planification, HACCP",
      "12 ans d'expérience en logistique",
    ].join("\n"),
    TAXONOMY,
  );
  assert.equal(analysis.email, "contact@exemple.fr");
  assert.ok(analysis.phone?.includes("06"));
  assert.equal(analysis.experiences.length, 2);
  assert.match(analysis.experiences[0].title, /Responsable entrepôt/);
  assert.equal(analysis.experiences[0].company, "LogiTrans");
  assert.equal(analysis.experiences[0].durationYears, 6);
  assert.ok(analysis.education.some((line) => line.includes("Master")));
  assert.ok(analysis.certifications.some((line) => line.includes("CACES")));
  assert.ok(analysis.languages.includes("Anglais courant"));
  assert.ok(analysis.languages.includes("Espagnol B1"));
  assert.ok(analysis.skills.some((skill) => skill.toLowerCase().includes("gestion de stock")));
  assert.ok(analysis.skills.some((skill) => skill.toLowerCase() === "wms"));
  assert.equal(analysis.experienceYears, 12);
});

test("lexique secteurs Pôle 1 au-delà de la tech et de la finance", () => {
  const casino = parseCvTextLocally("Directeur de casino\ngestion des jeux, machines à sous, sécurité casino, hôtellerie", TAXONOMY);
  assert.ok(casino.skills.length >= 3);
  const agro = parseCvTextLocally("Responsable agroalimentaire\nHACCP, sécurité alimentaire, traçabilité, conditionnement", TAXONOMY);
  assert.ok(agro.skills.length >= 3);
  const btp = parseCvTextLocally("Conducteur de travaux\nchantier, lecture de plans, métré, gros œuvre", TAXONOMY);
  assert.ok(btp.skills.length >= 3);
});

test("la proposition naît en attente de validation et se relit depuis l'analyse stockée", () => {
  const analysis = parseCvTextLocally("Analyste\nExcel, audit\n5 ans d'expérience", TAXONOMY);
  const proposal = buildCvProfileProposal(analysis);
  assert.equal(proposal.status, "PENDING_VALIDATION");
  assert.equal(proposal.decidedAt, null);
  const reread = parseCvProfileProposal({ profileProposal: proposal });
  assert.equal(reread?.status, "PENDING_VALIDATION");
  assert.deepEqual(reread?.skills, proposal.skills);
  assert.equal(parseCvProfileProposal({}), null);
  assert.equal(parseCvProfileProposal(null), null);
});

test("validation candidat : corrections prioritaires, champs remplis non écrasés, union des compétences", () => {
  const analysis = parseCvTextLocally("Analyste financier\nExcel, audit\n5 ans d'expérience", TAXONOMY);
  const proposal = buildCvProfileProposal(analysis);
  const merged = applyValidatedProposal(
    { headline: "Mon intitulé choisi", bio: null, location: "Lille", country: null, skills: ["Excel", "Budget"], experienceYears: null },
    proposal,
    { skills: ["Excel", "SAP"], experienceYears: 7 },
  );
  assert.equal(merged.headline, "Mon intitulé choisi");
  assert.equal(merged.location, "Lille");
  assert.deepEqual(merged.skills, ["Excel", "Budget", "SAP"]);
  assert.equal(merged.experienceYears, 7);
});

test("le dépôt candidat ne fusionne plus silencieusement dans le profil", () => {
  const actions = readFileSync("app/espace/candidat/actions.ts", "utf8");
  const uploadSection = actions.slice(actions.indexOf("export async function uploadCandidateDocument"), actions.indexOf("export async function applyToJob"));
  assert.ok(!uploadSection.includes("prisma.candidateProfile.update"), "aucune mise à jour de profil pendant le dépôt");
  assert.ok(uploadSection.includes("buildCvProfileProposal"));
  assert.ok(uploadSection.includes("DEFERRED_SCANNED"), "état différé explicite pour CV scanné");
  assert.ok(actions.includes("CANDIDATE_CV_PROPOSAL_VALIDATED"));
  assert.ok(actions.includes("CANDIDATE_CV_PROPOSAL_REJECTED"));
  assert.ok(actions.includes('session.user.role !== "CANDIDAT"'), "validation réservée au candidat propriétaire");
});

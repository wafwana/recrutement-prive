import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  APPLICATION_STATUS_LABELS_FR,
  CONSULTANT_SEARCH_MAX_LENGTH,
  consultantAllowedTransitions,
  filterConsultantPipeline,
  isConsultantTransitionAllowed,
  isSourcingTransitionAllowed,
  normalizeConsultantFilters,
  projectMatchingExplanation,
  sourcingStatusLabelFr,
  type ConsultantPipelineRow,
} from "../lib/consultant/pipeline";

const read = (file: string) =>
  fs.readFileSync(path.join(process.cwd(), file), "utf8");

function row(overrides: Partial<ConsultantPipelineRow>): ConsultantPipelineRow {
  return {
    id: "app-1",
    status: "SUBMITTED",
    createdAt: "2026-12-15T08:00:00.000Z",
    updatedAt: "2026-12-15T08:00:00.000Z",
    presented: false,
    candidate: {
      id: "cand-1",
      name: "Profil Exemple",
      headline: "Responsable production",
      location: "Lille",
      skills: ["Production", "Qualité"],
      experienceYears: 8,
    },
    job: {
      id: "job-1",
      title: "Directeur de production",
      companyName: "Exemple Industrie",
      categoryCode: "INDUSTRIE",
      categoryLabel: "Industrie",
      subCategoryCode: "PRODUCTION",
      subCategoryLabel: "Production",
    },
    matching: {
      score: 82,
      skillMatches: 2,
      requiredSkills: 3,
      matchedSkills: ["Production", "Qualité"],
      missingSkills: ["Lean"],
      experienceYears: 8,
      requiredExperienceYears: 5,
      criteriaCoverage: 70,
      absentCriteria: ["Langues"],
      partialCriteria: ["Expérience — proche du seuil"],
      reasons: ["2 compétence(s) requise(s) sur 3 correspondent au profil."],
    },
    ...overrides,
  };
}

const rows: ConsultantPipelineRow[] = [
  row({ id: "app-prod" }),
  row({
    id: "app-dev",
    status: "INTERVIEW",
    createdAt: "2026-11-01T08:00:00.000Z",
    candidate: {
      id: "cand-2",
      name: "Autre Profil",
      headline: "Développeuse TypeScript",
      location: "Lyon",
      skills: ["TypeScript"],
      experienceYears: 4,
    },
    job: {
      id: "job-2",
      title: "Développeur TypeScript",
      companyName: "Exemple Tech",
      categoryCode: "IT",
      categoryLabel: "Numérique",
      subCategoryCode: "DEV_LOGICIEL",
      subCategoryLabel: "Développement logiciel",
    },
    matching: {
      ...row({}).matching,
      score: 45,
      matchedSkills: ["TypeScript"],
      missingSkills: ["React"],
    },
  }),
];

test("filtres consultant : offre, secteur par code taxonomie, score, date, recherche bornée et insensible aux accents", () => {
  const now = new Date("2026-12-17T08:00:00.000Z");
  assert.deepEqual(
    filterConsultantPipeline(rows, { jobId: "job-2" }, now).map((r) => r.id),
    ["app-dev"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { sectorCode: "PRODUCTION" }, now).map((r) => r.id),
    ["app-prod"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { sectorCode: "INDUSTRIE" }, now).map((r) => r.id),
    ["app-prod"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { minScore: 70 }, now).map((r) => r.id),
    ["app-prod"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { periodDays: 7 }, now).map((r) => r.id),
    ["app-prod"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { search: "qualite" }, now).map((r) => r.id),
    ["app-prod"],
  );
  assert.deepEqual(
    filterConsultantPipeline(rows, { status: "INTERVIEW" }, now).map((r) => r.id),
    ["app-dev"],
  );
  assert.equal(
    normalizeConsultantFilters({ search: "x".repeat(500) }).search.length,
    CONSULTANT_SEARCH_MAX_LENGTH,
  );
  assert.equal(normalizeConsultantFilters({ minScore: 999 }).minScore, 100);
  assert.equal(normalizeConsultantFilters({ periodDays: 13 }).periodDays, 0);
  assert.equal(normalizeConsultantFilters({ status: "DROP" }).status, "");
});

test("transitions consultant fermées : qualification seulement, jamais refus/recrutement, jamais après présentation", () => {
  assert.deepEqual(consultantAllowedTransitions("SUBMITTED", false), ["REVIEWING"]);
  assert.equal(isConsultantTransitionAllowed("REVIEWING", "INTERVIEW", false), true);
  assert.equal(isConsultantTransitionAllowed("INTERVIEW", "SHORTLISTED", false), true);
  assert.equal(isConsultantTransitionAllowed("SHORTLISTED", "INTERVIEW", false), true);
  for (const from of Object.keys(APPLICATION_STATUS_LABELS_FR)) {
    assert.equal(isConsultantTransitionAllowed(from, "REJECTED", false), false, from);
    assert.equal(isConsultantTransitionAllowed(from, "HIRED", false), false, from);
    assert.deepEqual(consultantAllowedTransitions(from, true), [], from);
  }
  assert.deepEqual(consultantAllowedTransitions("REJECTED", false), []);
  assert.deepEqual(consultantAllowedTransitions("HIRED", false), []);
  assert.deepEqual(consultantAllowedTransitions("INCONNU", false), []);
});

test("transitions sourcing fermées et libellés français", () => {
  assert.equal(isSourcingTransitionAllowed("DETECTED", "REVIEWING"), true);
  assert.equal(isSourcingTransitionAllowed("DETECTED", "CONTACTED"), false);
  assert.equal(isSourcingTransitionAllowed("VALIDATED", "CONTACTED"), true);
  assert.equal(isSourcingTransitionAllowed("CONTACTED", "REJECTED"), false);
  assert.equal(sourcingStatusLabelFr("MATCHED"), "Matching calculé");
  assert.equal(APPLICATION_STATUS_LABELS_FR.SHORTLISTED, "Présélectionnée");
});

test("explication matching : écarts, critères partiels et absents projetés sans recalcul", () => {
  const explanation = projectMatchingExplanation({
    score: 82,
    matchedSkills: ["Production"],
    missingSkills: ["Lean"],
    experienceYears: 8,
    requiredExperienceYears: 5,
    criteriaCoverage: 70,
    absentCriteria: ["Langues"],
    criteriaDetails: [
      { criterion: "Expérience", status: "PARTIALLY_SATISFIED", evidence: "8/10 ans" },
      { criterion: "Compétences", status: "SATISFIED", evidence: null },
    ],
    reasons: ["Raison du moteur unifié."],
  });
  assert.equal(explanation.score, 82);
  assert.deepEqual(explanation.missingSkills, ["Lean"]);
  assert.deepEqual(explanation.absentCriteria, ["Langues"]);
  assert.deepEqual(explanation.partialCriteria, ["Expérience — 8/10 ans"]);
});

test("sécurité : permissions réelles fail-closed, aucun e-mail candidat sérialisé, présentation OWNER inchangée", () => {
  const access = read("lib/consultant-access.ts");
  assert.match(access, /user\.role !== "CONSULTANT"/);
  assert.match(access, /user\.status !== "ACTIVE"/);
  assert.match(access, /hasPermission\(access\.userId, "CONSULTANT", permission\)/);

  const loader = read("lib/consultant/pipeline-server.ts");
  assert.doesNotMatch(loader, /email:\s*true/);
  assert.doesNotMatch(loader, /phone:\s*true|cvUrl:\s*true|documents:\s*\{/);
  assert.match(loader, /matchCandidateToJob/);

  for (const page of [
    "app/espace/consultant/page.tsx",
    "app/espace/consultant/candidatures/page.tsx",
  ]) {
    const source = read(page);
    assert.match(source, /CANDIDATES_VIEW/, page);
    assert.match(source, /loadConsultantPipeline/, page);
    assert.doesNotMatch(source, /email/, page);
  }
  assert.match(read("app/espace/consultant/page.tsx"), /SOURCING/);

  const action = read("app/espace/consultant/pipeline-actions.ts");
  assert.match(action, /requireConsultantPermission\("CANDIDATES_MANAGE"\)/);
  assert.match(action, /presentations: \{ none: \{\} \}/);
  assert.match(action, /CONSULTANT_APPLICATION_QUALIFIED/);
  assert.match(action, /decisionContent/);
  assert.doesNotMatch(action, /missionPresentation\.create|propose_|connect_matchmaking/);

  const sourcing = read("app/espace/consultant/sourcing-actions.ts");
  assert.match(sourcing, /requireConsultantPermission\("SOURCING"\)/);
  assert.match(sourcing, /NOT_CONSENTED/);
  assert.match(sourcing, /PLATFORM_CV_INTAKE/);
  assert.match(sourcing, /createdByUserId: access\.userId/);

  // Non-doublon #327 : les trois actions de proposition restent dans le
  // service OWNER existant, ce lot n'en recrée aucune.
  const matchingRoute = read("app/api/owner/cv-matching/route.ts");
  for (const proposalAction of ["propose_anonymized", "propose_full", "connect_matchmaking"]) {
    assert.match(matchingRoute, new RegExp(proposalAction));
  }
  const dashboard = read("app/espace/consultant/ConsultantDashboard.tsx");
  assert.doesNotMatch(dashboard, /propose_|connect_matchmaking|Présenter/);
  assert.match(
    read("app/api/consultant/presentations/route.ts"),
    /session\.user\.role !== "OWNER"/,
  );
});

test("interface : libellés français accessibles et états vides distincts", () => {
  const dashboard = read("app/espace/consultant/ConsultantDashboard.tsx");
  for (const label of [
    "Recherche (nom, métier, compétence, offre, entreprise)",
    "Secteur / métier (taxonomie)",
    "Score minimal",
    "Date de candidature",
    "Aucune candidature pour le moment.",
    "Aucune candidature ne correspond à ces filtres.",
    "Pourquoi ce score ? Écarts et critères",
    "Critères absents de l",
  ]) {
    assert.ok(dashboard.includes(label), label);
  }
  assert.match(dashboard, /htmlFor="consultant-search"/);
  assert.match(dashboard, /aria-live="polite"/);
  const queue = read("app/espace/consultant/SourcingQueue.tsx");
  assert.match(queue, /htmlFor="sourcing-status-filter"/);
  assert.match(queue, /Aucun profil sourcé dans votre périmètre/);
});

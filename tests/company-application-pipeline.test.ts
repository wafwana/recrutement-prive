import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  allowedNextStatuses,
  projectCompanyApplicationDetail,
  validateApplicationDecision,
  type CompanyApplicationDetailInput,
} from "../lib/company/application-pipeline";
import { companyDecisionContent, decisionContent } from "../lib/notifications/service";
import { prisma } from "../lib/prisma";
import { runWithTestSession } from "../auth";
import {
  GET as getApplicationDetail,
  PATCH as patchApplication,
} from "../app/api/entreprise/applications/[applicationId]/route";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("transitions valides du pipeline, étape par étape", () => {
  const valid: Array<[string, string]> = [
    ["SUBMITTED", "REVIEWING"],
    ["REVIEWING", "INTERVIEW"],
    ["REVIEWING", "SHORTLISTED"],
    ["INTERVIEW", "SHORTLISTED"],
    ["INTERVIEW", "HIRED"],
    ["SHORTLISTED", "INTERVIEW"],
    ["SHORTLISTED", "HIRED"],
    ["REJECTED", "REVIEWING"],
  ];
  for (const [from, to] of valid) {
    assert.equal(validateApplicationDecision({ from, to }).ok, true, `${from} -> ${to}`);
  }
  // Maintien du statut = mise à jour des notes seules.
  assert.deepEqual(validateApplicationDecision({ from: "REVIEWING", to: "REVIEWING" }), {
    ok: true,
    statusChanged: false,
  });
});

test("transitions invalides refusées, HIRED terminal, aucun saut d'étape", () => {
  const invalid: Array<[string, string]> = [
    ["SUBMITTED", "HIRED"],
    ["SUBMITTED", "SHORTLISTED"],
    ["SUBMITTED", "INTERVIEW"],
    ["REVIEWING", "HIRED"],
    ["REVIEWING", "SUBMITTED"],
    ["HIRED", "REVIEWING"],
    ["HIRED", "REJECTED"],
    ["REJECTED", "HIRED"],
    ["REJECTED", "SHORTLISTED"],
  ];
  for (const [from, to] of invalid) {
    const result = validateApplicationDecision({
      from,
      to,
      rejectionReason: to === "REJECTED" ? "ADEQUATION_POSTE" : null,
    });
    assert.equal(result.ok, false, `${from} -> ${to} doit être refusée`);
    if (!result.ok) assert.equal(result.code, "INVALID_TRANSITION");
  }
  assert.deepEqual(allowedNextStatuses("HIRED"), []);
  assert.equal(validateApplicationDecision({ from: "SUBMITTED", to: "BOGUS" }).ok, false);
});

test("refus : motif de liste fermée obligatoire, interdit hors refus", () => {
  assert.equal(validateApplicationDecision({ from: "REVIEWING", to: "REJECTED" }).ok, false);
  assert.equal(
    validateApplicationDecision({ from: "REVIEWING", to: "REJECTED", rejectionReason: "texte libre" }).ok,
    false,
  );
  assert.equal(
    validateApplicationDecision({ from: "REVIEWING", to: "REJECTED", rejectionReason: "ADEQUATION_POSTE" }).ok,
    true,
  );
  assert.equal(
    validateApplicationDecision({ from: "SUBMITTED", to: "REVIEWING", rejectionReason: "ADEQUATION_POSTE" }).ok,
    false,
  );
});

function detailInput(): CompanyApplicationDetailInput {
  return {
    id: "app-1",
    status: "REVIEWING",
    notes: "Note interne",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    updatedAt: new Date("2026-12-02T10:00:00Z"),
    job: {
      id: "job-1",
      title: "Directeur commercial",
      location: "Lille",
      status: "OPEN",
      missionType: "CDI",
      requiredSkills: ["Management", "CRM"],
      requiredExperienceYears: 5,
      description: "Pilotage commercial",
      categoryCode: null,
      subCategoryCode: null,
    },
    candidate: {
      headline: "Directeur commercial B2B",
      bio: "Parcours commercial",
      location: "Hauts-de-France",
      country: "France",
      skills: ["Management", "Négociation"],
      experienceYears: 8,
      primaryCategoryCode: null,
      subCategoryCodes: [],
      name: "Nom Secret",
      email: "secret@example.test",
      phone: "0600000000",
      phonePrefix: "+33",
      documents: [{ id: "doc-1", name: "cv-secret.pdf", type: "CV" }],
    },
    presentation: {
      id: "pres-1",
      state: "CANDIDAT_ANONYME",
      financialConditionStatus: "PENDING",
      presentedAt: new Date("2026-12-01T11:00:00Z"),
      candidateAlias: "Profil Executive A",
    },
    history: [
      {
        id: "hist-1",
        action: "APPLICATION_STATUS_CHANGED",
        fromStatus: "SUBMITTED",
        toStatus: "REVIEWING",
        details: { rejectionReason: "ADEQUATION_POSTE", actorEmail: "secret@example.test" },
        createdAt: new Date("2026-12-02T10:00:00Z"),
      },
    ],
  };
}

test("anonymat préservé sans déblocage : ni identité, ni coordonnées, ni documents", () => {
  const detail = projectCompanyApplicationDetail(detailInput(), false);
  const serialized = JSON.stringify(detail);
  assert.doesNotMatch(serialized, /Nom Secret|secret@example\.test|0600000000|cv-secret/);
  assert.equal(detail.candidate.displayName, "Profil Executive A");
  assert.deepEqual(detail.candidate.documents, []);
  assert.equal("email" in detail.candidate, false);
  // Historique assaini : seul le motif codé survit, aucun champ acteur.
  assert.equal(detail.history[0].rejectionReason, "ADEQUATION_POSTE");
  assert.doesNotMatch(JSON.stringify(detail.history), /actor/);
  // Matching expliqué présent, sans décision automatique.
  assert.equal(typeof detail.matching.score, "number");
  assert.ok(detail.matching.matchedSkills.includes("Management"));
  assert.match(detail.matching.disclaimer, /ne constitue pas une décision/);
  assert.deepEqual(detail.allowedNextStatuses, ["INTERVIEW", "SHORTLISTED", "REJECTED"]);
});

test("identité et documents seulement après déblocage du flux existant", () => {
  const detail = projectCompanyApplicationDetail(detailInput(), true);
  assert.equal(detail.candidate.displayName, "Nom Secret");
  assert.equal("email" in detail.candidate && detail.candidate.email, "secret@example.test");
  assert.equal(detail.candidate.documents.length, 1);
});

test("notifications de décision sans donnée sensible de l'autre partie", () => {
  for (const status of ["REVIEWING", "INTERVIEW", "SHORTLISTED", "REJECTED", "HIRED"]) {
    const candidate = decisionContent("Directeur commercial", status);
    const company = companyDecisionContent("Directeur commercial", status);
    assert.ok(candidate && company, status);
    const serialized = JSON.stringify([candidate, company]);
    assert.doesNotMatch(serialized, /@|0600000000|Nom Secret|ADEQUATION_POSTE|motif/i);
  }
  assert.equal(decisionContent("Poste", "SUBMITTED"), null);
  assert.equal(companyDecisionContent("Poste", "SUBMITTED"), null);
});

test("contrats statiques : dashboard cliquable, détail, service unique, pas de fuite brute", () => {
  const dashboard = read("app/espace/entreprise/CompanyDashboard.tsx");
  assert.match(dashboard, /\/espace\/entreprise\/candidatures\/\$\{application\.id\}/);
  const page = read("app/espace/entreprise/candidatures/[applicationId]/page.tsx");
  assert.match(page, /loadCompanyApplicationDetail/);
  assert.match(page, /Matching expliqué/);
  assert.match(page, /Historique des statuts/);
  const route = read("app/api/entreprise/applications/[applicationId]/route.ts");
  assert.match(route, /applyCompanyApplicationDecision/);
  assert.doesNotMatch(route, /include:\s*\{[^}]*actor|job: true|candidate: \{\s*include/);
  const actions = read("app/espace/entreprise/actions.ts");
  assert.match(actions, /applyCompanyApplicationDecision/);
  const service = read("lib/company/application-decision.ts");
  assert.match(service, /presentations: \{ some: \{ companyId \} \}/);
  assert.match(service, /decisionContent\(/);
  assert.match(service, /companyDecisionContent\(/);
  assert.match(service, /recruitmentHistory\.create/);
});

test(
  "intégration DB : isolation inter-entreprises, transitions, audit, anonymat API",
  { skip: !process.env.DATABASE_URL },
  async () => {
    const suffix = randomUUID();
    const userIds: string[] = [];
    const companyIds: string[] = [];
    try {
      const candidate = await prisma.user.create({
        data: {
          name: "Candidat Pipeline",
          email: `pipeline-candidate-${suffix}@example.test`,
          passwordHash: "test-only-hash",
          role: "CANDIDAT",
          candidat: { create: { headline: "Commercial", skills: ["CRM"], experienceYears: 6 } },
        },
        include: { candidat: true },
      });
      userIds.push(candidate.id);
      const enterpriseA = await prisma.user.create({
        data: { name: "Entreprise A", email: `pipeline-a-${suffix}@example.test`, passwordHash: "test-only-hash", role: "ENTREPRISE" },
      });
      const enterpriseB = await prisma.user.create({
        data: { name: "Entreprise B", email: `pipeline-b-${suffix}@example.test`, passwordHash: "test-only-hash", role: "ENTREPRISE" },
      });
      userIds.push(enterpriseA.id, enterpriseB.id);
      const companyA = await prisma.company.create({ data: { name: `Pipeline A ${suffix}` } });
      const companyB = await prisma.company.create({ data: { name: `Pipeline B ${suffix}` } });
      companyIds.push(companyA.id, companyB.id);
      await prisma.companyMember.createMany({
        data: [
          { companyId: companyA.id, userId: enterpriseA.id, role: "OWNER" },
          { companyId: companyB.id, userId: enterpriseB.id, role: "OWNER" },
        ],
      });
      const job = await prisma.job.create({
        data: { companyId: companyA.id, title: `Pipeline job ${suffix}`, status: "OPEN", requiredSkills: ["CRM"] },
      });
      const application = await prisma.application.create({
        data: { candidateId: candidate.candidat!.id, userId: candidate.id, jobId: job.id, status: "SUBMITTED" },
      });
      await prisma.missionPresentation.create({
        data: {
          missionId: job.id,
          applicationId: application.id,
          candidateId: candidate.candidat!.id,
          companyId: companyA.id,
          state: "CANDIDAT_ANONYME",
          financialConditionStatus: "PENDING",
        },
      });
      const params = { params: Promise.resolve({ applicationId: application.id }) };
      const patch = (body: unknown) =>
        new Request("http://localhost/api/entreprise/applications/x", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      const asA = <T,>(fn: () => Promise<T>) =>
        runWithTestSession({ user: { id: enterpriseA.id, role: "ENTREPRISE" } }, fn);
      const asB = <T,>(fn: () => Promise<T>) =>
        runWithTestSession({ user: { id: enterpriseB.id, role: "ENTREPRISE" } }, fn);

      // Isolation : l'entreprise B ne lit ni ne décide sur la candidature de A.
      assert.equal((await asB(() => getApplicationDetail(new Request("http://localhost/x"), params))).status, 403);
      assert.equal((await asB(() => patchApplication(patch({ status: "REVIEWING" }), params))).status, 403);

      // Détail A anonymisé.
      const detailResponse = await asA(() => getApplicationDetail(new Request("http://localhost/x"), params));
      assert.equal(detailResponse.status, 200);
      const detail = await detailResponse.json();
      assert.doesNotMatch(JSON.stringify(detail), new RegExp(`pipeline-candidate-${suffix}`));
      assert.equal(detail.candidate.displayName, "Candidat présenté par Recrutement Privé");
      assert.deepEqual(detail.allowedNextStatuses, ["REVIEWING", "REJECTED"]);

      // Saut d'étape refusé (409), refus sans motif refusé (400).
      assert.equal((await asA(() => patchApplication(patch({ status: "HIRED" }), params))).status, 409);
      assert.equal((await asA(() => patchApplication(patch({ status: "REJECTED" }), params))).status, 400);

      // Décision valide + audit.
      const ok = await asA(() => patchApplication(patch({ status: "REVIEWING" }), params));
      assert.equal(ok.status, 200);
      const history = await prisma.recruitmentHistory.findMany({
        where: { applicationId: application.id },
        orderBy: { createdAt: "asc" },
      });
      assert.equal(history.length, 1);
      assert.equal(history[0].fromStatus, "SUBMITTED");
      assert.equal(history[0].toStatus, "REVIEWING");
      assert.equal(history[0].actorUserId, enterpriseA.id);

      // Refus motivé : motif codé en audit, jamais dans la réponse détail candidat.
      const rejected = await asA(() =>
        patchApplication(patch({ status: "REJECTED", rejectionReason: "ADEQUATION_POSTE" }), params),
      );
      assert.equal(rejected.status, 200);
      const lastHistory = await prisma.recruitmentHistory.findFirst({
        where: { applicationId: application.id },
        orderBy: { createdAt: "desc" },
      });
      assert.deepEqual((lastHistory?.details as { rejectionReason?: string })?.rejectionReason, "ADEQUATION_POSTE");
    } finally {
      await prisma.recruitmentHistory.deleteMany({ where: { actorUserId: { in: userIds } } });
      await prisma.missionPresentation.deleteMany({ where: { companyId: { in: companyIds } } });
      await prisma.application.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.job.deleteMany({ where: { companyId: { in: companyIds } } });
      await prisma.companyMember.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
      await prisma.candidateProfile.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
  },
);

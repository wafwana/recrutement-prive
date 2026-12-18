import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aggregateAvailabilityPossibilities, anonymizedTrainer, canTransitionFoundation,
  isFoundationsTableMissing, parseTrainerAvailabilityInput, parseTrainerProfileUpdate,
  parseTrainingEvaluationInput, parseTrainingLearnerInput, parseTrainingMissionInput,
  parseTrainingSessionInput, profileStatusFromApplication,
} from "../lib/formation/foundations";

const read = (path: string) => readFileSync(path, "utf8");

test("profil complémentaire : aucun nouveau rôle, raccordement candidature fermé", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /enum Role \{\s+CANDIDAT\s+ENTREPRISE\s+CONSULTANT\s+ADMIN\s+OWNER\s+\}/);
  assert.doesNotMatch(schema, /FORMATEUR\s*\n/);
  assert.equal(profileStatusFromApplication("VALIDEE"), "VERIFIE");
  assert.equal(profileStatusFromApplication("EN_ATTENTE_VERIFICATION"), "EN_ATTENTE_VERIFICATION");
  assert.equal(profileStatusFromApplication("SUSPENDUE"), "SUSPENDU");
  assert.equal(profileStatusFromApplication("REFUSEE"), null);
  assert.equal(profileStatusFromApplication("INCONNU"), null);
  const profileApi = read("app/api/formation/trainer/profile/route.ts");
  assert.match(profileApi, /actor\.role === "OWNER" \|\| actor\.role === "ADMIN"/);
  assert.match(profileApi, /listTrainingRecords/);
  assert.match(profileApi, /applicationRecordId: application\.id/);
});

test("modèle additif isolé, FK Restrict, migration sans modification Pôle 1/2", () => {
  const schema = read("prisma/schema.prisma");
  for (const model of [
    "TrainerProfile", "TrainerDocument", "TrainerAvailability", "TrainingMission",
    "TrainingSession", "TrainingLearner", "TrainingEvaluation", "TrainingCertificate",
  ]) {
    assert.match(schema, new RegExp(`model ${model} \\{`));
  }
  assert.match(schema, /userId String @unique/);
  const migration = read("prisma/migrations/20261217140000_pole_3_trainer_foundations/migration.sql");
  assert.equal((migration.match(/CREATE TABLE/g) ?? []).length, 8);
  assert.doesNotMatch(migration, /DROP|DELETE FROM|UPDATE "/i);
  // Aucune altération de table existante : seuls les FK/CHECK des nouvelles tables.
  for (const line of migration.split("\n").filter((l) => l.startsWith("ALTER TABLE"))) {
    assert.match(line, /ALTER TABLE "(Trainer|Training)/);
  }
  assert.doesNotMatch(migration, /ON DELETE (CASCADE|SET NULL)/);
  assert.match(migration, /NON appliquée/);
  assert.match(migration, /AVANT le déploiement/);
});

test("code avant migration : table absente détectée, état indisponible fail-closed", () => {
  assert.ok(isFoundationsTableMissing({ code: "P2021", message: "table does not exist" }));
  assert.ok(isFoundationsTableMissing({ message: 'relation "TrainerProfile" does not exist' }));
  assert.ok(!isFoundationsTableMissing({ message: 'relation "User" does not exist' }));
  assert.ok(!isFoundationsTableMissing(new Error("boom")));
  assert.ok(!isFoundationsTableMissing(null));
  const server = read("lib/formation/foundations-server.ts");
  assert.match(server, /FOUNDATIONS_UNAVAILABLE/);
  assert.match(server, /status: 503/);
  for (const route of [
    "app/api/formation/trainer/profile/route.ts",
    "app/api/formation/trainer/documents/route.ts",
    "app/api/formation/company/missions/route.ts",
    "app/api/formation/learner/route.ts",
    "app/api/owner/formation/foundations/route.ts",
  ]) {
    assert.match(read(route), /withFoundations/);
  }
});

test("justificatifs OWNER-only et scan fail-closed", () => {
  const upload = read("app/api/formation/trainer/documents/route.ts");
  assert.match(upload, /validateUploadedDocument/);
  assert.match(upload, /scanBufferWithClamAV/);
  assert.match(upload, /scan\.status === "infected"/);
  assert.match(upload, /scan\.status === "unavailable"/);
  assert.match(upload, /n'a pas été enregistré/);
  const download = read("app/api/formation/trainer/documents/[id]/route.ts");
  assert.match(download, /actor\.role === "OWNER"/);
  assert.match(download, /isOwnerProfile && !isOwner|!isOwnerProfile && !isOwner/);
  assert.doesNotMatch(download, /role === "ADMIN"|role === "ENTREPRISE"/);
  assert.match(download, /POLE3_TRAINER_DOCUMENT_OWNER_VIEWED/);
  assert.match(download, /private, no-store/);
});

test("calendrier jamais exposé entreprise : possibilités agrégées anonymes", () => {
  const from = new Date("2026-12-18T00:00:00Z");
  const slots = [
    { trainerProfileId: "a", startsAt: new Date("2026-12-18T09:00:00Z"), endsAt: new Date("2026-12-18T17:00:00Z"), kind: "DISPONIBLE" },
    { trainerProfileId: "b", startsAt: new Date("2026-12-18T09:00:00Z"), endsAt: new Date("2026-12-19T17:00:00Z"), kind: "DISPONIBLE" },
    { trainerProfileId: "b", startsAt: new Date("2026-12-19T00:00:00Z"), endsAt: new Date("2026-12-19T23:00:00Z"), kind: "INDISPONIBLE" },
  ];
  const possibilities = aggregateAvailabilityPossibilities(slots, from, 2);
  assert.deepEqual(possibilities, [
    { date: "2026-12-18", trainersAvailable: 2 },
    { date: "2026-12-19", trainersAvailable: 0 },
  ]);
  assert.doesNotMatch(JSON.stringify(possibilities), /trainerProfileId|startsAt|note/);
  const companyApi = read("app/api/formation/company/missions/route.ts");
  assert.doesNotMatch(companyApi, /trainerAvailability|TrainerDocument|internalNote|fileData/);
  assert.match(companyApi, /anonymizedTrainer/);
  assert.match(companyApi, /companyAvailabilityPossibilities/);
  const server = read("lib/formation/foundations-server.ts");
  assert.match(server, /verificationStatus: "VERIFIE"/);
});

test("anonymisation formateur côté entreprise et salarié", () => {
  const view = anonymizedTrainer({
    displayCode: "FORMATEUR-ABCD1234", category: "INDEPENDANT", verificationStatus: "VERIFIE",
    expertise: "IA générative", zones: "Hauts-de-France", modality: "HYBRIDE",
    languages: "Français", publicHeadline: "Formation IA en entreprise",
  });
  assert.equal(view.displayCode, "FORMATEUR-ABCD1234");
  assert.doesNotMatch(JSON.stringify(view), /email|userId|internalNote|document|availab/i);
});

test("isolation salarié et entreprise revérifiées en base", () => {
  const learnerApi = read("app/api/formation/learner/route.ts");
  assert.match(learnerApi, /where: \{ userId: actor\.userId \}/);
  assert.match(learnerApi, /where: \{ missionId, userId: actor\.userId \}/);
  const learnersApi = read("app/api/formation/company/learners/route.ts");
  assert.match(learnersApi, /where: \{ id: missionId, companyId: access\.companyId \}/);
  assert.match(learnersApi, /requireCompanyAccess/);
  const trainerMissions = read("app/api/formation/trainer/missions/route.ts");
  assert.match(trainerMissions, /learners: \{ select: \{ id: true, displayName: true \}/);
  assert.doesNotMatch(trainerMissions, /email: true/);
  const server = read("lib/formation/foundations-server.ts");
  assert.match(server, /prisma\.user\.findUnique/);
  assert.match(server, /user\.status !== "ACTIVE"/);
});

test("transitions fermées profil, document, mission, session, attestation", () => {
  assert.ok(canTransitionFoundation("profile", "EN_ATTENTE_VERIFICATION", "VERIFIE"));
  assert.ok(!canTransitionFoundation("profile", "VERIFIE", "EN_ATTENTE_VERIFICATION"));
  assert.ok(!canTransitionFoundation("profile", "REFUSE", "VERIFIE"));
  assert.ok(canTransitionFoundation("document", "EN_ATTENTE", "ACCEPTE"));
  assert.ok(!canTransitionFoundation("document", "ACCEPTE", "EN_ATTENTE"));
  assert.ok(canTransitionFoundation("mission", "A_ASSIGNER", "ASSIGNEE"));
  assert.ok(!canTransitionFoundation("mission", "A_ASSIGNER", "EN_COURS"));
  assert.ok(!canTransitionFoundation("mission", "TERMINEE", "EN_COURS"));
  assert.ok(canTransitionFoundation("session", "PLANIFIEE", "REALISEE"));
  assert.ok(!canTransitionFoundation("session", "REALISEE", "PLANIFIEE"));
  assert.ok(canTransitionFoundation("certificate", "EMISE", "REVOQUEE"));
  assert.ok(!canTransitionFoundation("certificate", "REVOQUEE", "EMISE"));
  const ownerApi = read("app/api/owner/formation/foundations/route.ts");
  assert.match(ownerApi, /actor\.role !== "OWNER"/);
  assert.match(ownerApi, /verificationStatus !== "VERIFIE"/);
  assert.match(ownerApi, /auditFoundation/);
});

test("parseurs fermés : profil, disponibilité, mission, session, salarié, évaluation", () => {
  assert.ok(parseTrainerProfileUpdate({
    category: "INDEPENDANT", modality: "HYBRIDE", presentation: "Dix ans de formation en entreprise.",
    expertise: "IA générative", zones: "Hauts-de-France",
  }));
  assert.equal(parseTrainerProfileUpdate({
    category: "AUTRE", modality: "HYBRIDE", presentation: "Dix ans de formation en entreprise.",
    expertise: "IA", zones: "France",
  }), null);
  assert.ok(parseTrainerAvailabilityInput({ startsAt: "2026-12-20T09:00:00Z", endsAt: "2026-12-20T17:00:00Z" }));
  assert.equal(parseTrainerAvailabilityInput({ startsAt: "2026-12-20T17:00:00Z", endsAt: "2026-12-20T09:00:00Z" }), null);
  assert.ok(parseTrainingMissionInput({
    family: "IA_METIER", format: "PARCOURS_METIER", modality: "HYBRIDE", level: "MIXTE",
    headcount: 12, objectives: "Automatiser la synthèse des comptes rendus.",
  }));
  assert.equal(parseTrainingMissionInput({
    family: "INVENTEE", format: "PARCOURS_METIER", modality: "HYBRIDE", level: "MIXTE",
    headcount: 12, objectives: "Automatiser la synthèse des comptes rendus.",
  }), null);
  assert.ok(parseTrainingSessionInput({
    title: "Session 1", modality: "DISTANCIEL",
    startsAt: "2026-12-20T09:00:00Z", endsAt: "2026-12-20T12:00:00Z",
  }));
  assert.ok(parseTrainingLearnerInput({ displayName: "Salarié Un", email: "salarie@exemple.fr" }));
  assert.equal(parseTrainingLearnerInput({ displayName: "S", email: "invalide" }), null);
  assert.ok(parseTrainingEvaluationInput({ rating: 5, comment: "Très utile." }));
  assert.equal(parseTrainingEvaluationInput({ rating: 9 }), null);
  assert.equal(parseTrainingEvaluationInput({}), null);
});

test("aucune condition commerciale inventée, attestation sans certification", () => {
  const sources = [
    read("lib/formation/foundations.ts"),
    read("app/espace/formateur/page.tsx"),
    read("app/espace/entreprise/formation-ia/missions/page.tsx"),
    read("app/espace/salarie/formation-ia/page.tsx"),
    read("app/espace/owner/formation-ia/fondations/page.tsx"),
  ].join("\n");
  assert.doesNotMatch(sources, /\d+\s*€|commission de|tarif de|CPF|Qualiopi garanti/);
  assert.match(read("app/espace/salarie/formation-ia/page.tsx"), /ne vaut pas certification officielle/);
});

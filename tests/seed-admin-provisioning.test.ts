import test from "node:test";
import assert from "node:assert/strict";
import {
  provisionSeedAdmin,
  provisionSeedOwner,
  readAdminSeedConfig,
  type SeedAccountClient,
  type SeedLogger,
} from "@/lib/seed/account-provisioning";
import { verifyPassword } from "@/lib/password-crypto";

// Valeurs fictives évidentes, uniquement pour les tests.
const FAKE_ADMIN_EMAIL = "admin-test@example.invalid";
const FAKE_ADMIN_PASSWORD = "MotDePasse-Test-Fictif-1!";
const FAKE_OWNER_EMAIL = "owner-test@example.invalid";
const FAKE_OWNER_PASSWORD = "MotDePasse-Owner-Fictif-1!";

interface RecordedCalls {
  findUnique: Array<{ where: { email: string } }>;
  findFirst: Array<{ where: { role: "OWNER" } }>;
  create: Array<{ data: { name: string; email: string; passwordHash: string; role: string } }>;
  upsert: Array<{
    where: { email: string };
    update: { name: string; passwordHash: string; role: string };
    create: { name: string; email: string; passwordHash: string; role: string };
  }>;
}

function makeFakeClient(existing: Array<{ email: string; role: string }> = []) {
  const calls: RecordedCalls = { findUnique: [], findFirst: [], create: [], upsert: [] };
  const client: SeedAccountClient = {
    user: {
      async findUnique(args) {
        calls.findUnique.push(args);
        return existing.find((user) => user.email === args.where.email) ?? null;
      },
      async findFirst(args) {
        calls.findFirst.push(args);
        return existing.find((user) => user.role === args.where.role) ?? null;
      },
      async create(args) {
        calls.create.push(args);
        return { email: args.data.email, role: args.data.role };
      },
      async upsert(args) {
        calls.upsert.push(args);
        return { email: args.where.email, role: args.create.role };
      },
    },
  };
  return { client, calls };
}

function makeLogger() {
  const logs: string[] = [];
  const warns: string[] = [];
  const logger: SeedLogger = {
    log: (message) => logs.push(message),
    warn: (message) => warns.push(message),
  };
  return { logger, logs, warns };
}

test("seed ADMIN : variables absentes, provisionnement refusé sans aucune écriture", async () => {
  const { client, calls } = makeFakeClient();
  const { logger, logs } = makeLogger();

  const result = await provisionSeedAdmin(client, {}, logger);

  assert.equal(result.status, "skipped");
  assert.equal(calls.findUnique.length, 0);
  assert.equal(calls.create.length, 0);
  assert.equal(calls.upsert.length, 0);
  assert.ok(logs.some((message) => message.includes("Admin seed skipped")));
});

test("seed ADMIN : variables incomplètes, refus explicite avant toute écriture", async () => {
  for (const env of [
    { DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL },
    { DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
    { DEMO_ADMIN_EMAIL: "   ", DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
    { DEMO_ADMIN_EMAIL: "pas-une-adresse", DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
  ]) {
    const { client, calls } = makeFakeClient();
    const { logger } = makeLogger();

    await assert.rejects(() => provisionSeedAdmin(client, env, logger), /Seed ADMIN refusé/);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0);
    assert.equal(calls.upsert.length, 0);
  }
});

test("seed ADMIN : compte déjà existant, mot de passe et rôle jamais modifiés", async () => {
  for (const role of ["ADMIN", "CANDIDAT", "ENTREPRISE", "OWNER"]) {
    const { client, calls } = makeFakeClient([{ email: FAKE_ADMIN_EMAIL, role }]);
    const { logger, warns } = makeLogger();

    const result = await provisionSeedAdmin(
      client,
      { DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
      logger,
    );

    assert.equal(result.status, "existing");
    assert.equal(calls.create.length, 0, `aucune création pour un compte ${role} existant`);
    assert.equal(calls.upsert.length, 0, `aucun upsert pour un compte ${role} existant`);
    assert.ok(warns.some((message) => message.includes("left unchanged")));
  }
});

test("seed ADMIN : compte absent et variables valides, création avec mot de passe haché", async () => {
  const { client, calls } = makeFakeClient();
  const { logger, logs } = makeLogger();

  const result = await provisionSeedAdmin(
    client,
    { DEMO_ADMIN_EMAIL: `  ${FAKE_ADMIN_EMAIL.toUpperCase()}  `, DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
    logger,
  );

  assert.equal(result.status, "created");
  assert.equal(calls.create.length, 1);
  assert.equal(calls.upsert.length, 0);
  const created = calls.create[0].data;
  assert.equal(created.email, FAKE_ADMIN_EMAIL);
  assert.equal(created.role, "ADMIN");
  assert.notEqual(created.passwordHash, FAKE_ADMIN_PASSWORD);
  assert.ok(!created.passwordHash.includes(FAKE_ADMIN_PASSWORD));
  assert.equal(await verifyPassword(FAKE_ADMIN_PASSWORD, created.passwordHash), true);
  assert.ok(logs.every((message) => !message.includes(FAKE_ADMIN_PASSWORD)));
});

test("seed ADMIN : mot de passe trop faible refusé à la création", async () => {
  const { client, calls } = makeFakeClient();
  const { logger } = makeLogger();

  await assert.rejects(
    () =>
      provisionSeedAdmin(
        client,
        { DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD: "faible" },
        logger,
      ),
    /politique de mot de passe/,
  );
  assert.equal(calls.create.length, 0);
});

test("readAdminSeedConfig : aucune valeur de repli", () => {
  assert.equal(readAdminSeedConfig({}), null);
  assert.throws(() => readAdminSeedConfig({ DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL }), /définis ensemble/);
});

test("seed OWNER : comportement historique inchangé, ignoré sans variables", async () => {
  const { client, calls } = makeFakeClient();
  const { logger, logs } = makeLogger();

  const result = await provisionSeedOwner(client, {}, logger);

  assert.equal(result.status, "skipped");
  assert.equal(calls.findFirst.length, 0);
  assert.equal(calls.upsert.length, 0);
  assert.ok(logs.some((message) => message.includes("Owner seed skipped")));
});

test("seed OWNER : provisionnement par upsert comme avant, mot de passe haché", async () => {
  const { client, calls } = makeFakeClient();
  const { logger } = makeLogger();

  const result = await provisionSeedOwner(
    client,
    { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
    logger,
  );

  assert.equal(result.status, "ensured");
  assert.equal(calls.create.length, 0);
  assert.equal(calls.upsert.length, 1);
  const upserted = calls.upsert[0];
  assert.equal(upserted.where.email, FAKE_OWNER_EMAIL);
  assert.equal(upserted.create.role, "OWNER");
  assert.equal(upserted.update.role, "OWNER");
  assert.equal(upserted.create.name, "Owner Recrutement Privé");
  assert.notEqual(upserted.create.passwordHash, FAKE_OWNER_PASSWORD);
  assert.equal(await verifyPassword(FAKE_OWNER_PASSWORD, upserted.create.passwordHash), true);
});

test("seed OWNER : refus de créer un second OWNER, comme avant", async () => {
  const { client, calls } = makeFakeClient([{ email: "autre-owner@example.invalid", role: "OWNER" }]);
  const { logger } = makeLogger();

  await assert.rejects(
    () =>
      provisionSeedOwner(
        client,
        { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
        logger,
      ),
    /Refusing to create a second OWNER/,
  );
  assert.equal(calls.upsert.length, 0);
});

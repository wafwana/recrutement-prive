import test from "node:test";
import assert from "node:assert/strict";
import {
  assertSeedGuards,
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

type FakeSeedClient = SeedAccountClient & {
  user: SeedAccountClient["user"] & {
    findFirst(args: RecordedCalls["findFirst"][number]): Promise<{ email: string; role: string } | null>;
    upsert(args: RecordedCalls["upsert"][number]): Promise<unknown>;
  };
};

function makeFakeClient(existing: Array<{ email: string; role: string }> = []) {
  const calls: RecordedCalls = { findUnique: [], findFirst: [], create: [], upsert: [] };
  const client: FakeSeedClient = {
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

test("seed OWNER : variables absentes, aucune opération OWNER", async () => {
  for (const env of [{}, { OWNER_NAME: "Nom sans provisionnement" }]) {
    const { client, calls } = makeFakeClient();
    const { logger, logs } = makeLogger();

    const result = await provisionSeedOwner(client, env, logger);

    assert.equal(result.status, "skipped");
    assert.equal(calls.findFirst.length, 0);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0);
    assert.equal(calls.upsert.length, 0);
    assert.ok(logs.some((message) => message.includes("never creates or modifies an OWNER")));
  }
});

test("seed OWNER : variables présentes et aucun OWNER, refus explicite et zéro écriture", async () => {
  for (const env of [
    { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
    { OWNER_EMAIL: FAKE_OWNER_EMAIL },
    { OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
  ]) {
    const { client, calls } = makeFakeClient();
    const { logger } = makeLogger();

    await assert.rejects(
      () => provisionSeedOwner(client, env, logger),
      /relève uniquement de l'OWNER humain/,
    );
    assert.equal(calls.findFirst.length, 0);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0, "aucune création OWNER par le seed");
    assert.equal(calls.upsert.length, 0, "aucun upsert OWNER par le seed");
  }
});

test("seed OWNER : variables présentes et OWNER existant, refus et zéro écriture", async () => {
  for (const existingEmail of [FAKE_OWNER_EMAIL, "autre-owner@example.invalid"]) {
    const { client, calls } = makeFakeClient([{ email: existingEmail, role: "OWNER" }]);
    const { logger } = makeLogger();

    await assert.rejects(
      () =>
        provisionSeedOwner(
          client,
          { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
          logger,
        ),
      /ne crée ni ne modifie aucun compte OWNER/,
    );
    assert.equal(calls.create.length, 0);
    assert.equal(calls.upsert.length, 0);
  }
});

test("seed OWNER : variables présentes et adresse utilisée par un non-OWNER, refus sans promotion", async () => {
  for (const role of ["CANDIDAT", "ENTREPRISE", "ADMIN", "CONSULTANT"]) {
    const { client, calls } = makeFakeClient([{ email: FAKE_OWNER_EMAIL, role }]);
    const { logger } = makeLogger();

    await assert.rejects(
      () =>
        provisionSeedOwner(
          client,
          { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
          logger,
        ),
      /ne crée ni ne modifie aucun compte OWNER/,
      `refus attendu pour un compte ${role} existant`,
    );
    assert.equal(calls.create.length, 0, `aucune création pour un compte ${role} existant`);
    assert.equal(calls.upsert.length, 0, `aucun upsert pour un compte ${role} existant`);
  }
});

test("seed OWNER : OWNER_EMAIL vide ou blanc, refus explicite et zéro appel base", async () => {
  for (const env of [{ OWNER_EMAIL: "" }, { OWNER_EMAIL: "   " }]) {
    const { client, calls } = makeFakeClient();
    const { logger } = makeLogger();

    await assert.rejects(
      () => provisionSeedOwner(client, env, logger),
      /ne crée ni ne modifie aucun compte OWNER/,
      `refus attendu pour OWNER_EMAIL=${JSON.stringify(env.OWNER_EMAIL)}`,
    );
    assert.equal(calls.findFirst.length, 0);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0, "aucune création OWNER par le seed");
    assert.equal(calls.upsert.length, 0, "aucun upsert OWNER par le seed");
  }
});

test("seed : garde OWNER exécutée avant la validation ADMIN, refus OWNER en premier", async () => {
  for (const env of [
    // Tentative OWNER et configuration ADMIN incomplète simultanées.
    { OWNER_EMAIL: FAKE_OWNER_EMAIL, DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL },
    // OWNER_EMAIL blanc compte comme présent et bloque aussi en premier.
    { OWNER_EMAIL: "   ", DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
    // OWNER_PASSWORD blanc compte comme présent et bloque aussi en premier,
    // avant la validation ADMIN incomplète.
    { OWNER_PASSWORD: "   ", DEMO_ADMIN_EMAIL: FAKE_ADMIN_EMAIL },
    // OWNER_PASSWORD vide, OWNER_EMAIL absent, configuration ADMIN invalide :
    // le refus OWNER intervient toujours en premier.
    { OWNER_PASSWORD: "", DEMO_ADMIN_EMAIL: "pas-une-adresse", DEMO_ADMIN_PASSWORD: FAKE_ADMIN_PASSWORD },
  ]) {
    const { client, calls } = makeFakeClient();
    const { logger } = makeLogger();

    await assert.rejects(
      () => assertSeedGuards(client, env, logger),
      /relève uniquement de l'OWNER humain/,
      "l'erreur levée doit être le refus OWNER, pas l'erreur de configuration ADMIN",
    );
    assert.equal(calls.findFirst.length, 0);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0, "aucune écriture avant le refus OWNER");
    assert.equal(calls.upsert.length, 0, "aucun upsert avant le refus OWNER");
  }
});

test("seed OWNER : OWNER_PASSWORD vide ou blanc, refus explicite et zéro appel base", async () => {
  for (const env of [
    // OWNER_PASSWORD vide, avec OWNER_EMAIL présent.
    { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: "" },
    // OWNER_PASSWORD composé d'espaces, avec OWNER_EMAIL présent.
    { OWNER_EMAIL: FAKE_OWNER_EMAIL, OWNER_PASSWORD: "   " },
    // OWNER_PASSWORD vide, OWNER_EMAIL absent.
    { OWNER_PASSWORD: "" },
    // OWNER_PASSWORD composé d'espaces, OWNER_EMAIL absent.
    { OWNER_PASSWORD: "   " },
    // OWNER_EMAIL absent avec OWNER_PASSWORD présent (valeur non vide).
    { OWNER_PASSWORD: FAKE_OWNER_PASSWORD },
  ]) {
    const { client, calls } = makeFakeClient();
    const { logger } = makeLogger();

    await assert.rejects(
      () => provisionSeedOwner(client, env, logger),
      /ne crée ni ne modifie aucun compte OWNER/,
      `refus attendu pour ${JSON.stringify(Object.keys(env))} avec OWNER_PASSWORD=${JSON.stringify(env.OWNER_PASSWORD)}`,
    );
    assert.equal(calls.findFirst.length, 0);
    assert.equal(calls.findUnique.length, 0);
    assert.equal(calls.create.length, 0, "aucune création OWNER par le seed");
    assert.equal(calls.upsert.length, 0, "aucun upsert OWNER par le seed");
  }
});

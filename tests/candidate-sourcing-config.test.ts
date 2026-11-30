import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { runWithTestSession } from "../auth";
import { getConfiguredSourcesAsync, hasExplicitConfiguredSources } from "../lib/sourcing/global";
import { POST as saveCandidateSourceConfig } from "../app/api/owner/sourcing/config/route";

const SETTING_KEY = "sourcing:candidate_sources";
const ENV_KEY = "RP_GLOBAL_CANDIDATE_SOURCES";
const JOB_SETTING_KEY = "sourcing:job_sources";
const JOB_ENV_KEY = "RP_GLOBAL_JOB_SOURCES";

function sourceConfigRequest(sources: string[], sourceType: "CANDIDATE" | "JOB" = "CANDIDATE") {
  return new Request("http://localhost/api/owner/sourcing/config", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sourceType, sources }),
  });
}

async function restoreCandidateSourcesSetting(original: { value: unknown } | null) {
  if (original) {
    await prisma.systemSetting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: original.value as never },
      update: { value: original.value as never },
    });
  } else {
    await prisma.systemSetting.deleteMany({ where: { key: SETTING_KEY } });
  }
}

async function restoreJobSourcesSetting(original: { value: unknown } | null) {
  if (original) {
    await prisma.systemSetting.upsert({
      where: { key: JOB_SETTING_KEY },
      create: { key: JOB_SETTING_KEY, value: original.value as never },
      update: { value: original.value as never },
    });
  } else {
    await prisma.systemSetting.deleteMany({ where: { key: JOB_SETTING_KEY } });
  }
}

test("database candidate sources override default fallbacks, explicit environment sources override the database, and an empty saved list is respected", { skip: !process.env.DATABASE_URL }, async () => {
  const originalEnv = process.env[ENV_KEY];
  const originalSetting = await prisma.systemSetting.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const databaseSources = ["https://candidates-db.example.com/feed.json"];
  const environmentSources = ["https://candidates-env.example.com/api/candidates"];

  try {
    delete process.env[ENV_KEY];
    await prisma.systemSetting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: databaseSources },
      update: { value: databaseSources },
    });

    assert.deepEqual(await getConfiguredSourcesAsync(ENV_KEY), databaseSources);
    assert.equal(hasExplicitConfiguredSources(ENV_KEY), false);

    process.env[ENV_KEY] = JSON.stringify(environmentSources);
    assert.equal(hasExplicitConfiguredSources(ENV_KEY), true);
    assert.deepEqual(await getConfiguredSourcesAsync(ENV_KEY), environmentSources);

    delete process.env[ENV_KEY];
    await prisma.systemSetting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: [] },
      update: { value: [] },
    });
    assert.deepEqual(await getConfiguredSourcesAsync(ENV_KEY), []);
  } finally {
    await restoreCandidateSourcesSetting(originalSetting);
    if (originalEnv === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = originalEnv;
  }
});

test("OWNER cannot save database sources while explicit environment sources control the effective list", async () => {
  const originalEnv = process.env[ENV_KEY];
  process.env[ENV_KEY] = JSON.stringify(["https://candidates-env.example.com/api/candidates"]);

  try {
    const response = await runWithTestSession(
      { user: { id: "candidate-source-env-lock-owner", role: "OWNER" } },
      () => saveCandidateSourceConfig(sourceConfigRequest(["https://ignored-db.example.com/feed.json"])),
    );
    assert.equal(response.status, 409);
    const payload = await response.json();
    assert.match(payload.error, /RP_GLOBAL_CANDIDATE_SOURCES/);
  } finally {
    if (originalEnv === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = originalEnv;
  }
});

test("source configuration audit records hostnames without storing source paths or query credentials", { skip: !process.env.DATABASE_URL }, async () => {
  const originalEnv = process.env[ENV_KEY];
  const originalSetting = await prisma.systemSetting.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const actorUserId = "candidate-source-config-audit-test-owner";
  const tokenizedUrl = "https://example.com/private-candidate-feed?access_token=source-config-test-secret";

  try {
    delete process.env[ENV_KEY];
    const response = await runWithTestSession(
      { user: { id: actorUserId, role: "OWNER" } },
      () => saveCandidateSourceConfig(sourceConfigRequest([tokenizedUrl])),
    );
    assert.equal(response.status, 200);

    const stored = await prisma.systemSetting.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
    assert.deepEqual(stored?.value, [tokenizedUrl]);

    const audit = await prisma.auditLog.findFirst({
      where: { actorUserId, action: "UPDATE_CANDIDATE_SOURCING_CONFIG" },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    assert.ok(audit, "Source configuration changes must be audited");
    const details = audit.details as Record<string, unknown>;
    assert.equal(details.sourcesCount, 1);
    assert.deepEqual(details.sourceHosts, ["example.com"]);
    assert.doesNotMatch(JSON.stringify(details), /source-config-test-secret|access_token|private-candidate-feed/);
  } finally {
    await prisma.auditLog.deleteMany({ where: { actorUserId, action: "UPDATE_CANDIDATE_SOURCING_CONFIG" } });
    await restoreCandidateSourcesSetting(originalSetting);
    if (originalEnv === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = originalEnv;
  }
});


test("database job sources override defaults, explicit environment sources override the database, and an empty saved list disables job sources", { skip: !process.env.DATABASE_URL }, async () => {
  const originalEnv = process.env[JOB_ENV_KEY];
  const originalSetting = await prisma.systemSetting.findUnique({ where: { key: JOB_SETTING_KEY }, select: { value: true } });
  const databaseSources = ["https://jobs-db.example.com/feed.json"];
  const environmentSources = ["https://jobs-env.example.com/api/jobs"];
  try {
    delete process.env[JOB_ENV_KEY];
    await prisma.systemSetting.upsert({ where: { key: JOB_SETTING_KEY }, create: { key: JOB_SETTING_KEY, value: databaseSources }, update: { value: databaseSources } });
    assert.deepEqual(await getConfiguredSourcesAsync(JOB_ENV_KEY), databaseSources);
    assert.equal(hasExplicitConfiguredSources(JOB_ENV_KEY), false);
    process.env[JOB_ENV_KEY] = JSON.stringify(environmentSources);
    assert.equal(hasExplicitConfiguredSources(JOB_ENV_KEY), true);
    assert.deepEqual(await getConfiguredSourcesAsync(JOB_ENV_KEY), environmentSources);
    delete process.env[JOB_ENV_KEY];
    await prisma.systemSetting.upsert({ where: { key: JOB_SETTING_KEY }, create: { key: JOB_SETTING_KEY, value: [] }, update: { value: [] } });
    assert.deepEqual(await getConfiguredSourcesAsync(JOB_ENV_KEY), []);
  } finally {
    await restoreJobSourcesSetting(originalSetting);
    if (originalEnv === undefined) delete process.env[JOB_ENV_KEY];
    else process.env[JOB_ENV_KEY] = originalEnv;
  }
});

test("OWNER cannot save database job sources while RP_GLOBAL_JOB_SOURCES controls the effective list", async () => {
  const originalEnv = process.env[JOB_ENV_KEY];
  process.env[JOB_ENV_KEY] = JSON.stringify(["https://jobs-env.example.com/api/jobs"]);
  try {
    const response = await runWithTestSession(
      { user: { id: "job-source-env-lock-owner", role: "OWNER" } },
      () => saveCandidateSourceConfig(sourceConfigRequest(["https://ignored-db.example.com/feed.json"], "JOB")),
    );
    assert.equal(response.status, 409);
    const payload = await response.json();
    assert.match(payload.error, /RP_GLOBAL_JOB_SOURCES/);
  } finally {
    if (originalEnv === undefined) delete process.env[JOB_ENV_KEY];
    else process.env[JOB_ENV_KEY] = originalEnv;
  }
});

test("job source configuration audit records hostnames without storing source paths or query credentials", { skip: !process.env.DATABASE_URL }, async () => {
  const originalEnv = process.env[JOB_ENV_KEY];
  const originalSetting = await prisma.systemSetting.findUnique({ where: { key: JOB_SETTING_KEY }, select: { value: true } });
  const actorUserId = "job-source-config-audit-test-owner";
  const tokenizedUrl = "https://example.com/private-job-feed?access_token=job-source-config-test-secret";
  try {
    delete process.env[JOB_ENV_KEY];
    const response = await runWithTestSession(
      { user: { id: actorUserId, role: "OWNER" } },
      () => saveCandidateSourceConfig(sourceConfigRequest([tokenizedUrl], "JOB")),
    );
    assert.equal(response.status, 200);
    const stored = await prisma.systemSetting.findUnique({ where: { key: JOB_SETTING_KEY }, select: { value: true } });
    assert.deepEqual(stored?.value, [tokenizedUrl]);
    const audit = await prisma.auditLog.findFirst({
      where: { actorUserId, action: "UPDATE_JOB_SOURCING_CONFIG" },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    assert.ok(audit, "Job source configuration changes must be audited");
    const details = audit.details as Record<string, unknown>;
    assert.equal(details.sourceType, "JOB");
    assert.equal(details.sourcesCount, 1);
    assert.deepEqual(details.sourceHosts, ["example.com"]);
    assert.doesNotMatch(JSON.stringify(details), /job-source-config-test-secret|access_token|private-job-feed/);
  } finally {
    await prisma.auditLog.deleteMany({ where: { actorUserId, action: "UPDATE_JOB_SOURCING_CONFIG" } });
    await restoreJobSourcesSetting(originalSetting);
    if (originalEnv === undefined) delete process.env[JOB_ENV_KEY];
    else process.env[JOB_ENV_KEY] = originalEnv;
  }
});

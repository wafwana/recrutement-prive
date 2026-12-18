import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  effectiveNotificationPreferences,
  handleGetPreferences,
  handleGetRgpdRequests,
  handlePatchPreferences,
  handlePostRgpdRequest,
  maskEmail,
  parseNotificationPreferenceUpdate,
  parseRgpdRequest,
  type AccountSettingsStore,
} from "../lib/account/settings";
import type { NotificationPreferences } from "../lib/notifications/service";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

/** Double en mémoire : aucune méthode de suppression n'existe, par construction. */
function fakeStore() {
  const prefs = new Map<string, NotificationPreferences>();
  const audits: Array<Record<string, unknown>> = [];
  const rgpd: Array<{ id: string; userId: string; action: string; createdAt: Date }> = [];
  const store: AccountSettingsStore = {
    async getPreferences(userId) {
      return { ...(prefs.get(userId) ?? {}) };
    },
    async setPreference(userId, category, enabled) {
      const next = { ...(prefs.get(userId) ?? {}), [category]: enabled };
      prefs.set(userId, next);
      return { ...next };
    },
    async recordAudit(entry) {
      audits.push({ ...entry });
    },
    async findRecentRgpdRequest(userId, type, since) {
      const action = type === "export" ? "RGPD_EXPORT_REQUESTED" : "RGPD_DELETION_REQUESTED";
      const found = rgpd.find(
        (row) => row.userId === userId && row.action === action && row.createdAt >= since,
      );
      return found ? { id: found.id, createdAt: found.createdAt } : null;
    },
    async createRgpdRequest(entry) {
      const row = {
        id: `audit-${rgpd.length + 1}`,
        userId: entry.userId,
        action: entry.type === "export" ? "RGPD_EXPORT_REQUESTED" : "RGPD_DELETION_REQUESTED",
        createdAt: new Date(),
      };
      rgpd.push(row);
      audits.push({ action: row.action, actorUserId: entry.userId });
      return { id: row.id, createdAt: row.createdAt };
    },
    async listRgpdRequests(userId) {
      return rgpd
        .filter((row) => row.userId === userId)
        .map(({ id, action, createdAt }) => ({ id, action, createdAt }));
    },
  };
  return { store, prefs, audits, rgpd };
}

const candidate = { userId: "cand-1", role: "CANDIDAT" as const };
const enterprise = { userId: "ent-1", role: "ENTREPRISE" as const };

test("validation liste fermée : catégorie invalide, inscription et userId rejetés", () => {
  assert.equal(parseNotificationPreferenceUpdate({ matching: false }).ok, true);
  assert.equal(parseNotificationPreferenceUpdate({ inconnu: true }).ok, false);
  assert.equal(parseNotificationPreferenceUpdate({ inscription: false }).ok, false);
  // Un identifiant visant un autre compte n'est jamais accepté.
  assert.equal(parseNotificationPreferenceUpdate({ userId: "autre", matching: false }).ok, false);
  assert.equal(parseNotificationPreferenceUpdate({ matching: "non" }).ok, false);
  assert.equal(parseNotificationPreferenceUpdate({}).ok, false);
  assert.equal(parseNotificationPreferenceUpdate(null).ok, false);
  assert.equal(parseNotificationPreferenceUpdate([{ matching: false }]).ok, false);
});

test("préférences effectives : défaut activé, inscription toujours active", () => {
  const effective = effectiveNotificationPreferences({ matching: false, inscription: false });
  assert.equal(effective.matching, false);
  assert.equal(effective.inscription, true);
  assert.equal(effective.message, true);
});

test("lecture/écriture propriétaire uniquement, auditée", async () => {
  const { store, prefs, audits } = fakeStore();
  const initial = await handleGetPreferences(candidate, store);
  assert.equal(initial.status, 200);
  assert.equal((initial.body.preferences as Record<string, boolean>).matching, true);

  const patched = await handlePatchPreferences(candidate, { matching: false, message: false }, store);
  assert.equal(patched.status, 200);
  assert.equal((patched.body.preferences as Record<string, boolean>).matching, false);
  assert.deepEqual(prefs.get("cand-1"), { matching: false, message: false });
  assert.equal(prefs.has("ent-1"), false);
  assert.equal(audits.length, 1);
  assert.equal(audits[0]?.action, "NOTIFICATION_PREFERENCES_UPDATED");
  assert.equal(audits[0]?.actorUserId, "cand-1");

  // L'entreprise lit ses propres préférences, pas celles du candidat.
  const other = await handleGetPreferences(enterprise, store);
  assert.equal((other.body.preferences as Record<string, boolean>).matching, true);
});

test("autre utilisateur / non authentifié / catégorie invalide : refus fail-closed", async () => {
  const { store, prefs } = fakeStore();
  assert.equal((await handleGetPreferences(null, store)).status, 401);
  assert.equal((await handlePatchPreferences(null, { matching: false }, store)).status, 401);
  const forged = await handlePatchPreferences(
    candidate,
    { userId: "ent-1", matching: false },
    store,
  );
  assert.equal(forged.status, 400);
  assert.equal(prefs.size, 0, "aucune écriture ne doit avoir lieu");
  assert.equal((await handlePatchPreferences(candidate, { spam: true }, store)).status, 400);
  assert.equal(prefs.size, 0);
});

test("demande RGPD : confirmation exigée, tracée, dédupliquée, sans suppression", async () => {
  const { store, audits, rgpd } = fakeStore();
  assert.equal(parseRgpdRequest({ type: "suppression", confirmation: true }).ok, true);
  assert.equal(parseRgpdRequest({ type: "suppression" }).ok, false);
  assert.equal(parseRgpdRequest({ type: "tout-effacer", confirmation: true }).ok, false);
  assert.equal(parseRgpdRequest({ type: "export", confirmation: true, userId: "x" }).ok, false);
  assert.equal(
    parseRgpdRequest({ type: "export", confirmation: true, reason: "x".repeat(501) }).ok,
    false,
  );

  assert.equal(
    (await handlePostRgpdRequest(candidate, { type: "suppression" }, store)).status,
    400,
  );
  assert.equal(rgpd.length, 0);

  const created = await handlePostRgpdRequest(
    candidate,
    { type: "suppression", confirmation: true, reason: "Je quitte la plateforme." },
    store,
  );
  assert.equal(created.status, 201);
  assert.match(String(created.body.message), /Aucune donnée n'est supprimée automatiquement/);
  assert.equal(rgpd.length, 1);
  assert.equal(audits[0]?.action, "RGPD_DELETION_REQUESTED");

  const duplicate = await handlePostRgpdRequest(
    candidate,
    { type: "suppression", confirmation: true },
    store,
  );
  assert.equal(duplicate.status, 200);
  assert.equal(
    (duplicate.body.request as { alreadyRecorded: boolean }).alreadyRecorded,
    true,
  );
  assert.equal(rgpd.length, 1, "pas de doublon dans la fenêtre de déduplication");

  const listed = await handleGetRgpdRequests(candidate, store);
  assert.equal((listed.body.requests as unknown[]).length, 1);
  const otherList = await handleGetRgpdRequests(enterprise, store);
  assert.equal((otherList.body.requests as unknown[]).length, 0);
  assert.equal((await handlePostRgpdRequest(null, { type: "export", confirmation: true }, store)).status, 401);
});

test("masquage email partiel", () => {
  assert.equal(maskEmail("marie.dupont@example.fr"), "m•••@example.fr");
  assert.equal(maskEmail("invalide"), "adresse masquée");
});

test("routes et page : session serveur, rôles fermés, aucune suppression automatique", () => {
  const prefsRoute = read("app/api/compte/preferences-notifications/route.ts");
  const rgpdRoute = read("app/api/compte/demandes-rgpd/route.ts");
  const store = read("lib/account/settings-store.ts");
  const page = read("app/espace/parametres/page.tsx");
  const client = read("app/espace/parametres/ParametresClient.tsx");
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");

  for (const source of [prefsRoute, rgpdRoute]) {
    assert.ok(source.includes("getAccountSession()"));
    assert.ok(!source.includes("searchParams"), "aucun identifiant client accepté");
  }
  assert.ok(store.includes('user.status !== "ACTIVE"'));
  assert.ok(store.includes("getNotificationPreferences"));
  assert.ok(store.includes("setNotificationPreference"));
  assert.ok(store.includes("ownerNotification.create"), "traitement humain notifié à l'OWNER");
  assert.ok(store.includes("HUMAN_REVIEW_REQUIRED"));
  // Aucune suppression de compte/données dans tout le lot.
  for (const source of [prefsRoute, rgpdRoute, store, page, client]) {
    assert.doesNotMatch(source, /\.delete\(|deleteMany|user\.delete/);
  }
  assert.ok(page.includes("isAccountSettingsRole"));
  assert.ok(page.includes("maskEmail(user.email)"));
  assert.ok(page.includes("/politique-confidentialite"));
  assert.ok(page.includes("/mentions-legales"));
  assert.ok(page.includes("/mot-de-passe-oublie"));
  assert.ok(client.includes('role="switch"'));
  assert.ok(client.includes("aria-live"));
  assert.equal(nav.split('href: "/espace/parametres"').length - 1, 2, "candidat + entreprise");
});

// Intégration base réelle (CI) : les mêmes handlers via les routes HTTP et
// le store Prisma, avec sessions de test. Sautée sans DATABASE_URL.
test(
  "intégration DB : préférences propriétaire, refus autre rôle, RGPD tracée sans suppression",
  { skip: !process.env.DATABASE_URL },
  async () => {
    const { prisma } = await import("../lib/prisma");
    const { runWithTestSession } = await import("../auth");
    const prefsRoute = await import("../app/api/compte/preferences-notifications/route");
    const rgpdRoute = await import("../app/api/compte/demandes-rgpd/route");
    const suffix = randomUUID();
    const created: string[] = [];
    try {
      const cand = await prisma.user.create({
        data: {
          name: "Paramètres Test",
          email: `parametres-cand-${suffix}@example.test`,
          passwordHash: "test-only-hash",
          role: "CANDIDAT",
        },
      });
      created.push(cand.id);
      const admin = await prisma.user.create({
        data: {
          name: "Paramètres Admin",
          email: `parametres-admin-${suffix}@example.test`,
          passwordHash: "test-only-hash",
          role: "ADMIN",
        },
      });
      created.push(admin.id);
      const candSession = { user: { id: cand.id, role: "CANDIDAT" } };
      const adminSession = { user: { id: admin.id, role: "ADMIN" } };

      const patch = (body: unknown) =>
        new Request("http://localhost/api/compte/preferences-notifications", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });

      const okRes = await runWithTestSession(candSession, () =>
        prefsRoute.PATCH(patch({ matching: false })),
      );
      assert.equal(okRes.status, 200);
      const getRes = await runWithTestSession(candSession, () => prefsRoute.GET());
      const getBody = (await getRes.json()) as { preferences: Record<string, boolean> };
      assert.equal(getBody.preferences.matching, false);
      assert.equal(getBody.preferences.inscription, true);

      const invalidRes = await runWithTestSession(candSession, () =>
        prefsRoute.PATCH(patch({ categorieInconnue: true })),
      );
      assert.equal(invalidRes.status, 400);
      const forgedRes = await runWithTestSession(candSession, () =>
        prefsRoute.PATCH(patch({ userId: admin.id, matching: true })),
      );
      assert.equal(forgedRes.status, 400);
      // Un ADMIN n'a pas accès aux paramètres candidat/entreprise.
      const adminRes = await runWithTestSession(adminSession, () => prefsRoute.GET());
      assert.equal(adminRes.status, 401);

      const rgpdRes = await runWithTestSession(candSession, () =>
        rgpdRoute.POST(
          new Request("http://localhost/api/compte/demandes-rgpd", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ type: "suppression", confirmation: true }),
          }),
        ),
      );
      assert.equal(rgpdRes.status, 201);
      // Le compte existe toujours : aucune suppression automatique.
      const stillThere = await prisma.user.findUnique({ where: { id: cand.id }, select: { id: true, status: true } });
      assert.ok(stillThere);
      assert.equal(stillThere.status, "ACTIVE");
      const audit = await prisma.auditLog.findFirst({
        where: { actorUserId: cand.id, action: "RGPD_DELETION_REQUESTED" },
        select: { id: true },
      });
      assert.ok(audit, "demande tracée dans l'audit");
      const ownerNotice = await prisma.ownerNotification.findFirst({
        where: { message: { contains: audit.id } },
        select: { id: true },
      });
      assert.ok(ownerNotice, "traitement humain notifié");
    } finally {
      // Nettoyage du test uniquement (données créées par ce test).
      await prisma.auditLog.deleteMany({ where: { actorUserId: { in: created } } });
      await prisma.systemSetting.deleteMany({
        where: { key: { in: created.map((id) => `notifications:prefs:${id}`) } },
      });
      await prisma.user.deleteMany({ where: { id: { in: created } } });
    }
  },
);

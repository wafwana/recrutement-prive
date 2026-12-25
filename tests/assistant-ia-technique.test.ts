import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ASSISTANT_IA_ALLOWED_PERMISSIONS,
  ASSISTANT_IA_EMAIL,
  ASSISTANT_IA_FORBIDDEN_PERMISSIONS,
  ASSISTANT_IA_ROLE,
  canAssignAssistantIa,
  isAssistantIaAllowedPermission,
  isAssistantIaRole,
} from "../lib/auth/assistant-ia";
import { PERMISSIONS } from "../lib/auth/permissions";

const read = (path: string) => readFileSync(path, "utf8");

test("role distinct, jamais OWNER ni ADMIN", () => {
  assert.equal(ASSISTANT_IA_ROLE, "ASSISTANT_IA_TECHNIQUE");
  assert.equal(isAssistantIaRole("OWNER"), false);
  assert.equal(isAssistantIaRole("ADMIN"), false);
  assert.equal(ASSISTANT_IA_EMAIL, "assistant@recrutement-prive.com");
});

test("permissions autorisees et interdites disjointes et connues", () => {
  for (const p of ASSISTANT_IA_ALLOWED_PERMISSIONS) {
    assert.ok((PERMISSIONS as readonly string[]).includes(p), p);
    assert.equal(isAssistantIaAllowedPermission(p), true);
  }
  for (const p of ASSISTANT_IA_FORBIDDEN_PERMISSIONS) {
    assert.ok((PERMISSIONS as readonly string[]).includes(p), p);
    assert.equal(isAssistantIaAllowedPermission(p), false, p);
  }
  // Finance, tarifs, facturation, parametres, contacts securises : interdits.
  for (const p of ["PRE_COMPTABILITE", "PRESTATIONS_TARIFS", "FACTURATION", "PLATFORM_SETTINGS", "SECURE_CONTACTS_AUTHORIZE", "BUSINESS_FINANCE_VIEW"]) {
    assert.equal(isAssistantIaAllowedPermission(p), false, p);
  }
});

test("attribution uniquement depuis candidat ou meme role", () => {
  assert.equal(canAssignAssistantIa("CANDIDAT"), true);
  assert.equal(canAssignAssistantIa("ASSISTANT_IA_TECHNIQUE"), true);
  for (const role of ["OWNER", "ADMIN", "CONSULTANT", "ENTREPRISE", null, undefined]) {
    assert.equal(canAssignAssistantIa(role), false, String(role));
  }
});

test("enum prisma et migration additive fail-closed", () => {
  assert.match(read("prisma/schema.prisma"), /ASSISTANT_IA_TECHNIQUE/);
  const migration = read("prisma/migrations/20261225221500_assistant_ia_technique_role/migration.sql");
  assert.match(migration, /ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ASSISTANT_IA_TECHNIQUE'/);
  assert.doesNotMatch(migration, /UPDATE|DELETE|DROP/i);
});

test("plafond permissions, arret connexion, API OWNER audit", () => {
  assert.match(read("lib/auth/permissions.ts"), /isAssistantIaRole\(role\) && !isAssistantIaAllowedPermission/);
  assert.match(read("lib/auth-credentials.ts"), /ASSISTANT_IA_TECHNIQUE" && user\.status !== "ACTIVE"/);
  const route = read("app/api/owner/assistant-ia/route.ts");
  assert.match(route, /owner\.role !== "OWNER"/);
  assert.match(route, /ASSISTANT_IA_ASSIGN/);
  assert.match(route, /SUSPENDED/);
  assert.match(route, /auditLog\.create/);
  assert.match(route, /status: 503/);
  const page = read("app/espace/assistant-ia/page.tsx");
  assert.match(page, /user\.role !== ASSISTANT_IA_ROLE \|\| user\.status !== "ACTIVE"/);
  assert.match(page, /ASSISTANT_IA_VIEW_WORKSPACE/);
});

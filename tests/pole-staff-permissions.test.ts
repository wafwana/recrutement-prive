import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PERMISSIONS, POLE_PERMISSION_GROUPS } from "../lib/auth/permissions";
import { canStaffAccessPole, staffAssistantPoles, staffPoleAccess, visiblePoles } from "../lib/auth/pole-staff";
import { getWorkspaceAssistantActions, getWorkspaceAssistantTopic } from "../lib/ai/workspace-assistant";

test("catalogue Pôles 2, 3 et 4 dans les permissions attribuables par l'OWNER", () => {
  for (const group of Object.values(POLE_PERMISSION_GROUPS)) {
    assert.ok(group.length >= 4);
    for (const permission of group) assert.ok((PERMISSIONS as readonly string[]).includes(permission));
  }
});

test("aucun droit par défaut : ADMIN/consultant sans permission refusés partout", () => {
  for (const role of ["ADMIN", "CONSULTANT"]) {
    assert.equal(canStaffAccessPole(role, [], "TECH_SOLUTIONS_MANAGE"), false);
    assert.equal(canStaffAccessPole(role, [], "TRAINING_REQUESTS_MANAGE"), false);
    assert.equal(canStaffAccessPole(role, [], "BUSINESS_OPPORTUNITIES_VIEW"), false);
    assert.deepEqual(staffAssistantPoles(role, []), []);
  }
  assert.equal(canStaffAccessPole("ENTREPRISE", ["BUSINESS_OPPORTUNITIES_VIEW"], "BUSINESS_OPPORTUNITIES_VIEW"), false);
  assert.equal(canStaffAccessPole("CANDIDAT", ["TRAINING_REQUESTS_MANAGE"], "TRAINING_REQUESTS_MANAGE"), false);
  assert.equal(canStaffAccessPole("OWNER", [], "BUSINESS_FINANCE_VIEW"), true);
});

test("accès limité aux permissions autorisées, par pôle", () => {
  const access = staffPoleAccess("CONSULTANT", ["TRAINING_MATCHING_VIEW"]);
  assert.deepEqual(access.pole3, ["TRAINING_MATCHING_VIEW"]);
  assert.deepEqual(access.pole2, []);
  assert.deepEqual(access.pole4, []);
  assert.deepEqual(staffAssistantPoles("ADMIN", ["BUSINESS_NETWORK_MANAGE"]), ["pole4"]);
});

test("assistant générique staff : Pôles 3 et 4 seulement si permission, jamais Ines", () => {
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "formation ia", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "formation ia", ["TRAINING_REQUESTS_MANAGE"]), "staff_training");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "apport d'affaires", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "apport d'affaires", ["BUSINESS_OPPORTUNITIES_VIEW"]), "staff_business");
  assert.deepEqual(getWorkspaceAssistantActions("ADMIN", "staff_business", []), []);
  assert.equal(getWorkspaceAssistantActions("ADMIN", "staff_business", ["BUSINESS_OPPORTUNITIES_VIEW"])[0]?.href, "/espace/staff/poles");
  const assistant = readFileSync(new URL("../lib/ai/workspace-assistant.ts", import.meta.url), "utf8");
  assert.doesNotMatch(assistant, /Ines/);
});

test("matrice OWNER étiquette les permissions Pôles 2, 3 et 4", () => {
  const page = readFileSync(new URL("../app/owner/permissions/page.tsx", import.meta.url), "utf8");
  for (const label of ["Pôle 2 —", "Pôle 3 —", "Pôle 4 —"]) assert.match(page, new RegExp(label));
  const hub = readFileSync(new URL("../app/espace/staff/poles/page.tsx", import.meta.url), "utf8");
  assert.match(hub, /isPoleStaffRole/);
  assert.match(hub, /assistant générique/);
  assert.doesNotMatch(hub, /InesAssistant/);
});

test("cloisonnement strict : autorisé Pôle 2 uniquement, Pôles 3 et 4 invisibles et refusés", () => {
  const permissions = ["TECH_SOLUTIONS_MANAGE"] as const;
  assert.deepEqual(visiblePoles("ADMIN", [...permissions]), ["pole2"]);
  assert.deepEqual(visiblePoles("CONSULTANT", [...permissions]), ["pole2"]);
  assert.equal(canStaffAccessPole("ADMIN", [...permissions], "TRAINING_REQUESTS_MANAGE"), false);
  assert.equal(canStaffAccessPole("ADMIN", [...permissions], "BUSINESS_OPPORTUNITIES_VIEW"), false);
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "formation ia", [...permissions]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "apport d'affaires", [...permissions]), "feature_unavailable");
  assert.deepEqual(visiblePoles("ADMIN", []), []);
  assert.deepEqual(visiblePoles("ENTREPRISE", [...permissions]), []);
});

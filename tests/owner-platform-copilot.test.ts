import assert from "node:assert/strict";
import test from "node:test";
import { getOwnerCopilotResult } from "../lib/ai/owner-platform-copilot";

test("OWNER can request a platform diagnosis", () => {
  const result = getOwnerCopilotResult("OWNER", "Fais un diagnostic de l'état de la plateforme");
  assert.equal(result?.intent, "platform_diagnosis");
  assert.match(result?.answer ?? "", /cause racine|diagnostic/i);
  assert.ok((result?.nextSteps.length ?? 0) >= 3);
});

test("OWNER can request an error correction workflow", () => {
  const result = getOwnerCopilotResult("OWNER", "Corrige cette erreur de connexion");
  assert.equal(result?.intent, "error_correction");
  assert.match(result?.answer ?? "", /branche dédiée/i);
  assert.match(result?.answer ?? "", /OWNER Gate/i);
});

test("OWNER can request a new feature integrated into the existing platform", () => {
  const result = getOwnerCopilotResult("OWNER", "Je veux ajouter une fonctionnalité de calendrier");
  assert.equal(result?.intent, "feature_evolution");
  assert.match(result?.answer ?? "", /permissions/i);
  assert.match(result?.answer ?? "", /non-régression/i);
});

test("OWNER release workflow keeps merge and production behind explicit approval", () => {
  const result = getOwnerCopilotResult("OWNER", "Prépare le déploiement en production");
  assert.equal(result?.intent, "release_readiness");
  assert.match(result?.answer ?? "", /autorisation explicite/i);
});

test("non-OWNER roles cannot access the platform operations copilot", () => {
  for (const role of ["ADMIN", "CONSULTANT", "ENTREPRISE", "CANDIDAT"] as const) {
    assert.equal(getOwnerCopilotResult(role, "Corrige cette erreur"), null);
  }
});

test("unrelated OWNER messages stay on the existing assistant path", () => {
  assert.equal(getOwnerCopilotResult("OWNER", "Bonjour"), null);
});

test("OWNER can request platform-wide administration support without changing OWNER identity", () => {
  const result = getOwnerCopilotResult("OWNER", "Aide-moi à gérer les utilisateurs et les modules de la plateforme");
  assert.equal(result?.intent, "platform_management");
  assert.match(result?.answer ?? "", /ne modifierai jamais le compte OWNER/i);
  assert.ok((result?.nextSteps.length ?? 0) >= 3);
});

test("OWNER can request profitability analysis while keeping financial records read-only", () => {
  const result = getOwnerCopilotResult("OWNER", "Analyse la rentabilité et le chiffre d'affaires");
  assert.equal(result?.intent, "business_performance");
  assert.match(result?.answer ?? "", /Aucune donnée financière ne sera modifiée/i);
  assert.match(result?.answer ?? "", /brouillons/i);
});

test("platform management and financial analysis remain OWNER-only", () => {
  for (const role of ["ADMIN", "CONSULTANT", "ENTREPRISE", "CANDIDAT"] as const) {
    assert.equal(getOwnerCopilotResult(role, "Aide-moi à gérer la plateforme"), null);
    assert.equal(getOwnerCopilotResult(role, "Analyse la rentabilité"), null);
  }
});

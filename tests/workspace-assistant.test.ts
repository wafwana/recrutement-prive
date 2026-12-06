import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWorkspaceAssistantRequest,
  getWorkspaceAssistantActions,
  getWorkspaceAssistantFallback,
  getWorkspaceAssistantTopic,
  normalizeWorkspaceAssistantAnswer,
} from "../lib/ai/workspace-assistant";
import { evaluatePrivacyGuardrails } from "../lib/ai/privacy";
import { getTranslation } from "../lib/i18n/dictionaries";
import { SUPPORTED_LOCALES } from "../lib/i18n/config";

test("OWNER candidate-directory requests return the direct directory shortcut", () => {
  const prompt = "Candidats / Répertoire candidats, trouve moi le dossier";

  assert.equal(getWorkspaceAssistantTopic("OWNER", prompt), "candidate_directory");
  assert.deepEqual(getWorkspaceAssistantActions("OWNER", "candidate_directory"), [
    { labelKey: "ws_owner_candidates", href: "/espace/owner/candidats" },
  ]);
  assert.match(
    getWorkspaceAssistantFallback("fr", "candidate_directory").answer,
    /répertoire des candidats.*dossier intelligent/i,
  );
  assert.equal(getWorkspaceAssistantTopic("ADMIN", prompt, []), "workspace_navigation");
});

test("assistant topic classification respects the authenticated role and ADMIN permissions", () => {
  assert.equal(getWorkspaceAssistantTopic("CANDIDAT", "Pouvez-vous m'aider avec mon CV ?", []), "career_profile");
  assert.equal(getWorkspaceAssistantTopic("ENTREPRISE", "Je dois recruter pour un poste", []), "recruiting_support");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Comment préparer une facture ?", []), "workspace_navigation");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Comment préparer une facture ?", ["FACTURATION"]), "financial_process");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Comment organiser le sourcing ?", []), "workspace_navigation");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Comment organiser le sourcing ?", ["SOURCING"]), "sourcing_strategy");
});

test("assistant navigation links stay inside each role's authorized workspace", () => {
  const adminActions = getWorkspaceAssistantActions("ADMIN", "financial_process", []);
  assert.ok(adminActions.every((action) => action.href.startsWith("/espace/admin")));
  assert.equal(adminActions.some((action) => action.href.includes("/owner/")), false);
  assert.equal(
    getWorkspaceAssistantActions("ADMIN", "workspace_navigation", ["PARTNERS_MANAGE"])
      .some((action) => action.href === "/espace/admin/partenaires"),
    true,
  );
  assert.ok(
    getWorkspaceAssistantActions("CANDIDAT", "career_profile", [])
      .every((action) => action.href.startsWith("/espace/candidat")),
  );
});

test("Gemini request contains only fixed topic fields and never the free-form user message", () => {
  const privateMessage = "Mon CV chez Société Exemple, contactez moi à jean@example.fr au +33612345678";
  const request = buildWorkspaceAssistantRequest("career_profile", "fr");
  const serialized = JSON.stringify(request);

  assert.equal(serialized.includes(privateMessage), false);
  assert.equal(serialized.includes("jean@example.fr"), false);
  assert.equal(serialized.includes("Société Exemple"), false);
  assert.equal(request.geminiAllowedFields.missionType, "career_profile");
  const guardrail = evaluatePrivacyGuardrails(
    "gemini",
    request.context,
    request.userPrompt,
    false,
    request.geminiAllowedFields,
  );
  assert.equal(guardrail.allowed, true);
  if (guardrail.allowed) {
    assert.equal(guardrail.sanitizedPrompt?.includes(privateMessage), false);
  }
});

test("assistant rejects generated answers that introduce unsupported prices", () => {
  assert.equal(normalizeWorkspaceAssistantAnswer({ answer: "Le tarif est 99 €.", questions: [] }), null);
  assert.deepEqual(
    normalizeWorkspaceAssistantAnswer({ answer: "Voici une démarche générale à suivre.", questions: ["Quel est votre objectif ?", 12] }),
    { answer: "Voici une démarche générale à suivre.", questions: ["Quel est votre objectif ?"] },
  );
});

test("local assistant fallback stays available without Gemini", () => {
  const fallback = getWorkspaceAssistantFallback("fr", "financial_process");
  assert.match(fallback.answer, /sans consulter/i);
  assert.equal(fallback.questions.length, 1);
});

test("assistant controls and role labels are translated in every supported locale", () => {
  for (const locale of SUPPORTED_LOCALES) {
    for (const key of ["assistant_open", "assistant_send", "assistant_privacy", "assistant_role_candidat", "assistant_action_candidate_profile"]) {
      assert.notEqual(getTranslation(locale, key), key, `${locale} is missing ${key}`);
    }
  }
});

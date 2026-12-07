import assert from "node:assert/strict";
import test from "node:test";
import { getGuidedWorkspaceAnswer } from "../lib/ai/workspace-guided-workflows";
import { getWorkspaceAssistantFallback, getWorkspaceAssistantTopic } from "../lib/ai/workspace-assistant";

test("OWNER receives a practical offer-creation workflow", () => {
  const message = "Aide-moi à créer une offre";
  const topic = getWorkspaceAssistantTopic("OWNER", message);
  const answer = getGuidedWorkspaceAnswer("OWNER", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /compétences indispensables/i);
  assert.equal(answer.questions.length, 3);
});

test("sourcing guidance reminds users that detected profiles have not necessarily consented", () => {
  const message = "Comment lancer le sourcing ?";
  const topic = getWorkspaceAssistantTopic("OWNER", message);
  const answer = getGuidedWorkspaceAnswer("OWNER", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /pas automatiquement un candidat ayant consenti/i);
});

test("candidate guidance stays within candidate role and protects sensitive information", () => {
  const message = "Comment améliorer mon CV ?";
  const topic = getWorkspaceAssistantTopic("CANDIDAT", message);
  const answer = getGuidedWorkspaceAnswer("CANDIDAT", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /ni numéro d’identité ni information sensible/i);
});

test("enterprise gets recruitment workflow rather than internal OWNER guidance", () => {
  const message = "Comment suivre les candidatures reçues ?";
  const topic = getWorkspaceAssistantTopic("ENTREPRISE", message);
  const answer = getGuidedWorkspaceAnswer("ENTREPRISE", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /votre espace/i);
  assert.match(answer.answer, /règles d’accès/i);
});

test("billing workflow never requests or exposes bank details", () => {
  const message = "Comment préparer une facture ?";
  const topic = getWorkspaceAssistantTopic("OWNER", message);
  const answer = getGuidedWorkspaceAnswer("OWNER", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /Ne communiquez jamais un IBAN/i);
});

test("unmatched intents preserve the existing localized fallback", () => {
  const topic = getWorkspaceAssistantTopic("OWNER", "Bonjour");
  const fallback = getWorkspaceAssistantFallback("fr", topic);
  assert.deepEqual(getGuidedWorkspaceAnswer("OWNER", topic, "Bonjour", fallback), fallback);
});

test("OWNER receives a complete candidate dossier, matching and human-approved outreach walkthrough", () => {
  const message = "Comment utiliser la fiche candidat proactive pour le matching et envoyer les mails au candidat et à l’entreprise ?";
  const topic = getWorkspaceAssistantTopic("OWNER", message);
  const answer = getGuidedWorkspaceAnswer("OWNER", topic, message, getWorkspaceAssistantFallback("fr", topic));
  assert.match(answer.answer, /Enregistrer cette recherche/i);
  assert.match(answer.answer, /Confirme ou refuse chaque correspondance/i);
  assert.match(answer.answer, /e-mail au candidat et proposition anonymisée à l’entreprise/i);
  assert.match(answer.answer, /Valider et envoyer/i);
  assert.match(answer.answer, /autorisation distincte du candidat/i);
  assert.match(answer.answer, /signaux d’offres externes ne disposent pas actuellement/i);
});

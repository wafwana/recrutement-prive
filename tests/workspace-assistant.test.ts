import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWorkspaceAssistantRequest,
  getWorkspaceAssistantActions,
  getWorkspaceAssistantFallback,
  getWorkspaceAssistantTopic,
  normalizeWorkspaceAssistantAnswer,
  shouldResolveWorkspaceAssistantLocally,
} from "../lib/ai/workspace-assistant";
import { evaluatePrivacyGuardrails } from "../lib/ai/privacy";
import { getTranslation } from "../lib/i18n/dictionaries";
import { SUPPORTED_LOCALES } from "../lib/i18n/config";

test("OWNER requests are routed to the real module for the main workspace features", () => {
  const cases: Array<[string, string, string]> = [
    ["Candidats / répertoire candidats", "candidate_directory", "/espace/owner/candidats"],
    ["Mon dossier professionnel OWNER", "candidate_directory", "/espace/owner/candidats"],
    ["Mon CV", "candidate_directory", "/espace/owner/candidats"],
    ["Dossier Emery Wafwana", "candidate_directory", "/espace/owner/candidats"],
    ["Importer les CV reçus", "owner_cv_intake", "/espace/owner/cv-intake"],
    ["Ouvrir la CVthèque", "owner_cv_library", "/espace/documents/cv-library"],
    ["Voir les CV anonymisés", "owner_anonymized_cvs", "/espace/owner/cv-anonymises"],
    ["Ouvrir les documents", "owner_documents", "/espace/documents"],
    ["Ouvrir le matching CV", "owner_cv_matching", "/espace/owner/cv-matching"],
    ["Ouvrir le sourcing", "owner_sourcing", "/espace/owner/sourcing"],
    ["Ouvrir le sourcing manuel", "owner_manual_sourcing", "/espace/owner/sourcing-manuel"],
    ["Recherche proactive de candidats", "owner_proactive_research", "/espace/owner/recherche-proactive"],
    ["Ouvrir le CRM", "owner_crm", "/espace/owner/crm"],
    ["Afficher la carte des entreprises", "owner_world_map", "/espace/owner/crm/carte"],
    ["Ajouter une entreprise", "owner_add_company", "/espace/owner/entreprises/nouvelle"],
    ["Créer une offre", "owner_add_offer", "/espace/owner/offres/nouvelle"],
    ["Ouvrir le vivier des offres", "owner_offer_pool", "/espace/owner/offres-vivier"],
    ["Ouvrir les partenaires et sources", "owner_partners", "/espace/owner/partenaires"],
    ["Sourcing des partenaires", "owner_partner_sourcing", "/espace/owner/partenaires/sourcing"],
    ["Créer un partenaire", "owner_new_partner", "/espace/owner/partenaires/nouveau"],
    ["Ouvrir la facturation", "owner_billing", "/espace/owner/facturation"],
    ["Ouvrir la pré-comptabilité", "owner_pre_accounting", "/espace/owner/pre-comptabilite"],
    ["Gérer les ADMIN", "owner_admin_management", "/espace/owner/admins"],
    ["Gérer les permissions ADMIN", "owner_permissions", "/owner/permissions"],
    ["Ouvrir les mailings", "shared_mailings", "/espace/mailings"],
    ["Ouvrir les messages", "shared_messages", "/espace/messages"],
    ["Ouvrir le centre d’aide", "shared_help", "/espace/help"],
    ["Ouvrir le Pôle 2", "owner_tech_overview", "/espace/owner/solutions-tech"],
  ];
  for (const [prompt, expectedTopic, expectedHref] of cases) {
    const topic = getWorkspaceAssistantTopic("OWNER", prompt);
    assert.equal(topic, expectedTopic, prompt);
    assert.equal(getWorkspaceAssistantActions("OWNER", topic)[0]?.href, expectedHref, prompt);
    assert.equal(shouldResolveWorkspaceAssistantLocally(topic), true, prompt);
  }
});

test("ADMIN navigation is permission-gated and never falls back to an OWNER-only destination", () => {
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvre le répertoire candidats", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvre le répertoire candidats", ["CANDIDATES_VIEW"]), "candidate_directory");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "candidate_directory", ["CANDIDATES_VIEW"])[0]?.href, "/espace/owner/candidats");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvre le sourcing", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvre le sourcing", ["SOURCING"]), "owner_sourcing");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_sourcing", ["SOURCING"])[0]?.href, "/espace/owner/sourcing");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Recherche proactive de candidats", ["SOURCING"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Recherche proactive de candidats", ["SOURCING", "METIERS_DOSSIERS"]), "owner_proactive_research");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_proactive_research", ["SOURCING", "METIERS_DOSSIERS"])[0]?.href, "/espace/owner/recherche-proactive");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Consulter les pays de sourcing", ["SOURCING"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ajouter une entreprise", ["COMPANIES_MANAGE"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Créer une offre", ["JOBS_MANAGE"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Sourcing des partenaires", ["PARTNERS_MANAGE"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Créer un partenaire", ["PARTNERS_MANAGE"]), "owner_new_partner");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_new_partner", ["PARTNERS_MANAGE"])[0]?.href, "/espace/admin/partenaires/nouveau");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvrir le sourcing manuel", ["SOURCING"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvrir le sourcing manuel", ["SOURCING", "METIERS_DOSSIERS"]), "owner_manual_sourcing");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_manual_sourcing", ["SOURCING", "METIERS_DOSSIERS"])[0]?.href, "/espace/owner/sourcing-manuel");
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Suivre les candidatures", ["REPORTING"]), "owner_candidatures");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_candidatures", ["REPORTING"])[0]?.href, "/espace/admin#candidatures");
  assert.equal(getWorkspaceAssistantTopic("ENTREPRISE", "Ouvrir le Pôle 2", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "owner_permissions", ["PLATFORM_SETTINGS"]).length, 0);
  assert.equal(getWorkspaceAssistantTopic("ADMIN", "Ouvre la configuration", ["PLATFORM_SETTINGS"]), "admin_configuration");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "shared_help", [])[0]?.href, "/espace/help");
  assert.deepEqual(getWorkspaceAssistantActions("ADMIN", "feature_unavailable", ["CANDIDATES_VIEW"]), []);
  assert.match(getWorkspaceAssistantFallback("fr", "feature_unavailable").answer, /autorisations actives/i);
});

test("each role is directed only to its own workspace features", () => {
  assert.equal(getWorkspaceAssistantTopic("CANDIDAT", "Je veux consulter mes candidatures", []), "candidate_applications");
  assert.equal(getWorkspaceAssistantActions("CANDIDAT", "candidate_applications")[0]?.href, "/espace/candidat/candidatures");
  assert.equal(getWorkspaceAssistantTopic("CANDIDAT", "Je veux modifier mon profil et mon CV", []), "candidate_profile");
  assert.equal(getWorkspaceAssistantActions("CANDIDAT", "candidate_profile")[0]?.href, "/espace/candidat");

  assert.equal(getWorkspaceAssistantTopic("ENTREPRISE", "Afficher mes offres", []), "company_offers");
  assert.equal(getWorkspaceAssistantActions("ENTREPRISE", "company_offers")[0]?.href, "/espace/entreprise#offres");
  assert.equal(getWorkspaceAssistantTopic("ENTREPRISE", "Voir les candidatures reçues", []), "company_applications");
  assert.equal(getWorkspaceAssistantActions("ENTREPRISE", "company_applications")[0]?.href, "/espace/entreprise#candidatures");
  assert.equal(getWorkspaceAssistantTopic("ENTREPRISE", "Présentations confidentielles", []), "company_presentations");

  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir mon pipeline candidats", []), "consultant_pipeline");
  assert.equal(getWorkspaceAssistantActions("CONSULTANT", "consultant_pipeline")[0]?.href, "/espace/consultant/candidatures");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir le sourcing", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir le sourcing", ["SOURCING"]), "consultant_sourcing");
  assert.equal(getWorkspaceAssistantActions("CONSULTANT", "consultant_sourcing", ["SOURCING"])[0]?.href, "/espace/consultant/sourcing");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir les messages", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir les messages", ["MESSAGING_CLIENTS_ENTERPRISE"]), "shared_messages");
  assert.equal(getWorkspaceAssistantActions("CONSULTANT", "shared_messages", ["MESSAGING_CLIENTS_ENTERPRISE"])[0]?.href, "/espace/messages");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Valider les CV entrants", []), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Valider les CV entrants", ["CV_INTAKE"]), "consultant_cv_intake");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir le sourcing manuel", ["SOURCING"]), "feature_unavailable");
  assert.equal(getWorkspaceAssistantTopic("CONSULTANT", "Ouvrir le sourcing manuel", ["SOURCING", "METIERS_DOSSIERS"]), "owner_manual_sourcing");
  assert.equal(getWorkspaceAssistantActions("CONSULTANT", "owner_manual_sourcing", ["SOURCING", "METIERS_DOSSIERS"])[0]?.href, "/espace/owner/sourcing-manuel");
});

test("generic navigation still offers the correct home workspace for every role", () => {
  assert.equal(getWorkspaceAssistantActions("OWNER", "workspace_navigation")[0]?.href, "/espace/owner");
  assert.equal(getWorkspaceAssistantActions("ADMIN", "workspace_navigation")[0]?.href, "/espace/admin");
  assert.equal(getWorkspaceAssistantActions("CONSULTANT", "workspace_navigation")[0]?.href, "/espace/consultant");
  assert.equal(getWorkspaceAssistantActions("ENTREPRISE", "workspace_navigation")[0]?.href, "/espace/entreprise");
  assert.equal(getWorkspaceAssistantActions("CANDIDAT", "workspace_navigation")[0]?.href, "/espace/candidat");
});

test("all workspace actions stay internal and the special OWNER permissions route is OWNER-only", () => {
  assert.equal(getWorkspaceAssistantActions("OWNER", "owner_permissions")[0]?.href, "/owner/permissions");
  assert.deepEqual(getWorkspaceAssistantActions("ADMIN", "owner_permissions", ["PLATFORM_SETTINGS"]), []);
  for (const role of ["OWNER", "ADMIN", "CONSULTANT", "ENTREPRISE", "CANDIDAT"] as const) {
    for (const topic of ["shared_messages", "shared_help", "shared_mailings"] as const) {
      const actions = getWorkspaceAssistantActions(role, topic, []);
      assert.ok(actions.every((action) => action.href.startsWith("/espace/")));
    }
  }
});

test("Gemini request contains only fixed topic fields and never the free-form user message", () => {
  const privateMessage = "Mon CV chez Société Exemple, contactez moi à jean@example.fr au +33612345678";
  const request = buildWorkspaceAssistantRequest("career_profile", "fr");
  const serialized = JSON.stringify(request);
  assert.equal(serialized.includes(privateMessage), false);
  assert.equal(serialized.includes("jean@example.fr"), false);
  assert.equal(serialized.includes("Société Exemple"), false);
  assert.equal(request.geminiAllowedFields.missionType, "career_profile");
  const guardrail = evaluatePrivacyGuardrails("gemini", request.context, request.userPrompt, false, request.geminiAllowedFields);
  assert.equal(guardrail.allowed, true);
  if (guardrail.allowed) assert.equal(guardrail.sanitizedPrompt?.includes(privateMessage), false);
});

test("assistant rejects generated answers that introduce unsupported prices", () => {
  assert.equal(normalizeWorkspaceAssistantAnswer({ answer: "Le tarif est 99 €.", questions: [] }), null);
  assert.deepEqual(
    normalizeWorkspaceAssistantAnswer({ answer: "Voici une démarche générale à suivre.", questions: ["Quel est votre objectif ?", 12] }),
    { answer: "Voici une démarche générale à suivre.", questions: ["Quel est votre objectif ?"] },
  );
});

test("local route fallback and navigation actions work without Gemini", () => {
  const fallback = getWorkspaceAssistantFallback("fr", "owner_billing");
  assert.match(fallback.answer, /module correspondant/i);
  assert.equal(shouldResolveWorkspaceAssistantLocally("owner_billing"), true);
  assert.equal(shouldResolveWorkspaceAssistantLocally("workspace_navigation"), false);
  assert.equal(shouldResolveWorkspaceAssistantLocally("interview_practice"), false);
});

test("assistant labels resolve in every supported locale", () => {
  for (const locale of SUPPORTED_LOCALES) {
    for (const key of ["assistant_open", "assistant_send", "assistant_privacy", "assistant_role_candidat", "assistant_action_candidate_profile", "ws_owner_cv_intake", "ws_owner_world_map", "ws_admin_group_communication"]) {
      assert.notEqual(getTranslation(locale, key), key, "Missing " + locale + " translation for " + key);
    }
  }
});

test("OWNER CV intake recognizes singular import requests without breaking library routing", () => {
  for (const prompt of ["Je veux importer un CV", "Importer un CV", "Importer des CV", "Déposer un CV"]) {
    assert.equal(getWorkspaceAssistantTopic("OWNER", prompt), "owner_cv_intake", prompt);
    assert.equal(getWorkspaceAssistantActions("OWNER", "owner_cv_intake")[0]?.href, "/espace/owner/cv-intake");
  }
  assert.equal(getWorkspaceAssistantTopic("OWNER", "Je veux consulter les CV"), "owner_cv_library");
});

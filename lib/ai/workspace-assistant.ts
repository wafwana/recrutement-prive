import type { Permission } from "@/lib/auth/permissions";

export type WorkspaceAssistantRole = "OWNER" | "ADMIN" | "CONSULTANT" | "ENTREPRISE" | "CANDIDAT";
export type WorkspaceAssistantTopic =
  | "workspace_navigation" | "feature_unavailable" | "candidate_directory" | "candidate_applications"
  | "recruiting_support" | "sourcing_strategy" | "career_profile" | "interview_practice" | "financial_process"
  | "owner_dashboard" | "owner_cv_intake" | "owner_cv_library" | "owner_anonymized_cvs" | "owner_archiving"
  | "owner_documents" | "owner_jobs_taxonomy" | "owner_sourcing" | "owner_proactive_research"
  | "owner_matching_operations" | "owner_sourcing_matching" | "owner_sourcing_countries" | "owner_profile_qualification"
  | "owner_candidate_sources" | "owner_sourcing_configuration" | "owner_manual_sourcing" | "owner_enterprise_offer_sourcing" | "owner_cv_matching"
  | "owner_executive_search" | "owner_candidatures" | "owner_companies" | "owner_add_company" | "owner_crm"
  | "owner_world_map" | "owner_offers" | "owner_add_offer" | "owner_offer_pool" | "owner_partners"
  | "owner_partner_sourcing" | "owner_new_partner" | "owner_billing" | "owner_pre_accounting" | "owner_expenses" | "owner_services_pricing"
  | "owner_admin_management" | "owner_consultants" | "owner_permissions" | "owner_messages" | "owner_mailings"
  | "owner_presentations" | "owner_secure_contacts" | "owner_help" | "owner_incidents" | "owner_tech_overview"
  | "owner_tech_crm" | "owner_tech_sourcing" | "owner_tech_projects" | "admin_dashboard" | "admin_authorizations"
  | "admin_configuration" | "consultant_dashboard" | "consultant_pipeline" | "consultant_sourcing"
  | "consultant_cv_intake" | "consultant_tech" | "staff_training" | "staff_business" | "company_dashboard" | "company_offers" | "company_applications"
  | "company_presentations" | "candidate_profile" | "shared_messages" | "shared_help" | "shared_mailings";

export type WorkspaceAssistantAnswer = { answer: string; questions: string[] };
export type WorkspaceAssistantAction = { labelKey: string; href: string };

const ASSISTANT_SCHEMA = {
  type: "object",
  properties: { answer: { type: "string" }, questions: { type: "array", items: { type: "string" } } },
  required: ["answer", "questions"],
  additionalProperties: false,
};

const OWNER_ACTIONS: Partial<Record<WorkspaceAssistantTopic, WorkspaceAssistantAction>> = {
  owner_dashboard: { labelKey: "ws_owner_overview", href: "/espace/owner" },
  recruiting_support: { labelKey: "ws_owner_matching", href: "/espace/owner/cv-matching" },
  financial_process: { labelKey: "ws_owner_pre_accounting", href: "/espace/owner/pre-comptabilite" },
  candidate_directory: { labelKey: "ws_owner_candidates", href: "/espace/owner/candidats" },
  candidate_applications: { labelKey: "ws_candidate_applications", href: "/espace/owner/candidatures" },
  owner_candidatures: { labelKey: "ws_owner_candidates", href: "/espace/owner/candidatures" },
  owner_cv_intake: { labelKey: "ws_owner_cv_intake", href: "/espace/owner/cv-intake" },
  owner_cv_library: { labelKey: "ws_owner_cv_library", href: "/espace/documents/cv-library" },
  owner_anonymized_cvs: { labelKey: "ws_owner_anonymized_cvs", href: "/espace/owner/cv-anonymises" },
  owner_archiving: { labelKey: "ws_owner_archiving", href: "/espace/owner/archivage" },
  owner_documents: { labelKey: "ws_owner_documents", href: "/espace/documents" },
  owner_jobs_taxonomy: { labelKey: "ws_owner_jobs_taxonomy", href: "/espace/owner/metiers" },
  owner_sourcing: { labelKey: "ws_owner_sourcing", href: "/espace/owner/sourcing" },
  owner_proactive_research: { labelKey: "ws_owner_research_candidates", href: "/espace/owner/recherche-proactive" },
  owner_matching_operations: { labelKey: "ws_owner_matching_operations", href: "/espace/owner/matching" },
  owner_sourcing_matching: { labelKey: "ws_owner_matching_sourcing", href: "/espace/owner/sourcing/matching" },
  owner_sourcing_countries: { labelKey: "ws_owner_sourcing_countries", href: "/espace/owner/sourcing/pays" },
  owner_profile_qualification: { labelKey: "ws_owner_profile_qualification", href: "/espace/owner/sourcing/qualification" },
  owner_candidate_sources: { labelKey: "ws_owner_candidate_sources", href: "/espace/owner/sourcing/sources" },
  owner_sourcing_configuration: { labelKey: "ws_owner_sourcing_configuration", href: "/espace/owner/sourcing/sourcing" },
  owner_manual_sourcing: { labelKey: "ws_owner_sourcing", href: "/espace/owner/sourcing-manuel" },
  owner_enterprise_offer_sourcing: { labelKey: "ws_admin_enterprise_offer_sourcing", href: "/espace/owner/sourcing/offres" },
  owner_cv_matching: { labelKey: "ws_owner_matching", href: "/espace/owner/cv-matching" },
  owner_executive_search: { labelKey: "ws_owner_executive_search", href: "/espace/owner/contacts-securises" },
  owner_companies: { labelKey: "ws_owner_companies", href: "/espace/owner#entreprises" },
  owner_add_company: { labelKey: "ws_owner_add_company", href: "/espace/owner/entreprises/nouvelle" },
  owner_crm: { labelKey: "ws_owner_companies", href: "/espace/owner/crm" },
  owner_world_map: { labelKey: "ws_owner_world_map", href: "/espace/owner/crm/carte" },
  owner_offers: { labelKey: "ws_owner_offers", href: "/espace/owner#offres" },
  owner_add_offer: { labelKey: "ws_owner_add_offer", href: "/espace/owner/offres/nouvelle" },
  owner_offer_pool: { labelKey: "ws_owner_offer_pool", href: "/espace/owner/offres-vivier" },
  owner_partners: { labelKey: "ws_owner_partners_sources", href: "/espace/owner/partenaires" },
  owner_new_partner: { labelKey: "ws_owner_partners_sources", href: "/espace/owner/partenaires/nouveau" },
  owner_partner_sourcing: { labelKey: "ws_owner_partner_sourcing", href: "/espace/owner/partenaires/sourcing" },
  owner_billing: { labelKey: "ws_owner_billing", href: "/espace/owner/facturation" },
  owner_pre_accounting: { labelKey: "ws_owner_pre_accounting", href: "/espace/owner/pre-comptabilite" },
  owner_expenses: { labelKey: "ws_owner_expenses", href: "/espace/owner/sorties-argent" },
  owner_services_pricing: { labelKey: "ws_owner_services_pricing", href: "/espace/owner/prestations-tarifs" },
  owner_admin_management: { labelKey: "ws_owner_admin_management", href: "/espace/owner/admins" },
  owner_consultants: { labelKey: "ws_owner_consultants", href: "/espace/owner/consultants" },
  owner_permissions: { labelKey: "ws_owner_permissions", href: "/owner/permissions" },
  owner_messages: { labelKey: "ws_messages", href: "/espace/messages" },
  owner_mailings: { labelKey: "ws_admin_group_communication", href: "/espace/mailings" },
  owner_presentations: { labelKey: "ws_admin_presentations", href: "/espace/presentations" },
  owner_secure_contacts: { labelKey: "ws_admin_secure_contacts", href: "/espace/owner/contacts-securises" },
  owner_help: { labelKey: "assistant_action_workspace", href: "/espace/help" },
  owner_incidents: { labelKey: "ws_owner_overview", href: "/espace/owner/incidents" },
  owner_tech_overview: { labelKey: "ws_owner_tech_solutions", href: "/espace/owner/solutions-tech" },
  owner_tech_crm: { labelKey: "ws_owner_companies", href: "/espace/owner/solutions-tech/crm" },
  owner_tech_sourcing: { labelKey: "ws_owner_sourcing", href: "/espace/owner/solutions-tech/sourcing" },
  owner_tech_projects: { labelKey: "ws_owner_tech_solutions", href: "/espace/tech" },
  admin_dashboard: { labelKey: "ws_admin_dashboard", href: "/espace/admin" },
  admin_authorizations: { labelKey: "ws_admin_permissions", href: "/espace/admin/autorisations" },
  admin_configuration: { labelKey: "ws_admin_configuration", href: "/espace/admin/configuration" },
  consultant_dashboard: { labelKey: "ws_overview", href: "/espace/consultant" },
  consultant_pipeline: { labelKey: "ws_consultant_pipeline", href: "/espace/consultant/candidatures" },
  consultant_sourcing: { labelKey: "ws_consultant_sourcing", href: "/espace/consultant/sourcing" },
  consultant_cv_intake: { labelKey: "ws_cv_intake_validation", href: "/espace/cv-intake" },
  consultant_tech: { labelKey: "ws_owner_tech_solutions", href: "/espace/owner/solutions-tech" },
  staff_training: { labelKey: "assistant_action_workspace", href: "/espace/staff/poles" },
  staff_business: { labelKey: "assistant_action_workspace", href: "/espace/staff/poles" },
  company_dashboard: { labelKey: "ws_overview", href: "/espace/entreprise" },
  company_offers: { labelKey: "ws_enterprise_offers", href: "/espace/entreprise#offres" },
  company_applications: { labelKey: "ws_enterprise_applications", href: "/espace/entreprise#candidatures" },
  company_presentations: { labelKey: "ws_enterprise_presentations", href: "/espace/entreprise#presentations-confidentielles" },
  candidate_profile: { labelKey: "ws_candidate_profile_documents", href: "/espace/candidat" },
  shared_messages: { labelKey: "ws_messages", href: "/espace/messages" },
  shared_help: { labelKey: "assistant_action_workspace", href: "/espace/help" },
  shared_mailings: { labelKey: "ws_admin_group_communication", href: "/espace/mailings" },
};

type AdminActionDefinition = {
  action: WorkspaceAssistantAction;
  permission: Permission | readonly Permission[];
  requireAll?: boolean;
};

const ADMIN_ACTIONS: Partial<Record<WorkspaceAssistantTopic, AdminActionDefinition>> = {
  candidate_directory: { action: { labelKey: "ws_owner_candidates", href: "/espace/owner/candidats" }, permission: ["CANDIDATES_VIEW", "CANDIDATES_MANAGE"] },
  owner_candidatures: { action: { labelKey: "ws_enterprise_applications", href: "/espace/admin#candidatures" }, permission: "REPORTING" },
  owner_cv_intake: { action: { labelKey: "ws_cv_intake_validation", href: "/espace/cv-intake" }, permission: "CV_INTAKE" },
  owner_cv_library: { action: { labelKey: "ws_owner_cv_library", href: "/espace/documents/cv-library" }, permission: "CV_LIBRARY" },
  owner_anonymized_cvs: { action: { labelKey: "ws_owner_anonymized_cvs", href: "/espace/owner/cv-anonymises" }, permission: "CV_LIBRARY" },
  owner_archiving: { action: { labelKey: "ws_owner_archiving", href: "/espace/owner/archivage" }, permission: "ARCHIVAGE" },
  owner_documents: { action: { labelKey: "ws_owner_documents", href: "/espace/documents" }, permission: "DOCUMENTS_VIEW" },
  owner_jobs_taxonomy: { action: { labelKey: "ws_owner_jobs_taxonomy", href: "/espace/owner/metiers" }, permission: "METIERS_DOSSIERS" },
  owner_sourcing: { action: { labelKey: "ws_owner_sourcing", href: "/espace/owner/sourcing" }, permission: "SOURCING" },
  owner_proactive_research: { action: { labelKey: "ws_owner_research_candidates", href: "/espace/owner/recherche-proactive" }, permission: ["SOURCING", "METIERS_DOSSIERS"], requireAll: true },
  owner_matching_operations: { action: { labelKey: "ws_owner_matching_operations", href: "/espace/owner/matching" }, permission: "OFFRES_VIVIER" },
  owner_sourcing_matching: { action: { labelKey: "ws_owner_matching_sourcing", href: "/espace/owner/sourcing/matching" }, permission: "SOURCING" },
  owner_profile_qualification: { action: { labelKey: "ws_owner_profile_qualification", href: "/espace/owner/sourcing/qualification" }, permission: "SOURCING" },
  owner_candidate_sources: { action: { labelKey: "ws_owner_candidate_sources", href: "/espace/owner/sourcing/sources" }, permission: "SOURCING" },
  owner_sourcing_configuration: { action: { labelKey: "ws_owner_sourcing_configuration", href: "/espace/owner/sourcing/sourcing" }, permission: "SOURCING" },
  owner_manual_sourcing: { action: { labelKey: "ws_owner_sourcing", href: "/espace/owner/sourcing-manuel" }, permission: ["SOURCING", "METIERS_DOSSIERS"], requireAll: true },
  owner_enterprise_offer_sourcing: { action: { labelKey: "ws_admin_enterprise_offer_sourcing", href: "/espace/owner/sourcing/offres" }, permission: ["ENTERPRISE_OFFER_SOURCING", "SOURCING"] },
  owner_cv_matching: { action: { labelKey: "ws_owner_matching", href: "/espace/owner/cv-matching" }, permission: "CV_MATCHING" },
  owner_companies: { action: { labelKey: "ws_owner_companies", href: "/espace/admin#entreprises" }, permission: "COMPANIES_MANAGE" },
  owner_crm: { action: { labelKey: "ws_owner_companies", href: "/espace/owner/crm" }, permission: "CRM" },
  owner_world_map: { action: { labelKey: "ws_owner_world_map", href: "/espace/owner/crm/carte" }, permission: "CRM" },
  owner_offers: { action: { labelKey: "ws_owner_offers", href: "/espace/admin#offres" }, permission: "JOBS_MANAGE" },
  owner_offer_pool: { action: { labelKey: "ws_owner_offer_pool", href: "/espace/owner/offres-vivier" }, permission: "OFFRES_VIVIER" },
  owner_partners: { action: { labelKey: "ws_admin_partners_sources", href: "/espace/admin/partenaires" }, permission: "PARTNERS_MANAGE" },
  owner_new_partner: { action: { labelKey: "ws_admin_partners_sources", href: "/espace/admin/partenaires/nouveau" }, permission: "PARTNERS_MANAGE" },
  owner_messages: { action: { labelKey: "ws_messages", href: "/espace/messages" }, permission: "MESSAGING_CLIENTS_ENTERPRISE" },
  owner_presentations: { action: { labelKey: "ws_admin_presentations", href: "/espace/presentations" }, permission: "PRESENTATIONS_MANAGE" },
  owner_secure_contacts: { action: { labelKey: "ws_admin_secure_contacts", href: "/espace/admin/contacts-securises" }, permission: ["SECURE_CONTACTS_AUTHORIZE", "FACTURATION"] },
  owner_executive_search: { action: { labelKey: "ws_admin_secure_contacts", href: "/espace/admin/contacts-securises" }, permission: ["SECURE_CONTACTS_AUTHORIZE", "FACTURATION"] },
  owner_tech_overview: { action: { labelKey: "ws_owner_tech_solutions", href: "/espace/owner/solutions-tech" }, permission: "TECH_SOLUTIONS_MANAGE" },
  owner_tech_crm: { action: { labelKey: "ws_owner_companies", href: "/espace/owner/solutions-tech/crm" }, permission: "TECH_SOLUTIONS_MANAGE" },
  owner_tech_sourcing: { action: { labelKey: "ws_owner_sourcing", href: "/espace/owner/solutions-tech/sourcing" }, permission: "TECH_SOLUTIONS_MANAGE" },
  owner_tech_projects: { action: { labelKey: "ws_owner_tech_solutions", href: "/espace/tech" }, permission: "TECH_SOLUTIONS_MANAGE" },
  admin_configuration: { action: { labelKey: "ws_admin_configuration", href: "/espace/admin/configuration" }, permission: "PLATFORM_SETTINGS" },
  staff_training: { action: { labelKey: "assistant_action_workspace", href: "/espace/staff/poles" }, permission: ["TRAINING_REQUESTS_MANAGE", "TRAINING_TRAINERS_VIEW", "TRAINING_MISSIONS_MANAGE", "TRAINING_MATCHING_VIEW"] },
  staff_business: { action: { labelKey: "assistant_action_workspace", href: "/espace/staff/poles" }, permission: ["BUSINESS_OPPORTUNITIES_VIEW", "BUSINESS_OPPORTUNITIES_MANAGE", "BUSINESS_NETWORK_MANAGE", "BUSINESS_SOURCING_MANAGE", "BUSINESS_FINANCE_VIEW"] },
};

function normalizeIntent(message: string): string {
  return message.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’']/g, " ").replace(/[-_/]+/g, " ").replace(/\s+/g, " ").trim();
}

function hasAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function hasPermissionForAction(
  entry: AdminActionDefinition,
  permissions: readonly Permission[],
): boolean {
  const required: Permission[] = Array.isArray(entry.permission)
    ? entry.permission as Permission[]
    : [entry.permission as Permission];
  return entry.requireAll
    ? required.every((permission) => permissions.includes(permission))
    : required.some((permission) => permissions.includes(permission));
}

function resolveAdminAction(topic: WorkspaceAssistantTopic, permissions: readonly Permission[]): WorkspaceAssistantAction[] {
  const entry = ADMIN_ACTIONS[topic];
  return entry && hasPermissionForAction(entry, permissions) ? [entry.action] : [];
}

export function getWorkspaceAssistantTopic(
  role: WorkspaceAssistantRole,
  message: string,
  permissions: readonly Permission[] = [],
): WorkspaceAssistantTopic {
  const text = normalizeIntent(message);
  const owner = role === "OWNER";
  const admin = role === "ADMIN";
  const consultant = role === "CONSULTANT";
  const candidate = role === "CANDIDAT";
  const company = role === "ENTREPRISE";
  const direct = (topic: WorkspaceAssistantTopic): WorkspaceAssistantTopic =>
    getWorkspaceAssistantActions(role, topic, permissions).length > 0 ? topic : "feature_unavailable";

  if (hasAny(text, [/\b(centre aide|centre d aide|aide|guide|mode emploi|documentation|tutoriel|faq)\b/])) return direct("shared_help");
  if (hasAny(text, [/\b(mailing|mailings|modele email|modeles email|bibliotheque email|bibliotheque de mailings|campagne email|courrier type|modele de courriel)\b/])) return direct("shared_mailings");
  if (hasAny(text, [/\b(message|messagerie|messages|conversation|boite de reception|inbox|echange interne)\b/])) return direct("shared_messages");

  if (hasAny(text, [/\b(configuration plateforme|parametres plateforme|reglages plateforme)\b/])) return direct("admin_configuration");
  if (hasAny(text, [/\b(pole 2|solutions technologiques|plateforme sur mesure|solution numerique|projet logiciel|prestations numeriques)\b/])) {
    if (company) return "feature_unavailable";
    if (consultant) return direct("consultant_tech");
    return direct("owner_tech_overview");
  }

  if ((admin || consultant) && hasAny(text, [/\b(pole 3|formation ia|formation|formateur|formateurs|session de formation|sessions de formation)\b/])) return direct("staff_training");
  if ((admin || consultant) && hasAny(text, [/\b(pole 4|apport|apporteur|opportunite commerciale|opportunites commerciales|developpement commercial)\b/])) return direct("staff_business");

  if (candidate) {
    if (hasAny(text, [/\b(candidature|candidatures|postulation|postulations|mes demandes|suivi de mes demandes|mes dossiers)\b/])) return direct("candidate_applications");
    if (hasAny(text, [/\b(cv|profil|profile|document|documents|competence|competences|experience|experiences|presentation personnelle)\b/])) return direct("candidate_profile");
    if (hasAny(text, [/\b(entretien|interview|preparer un entretien|preparation entretien)\b/])) return direct("interview_practice");
    return direct("candidate_profile");
  }

  if (company) {
    if (hasAny(text, [/\b(presentation confidentielle|presentations confidentielles|profil presente|profils presentes|shortlist|short list)\b/])) return direct("company_presentations");
    if (hasAny(text, [/\b(candidature|candidatures|candidats presentes|candidats)\b/])) return direct("company_applications");
    if (hasAny(text, [/\b(offre|offres|poste|postes|emploi|emplois|recrutement|recruter|vacance|vacances)\b/])) return direct("company_offers");
    return direct("company_dashboard");
  }

  if (consultant) {
    if (hasAny(text, [/\b(pipeline|candidature|candidatures|dossiers candidats|suivi candidats)\b/])) return direct("consultant_pipeline");
    if (hasAny(text, [/\b(cv intake|integration cv|validation cv|depot cv|import cv|cv recus|cv a traiter|cv entrants|valider les cv)\b/])) return direct("consultant_cv_intake");
    if (hasAny(text, [/\b(sourcing manuel|sourcer manuellement|recherche manuelle|recherche manuelle de candidats|dossiers de sourcing manuel|gestion manuelle du sourcing)\b/])) return direct("owner_manual_sourcing");
    if (hasAny(text, [/\b(sourcing|recherche candidats|recherche de profils|vivier|prospection candidats)\b/])) return direct("consultant_sourcing");
    return direct("consultant_dashboard");
  }

  if (admin) {
    if (hasAny(text, [/\b(autorisation|autorisations|permission|permissions|mes droits|mes acces)\b/])) return direct("admin_authorizations");
    if (hasAny(text, [/\b(configuration|parametre|parametres|reglage|reglages)\b/])) return direct("admin_configuration");
    if (hasAny(text, [/\b(ajouter un partenaire|creer un partenaire|nouveau partenaire|nouvelle partenaire|ajouter partenaire|creer partenaire)\b/])) return direct("owner_new_partner");
    if (hasAny(text, [/\b(recherche partenaires|recherche de partenaires|sourcing partenaires|sourcing de partenaires|sourcing des partenaires|prospection partenaires|prospection de partenaires)\b/])) return direct("owner_partner_sourcing");
    if (hasAny(text, [/\b(partenaire|partenaires|source partenaire|sources partenaires|reseau partenaire|reseaux partenaires)\b/])) return direct("owner_partners");
  }

  if (owner && hasAny(text, [/\b(mon dossier professionnel|mon dossier|mon cv|mon profil professionnel|dossier emery wafwana|dossier wafwana emery)\b/])) {
    return direct("candidate_directory");
  }

  if (hasAny(text, [/\b(tableau de bord|cockpit|accueil|vue generale|mon espace owner|espace owner)\b/])) {
    return direct(owner ? "owner_dashboard" : "admin_dashboard");
  }
  if (hasAny(text, [/\b(cv intake|import cv|importer cv|importer un cv|importer des cv|importer les cv|importation de cv|cv importes|cv recus|cv en attente|dossiers provisoires|profils provisoires|integration des cv|depot cv|deposer un cv)\b/])) return direct("owner_cv_intake");
  if (hasAny(text, [/\b(cv anonymise|cv anonymises|cv anonyme|cv anonymes|anonymisation cv)\b/])) return direct("owner_anonymized_cvs");
  if (hasAny(text, [/\b(cvtheque|bibliotheque cv|base cv|base de cv|bibliotheque de cv|cv library|consulter les cv|consulter cv|voir les cv|voir cv|liste des cv)\b/])) return direct("owner_cv_library");
  if (hasAny(text, [/\b(archivage|archives|archive centralisee|dossier archive)\b/])) return direct("owner_archiving");
  if (hasAny(text, [/\b(documents|document|pieces justificatives|fichiers)\b/])) return direct("owner_documents");

  if (hasAny(text, [/\b(candidature|candidatures|pipeline candidats|suivi des candidatures)\b/])) return direct("owner_candidatures");
  if (hasAny(text, [/\b(chasse de tete|chasse de tetes|executive search|contacts securises|recherche de dirigeants)\b/])) return direct("owner_executive_search");

  if (hasAny(text, [/\b(pays de sourcing|pays sourcing|zones de sourcing|zones geographiques)\b/])) return direct("owner_sourcing_countries");
  if (hasAny(text, [/\b(qualification profil|qualification des profils|qualifier les profils|qualification candidats)\b/])) return direct("owner_profile_qualification");
  if (hasAny(text, [/\b(sources candidats|sources de candidats|sources de sourcing|provenance des candidats)\b/])) return direct("owner_candidate_sources");
  if (hasAny(text, [/\b(configuration sourcing|reglages sourcing|parametrage sourcing)\b/])) return direct("owner_sourcing_configuration");
  if (hasAny(text, [/\b(sourcing manuel|sourcer manuellement|recherche manuelle|recherche manuelle de candidats|dossiers de sourcing manuel|gestion manuelle du sourcing)\b/])) return direct("owner_manual_sourcing");
  if (hasAny(text, [/\b(sourcing offres|sourcing des offres|offres externes|offres entreprises a sourcer|collecte offres)\b/])) return direct("owner_enterprise_offer_sourcing");
  if (hasAny(text, [/\b(matching sourcing|matchings sourcing|correspondances sourcing)\b/])) return direct("owner_sourcing_matching");
  if (hasAny(text, [/\b(recherche proactive|recherche de candidats|rechercher des candidats|sourcing proactif)\b/])) return direct("owner_proactive_research");
  if (hasAny(text, [/\b(ajouter un partenaire|creer un partenaire|nouveau partenaire|nouvelle partenaire|ajouter partenaire|creer partenaire)\b/])) return direct("owner_new_partner");
  if (hasAny(text, [/\b(recherche partenaires|recherche de partenaires|sourcing partenaires|sourcing de partenaires|sourcing des partenaires|prospection partenaires|prospection de partenaires)\b/])) return direct("owner_partner_sourcing");
  if (hasAny(text, [/\b(sourcing|vivier de talents|recherche de talents|recherche de profils)\b/])) return direct("owner_sourcing");
  if (hasAny(text, [/\b(repertoire candidats|annuaire candidats|base candidats|base de candidats|vivier candidats|liste candidats|liste des candidats|dossier candidat|dossiers candidats|candidat|candidats|candidate directory)\b/])) return direct("candidate_directory");

  if (hasAny(text, [/\b(metiers|taxonomy|taxonomie|referentiel metier|referentiel des metiers|familles de metiers|categories professionnelles)\b/])) return direct("owner_jobs_taxonomy");
  if (hasAny(text, [/\b(matching cv|matching des cv|matching candidats offres|rapprochement cv|moteur de matching|cv matching)\b/])) return direct("owner_cv_matching");
  if (hasAny(text, [/\b(matching operationnel|operations de matching|suivi matching|matching interne)\b/])) return direct("owner_matching_operations");
  if (hasAny(text, [/\b(matching|correspondances|rapprochement candidats)\b/])) return direct("owner_cv_matching");

  if (hasAny(text, [/\b(carte crm|cartographie|carte du monde|carte entreprises|carte des entreprises|carte prospects|map crm)\b/])) return direct("owner_world_map");
  if (hasAny(text, [/\b(crm|prospection commerciale|suivi prospects|relations entreprises|relation client|relations clients)\b/])) return direct("owner_crm");
  if (hasAny(text, [/\b(ajouter une entreprise|creer une entreprise|nouvelle entreprise|enregistrer une entreprise)\b/])) return direct("owner_add_company");
  if (hasAny(text, [/\b(entreprise|entreprises|societe|societes|clients professionnels)\b/])) return direct("owner_companies");

  if (hasAny(text, [/\b(nouvelle offre|creer une offre|ajouter une offre|publier une offre|creer une mission|nouvelle mission)\b/])) return direct("owner_add_offer");
  if (hasAny(text, [/\b(vivier offres|vivier des offres|offres vivier|pool offres|offres externes en attente)\b/])) return direct("owner_offer_pool");
  if (hasAny(text, [/\b(offre|offres|emploi|emplois|mission|missions|poste|postes)\b/])) return direct("owner_offers");

  if (hasAny(text, [/\b(ajouter un partenaire|creer un partenaire|nouveau partenaire|nouvelle partenaire|ajouter partenaire|creer partenaire)\b/])) return direct("owner_new_partner");
  if (hasAny(text, [/\b(recherche partenaires|sourcing partenaires|prospection partenaires)\b/])) return direct("owner_partner_sourcing");
  if (hasAny(text, [/\b(partenaire|partenaires|financeurs|sponsors|reseaux professionnels|sources partenaires)\b/])) return direct("owner_partners");

  if (hasAny(text, [/\b(facturation|facture|factures|devis|honoraires|emettre une facture|suivi des paiements)\b/])) return direct("owner_billing");
  if (hasAny(text, [/\b(pre comptabilite|precomptabilite|comptabilite|comptable|pieces comptables)\b/])) return direct("owner_pre_accounting");
  if (hasAny(text, [/\b(sorties argent|sortie argent|depenses|depense|frais|decaissements)\b/])) return direct("owner_expenses");
  if (hasAny(text, [/\b(prestations|tarifs|grille tarifaire|prix des prestations)\b/])) return direct("owner_services_pricing");
  if (hasAny(text, [/\b(finance|finances|processus financier)\b/])) return direct("financial_process");

  if (hasAny(text, [/\b(gerer les admin|gestion admin|comptes admin|creer admin|ajouter admin|administrateurs)\b/])) return direct("owner_admin_management");
  if (hasAny(text, [/\b(consultant|consultants|gerer les consultants|comptes consultants)\b/])) return direct("owner_consultants");
  if (hasAny(text, [/\b(permission|permissions|autorisation|autorisations|droits utilisateurs|attribuer les droits|gerer les droits|gerer les permissions)\b/])) return direct("owner_permissions");
  if (hasAny(text, [/\b(incident|incidents|erreur plateforme|erreurs plateforme|supervision|anomalies techniques)\b/])) return direct("owner_incidents");
  if (hasAny(text, [/\b(presentation candidat|presentations candidats|file de presentation|validation presentation|presentation de profils)\b/])) return direct("owner_presentations");
  if (hasAny(text, [/\b(contacts securises|contact securise|autorisation contact|prise de contact securisee)\b/])) return direct("owner_secure_contacts");
  if (hasAny(text, [/\b(cv|profil|profile|competence|experience|candidature|recrutement|recruter)\b/]) && (owner || admin)) return direct("recruiting_support");
  return "workspace_navigation";
}

export function getWorkspaceAssistantActions(
  role: WorkspaceAssistantRole,
  topic: WorkspaceAssistantTopic,
  permissions: readonly Permission[] = [],
): WorkspaceAssistantAction[] {
  if (topic === "feature_unavailable") return [];
  if (role === "OWNER") {
    const action = OWNER_ACTIONS[topic];
    return action ? [action] : [{ labelKey: "assistant_action_workspace", href: "/espace/owner" }];
  }
  if (role === "ADMIN") {
    if (topic === "workspace_navigation" || topic === "admin_dashboard" || topic === "admin_authorizations") {
      return [OWNER_ACTIONS[topic === "workspace_navigation" ? "admin_dashboard" : topic]!];
    }
    if (topic === "shared_help" || topic === "shared_mailings") return [OWNER_ACTIONS[topic]!];
    if (topic === "shared_messages") return resolveAdminAction("owner_messages", permissions);
    return resolveAdminAction(topic, permissions);
  }
  if (role === "CONSULTANT") {
    if (topic === "workspace_navigation" || topic === "consultant_dashboard" || topic === "consultant_pipeline" || topic === "shared_help" || topic === "shared_mailings") {
      return [OWNER_ACTIONS[topic === "workspace_navigation" ? "consultant_dashboard" : topic]!];
    }
    if (topic === "consultant_sourcing" && permissions.includes("SOURCING")) return [OWNER_ACTIONS.consultant_sourcing!];
    if (topic === "shared_messages" && permissions.includes("MESSAGING_CLIENTS_ENTERPRISE")) return [OWNER_ACTIONS.shared_messages!];
    if (topic === "owner_manual_sourcing" && permissions.includes("SOURCING") && permissions.includes("METIERS_DOSSIERS")) return [OWNER_ACTIONS.owner_manual_sourcing!];
    if (topic === "consultant_cv_intake" && permissions.includes("CV_INTAKE")) return [OWNER_ACTIONS.consultant_cv_intake!];
    if (topic === "consultant_tech" && permissions.includes("TECH_SOLUTIONS_MANAGE")) return [OWNER_ACTIONS.consultant_tech!];
    if (topic === "staff_training" && permissions.some((p) => p.startsWith("TRAINING_"))) return [OWNER_ACTIONS.staff_training!];
    if (topic === "staff_business" && permissions.some((p) => p.startsWith("BUSINESS_"))) return [OWNER_ACTIONS.staff_business!];
    if (topic === "recruiting_support") return [OWNER_ACTIONS.consultant_dashboard!];
    return [];
  }
  if (role === "ENTREPRISE") {
    if (topic === "workspace_navigation" || topic === "company_dashboard" || topic === "company_offers" || topic === "company_applications" || topic === "company_presentations" || topic === "shared_messages") {
      return [OWNER_ACTIONS[topic === "workspace_navigation" ? "company_dashboard" : topic]!];
    }
    if (topic === "recruiting_support") return [OWNER_ACTIONS.company_dashboard!];
    return [];
  }
  if (role === "CANDIDAT") {
    if (topic === "workspace_navigation") return [OWNER_ACTIONS.candidate_profile!];
    if (topic === "candidate_applications") return [{ labelKey: "ws_candidate_applications", href: "/espace/candidat/candidatures" }];
    if (topic === "candidate_profile" || topic === "shared_messages") return [OWNER_ACTIONS[topic]!];
    if (topic === "career_profile" || topic === "interview_practice") return [OWNER_ACTIONS.candidate_profile!];
  }
  return [];
}

export function getWorkspaceAssistantFallback(locale: string, topic: WorkspaceAssistantTopic): WorkspaceAssistantAnswer {
  if (locale.toLowerCase().startsWith("fr")) {
    if (topic === "feature_unavailable") return { answer: "Cette fonctionnalité ne fait pas partie des autorisations actives de votre compte. Demandez à l’OWNER de vérifier vos droits d’accès.", questions: [] };
    if (topic !== "workspace_navigation" && topic !== "interview_practice") {
      if (topic === "candidate_directory") return { answer: "Le répertoire des candidats s’ouvre avec le bouton ci-dessous. Sélectionnez un candidat actif pour accéder à son dossier intelligent.", questions: [] };
      return { answer: "J’ai identifié le module correspondant à votre demande. Ouvrez-le directement avec le raccourci ci-dessous.", questions: [] };
    }
    const answers: Record<WorkspaceAssistantTopic, string> = {
      workspace_navigation: "Je peux vous orienter dans votre espace, résumer votre dossier autorisé, vous aider à compléter votre CV et expliquer les critères de matching à partir de vos données réelles, sans rien inventer.",
      feature_unavailable: "Cette fonctionnalité ne fait pas partie des autorisations actives de votre compte. Demandez à l’OWNER de vérifier vos droits d’accès.",
      candidate_directory: "Le répertoire des candidats s’ouvre avec le bouton ci-dessous. Sélectionnez un candidat actif pour accéder à son dossier intelligent.",
      candidate_applications: "Ouvrez vos candidatures avec le raccourci ci-dessous pour suivre leur avancement.",
      recruiting_support: "Voici un accès direct à votre espace de recrutement. Les données restent soumises à vos autorisations.",
      sourcing_strategy: "Ouvrez le cockpit de sourcing avec le raccourci ci-dessous.",
      career_profile: "Ouvrez votre profil et vos documents avec le raccourci ci-dessous.",
      interview_practice: "Je peux vous aider à préparer un entretien avec des conseils généraux. N’indiquez pas d’informations personnelles ou confidentielles.",
      financial_process: "Ouvrez le module financier correspondant avec le raccourci ci-dessous.",
      owner_dashboard: "Ouvrez votre cockpit OWNER avec le raccourci ci-dessous.",
      owner_cv_intake: "Ouvrez le registre d’import et de traitement des CV avec le raccourci ci-dessous.",
      owner_cv_library: "Ouvrez la CVthèque avec le raccourci ci-dessous.",
      owner_anonymized_cvs: "Ouvrez les CV anonymisés avec le raccourci ci-dessous.",
      owner_archiving: "Ouvrez l’archivage centralisé avec le raccourci ci-dessous.",
      owner_documents: "Ouvrez vos documents avec le raccourci ci-dessous.",
      owner_jobs_taxonomy: "Ouvrez le référentiel des métiers et dossiers avec le raccourci ci-dessous.",
      owner_sourcing: "Ouvrez le cockpit de sourcing avec le raccourci ci-dessous.",
      owner_proactive_research: "Ouvrez la recherche proactive de candidats avec le raccourci ci-dessous.",
      owner_matching_operations: "Ouvrez le suivi opérationnel du matching avec le raccourci ci-dessous.",
      owner_sourcing_matching: "Ouvrez les rapprochements du sourcing avec le raccourci ci-dessous.",
      owner_sourcing_countries: "Ouvrez les pays de sourcing avec le raccourci ci-dessous.",
      owner_profile_qualification: "Ouvrez la qualification des profils avec le raccourci ci-dessous.",
      owner_candidate_sources: "Ouvrez le registre des sources candidats avec le raccourci ci-dessous.",
      owner_sourcing_configuration: "Ouvrez la configuration du sourcing avec le raccourci ci-dessous.",
      owner_manual_sourcing: "Ouvrez le sourcing manuel pour gérer les recherches et les dossiers candidats avec le raccourci ci-dessous.",
      owner_new_partner: "Ouvrez le formulaire de création d’un partenaire avec le raccourci ci-dessous.",
      owner_enterprise_offer_sourcing: "Ouvrez le sourcing des offres entreprises avec le raccourci ci-dessous.",
      owner_cv_matching: "Ouvrez le moteur de matching CV avec le raccourci ci-dessous.",
      owner_executive_search: "Ouvrez l’espace Executive Search et contacts sécurisés avec le raccourci ci-dessous.",
      owner_candidatures: "Ouvrez le suivi des candidatures avec le raccourci ci-dessous.",
      owner_companies: "Ouvrez les entreprises avec le raccourci ci-dessous.",
      owner_add_company: "Ouvrez le formulaire d’ajout d’entreprise avec le raccourci ci-dessous.",
      owner_crm: "Ouvrez le CRM entreprises avec le raccourci ci-dessous.",
      owner_world_map: "Ouvrez la carte CRM avec le raccourci ci-dessous.",
      owner_offers: "Ouvrez les offres et missions avec le raccourci ci-dessous.",
      owner_add_offer: "Ouvrez le formulaire de création d’offre avec le raccourci ci-dessous.",
      owner_offer_pool: "Ouvrez le vivier des offres avec le raccourci ci-dessous.",
      owner_partners: "Ouvrez les partenaires et sources avec le raccourci ci-dessous.",
      owner_partner_sourcing: "Ouvrez le sourcing des partenaires avec le raccourci ci-dessous.",
      owner_billing: "Ouvrez la facturation avec le raccourci ci-dessous.",
      owner_pre_accounting: "Ouvrez la pré-comptabilité avec le raccourci ci-dessous.",
      owner_expenses: "Ouvrez le suivi des sorties d’argent avec le raccourci ci-dessous.",
      owner_services_pricing: "Ouvrez les prestations et tarifs avec le raccourci ci-dessous.",
      owner_admin_management: "Ouvrez la gestion des comptes ADMIN avec le raccourci ci-dessous.",
      owner_consultants: "Ouvrez la gestion des consultants avec le raccourci ci-dessous.",
      owner_permissions: "Ouvrez la gestion des permissions et des autorisations avec le raccourci ci-dessous.",
      owner_messages: "Ouvrez la messagerie avec le raccourci ci-dessous.",
      owner_mailings: "Ouvrez la bibliothèque de mailings avec le raccourci ci-dessous.",
      owner_presentations: "Ouvrez la gestion des présentations candidats avec le raccourci ci-dessous.",
      owner_secure_contacts: "Ouvrez les contacts sécurisés avec le raccourci ci-dessous.",
      owner_help: "Ouvrez le centre d’aide avec le raccourci ci-dessous.",
      owner_incidents: "Ouvrez le suivi des incidents avec le raccourci ci-dessous.",
      owner_tech_overview: "Ouvrez l’espace du Pôle 2 avec le raccourci ci-dessous.",
      owner_tech_crm: "Ouvrez le CRM du Pôle 2 avec le raccourci ci-dessous.",
      owner_tech_sourcing: "Ouvrez le sourcing du Pôle 2 avec le raccourci ci-dessous.",
      owner_tech_projects: "Ouvrez les projets et prestations du Pôle 2 avec le raccourci ci-dessous.",
      admin_dashboard: "Ouvrez votre cockpit ADMIN avec le raccourci ci-dessous.",
      admin_authorizations: "Ouvrez vos autorisations actives avec le raccourci ci-dessous.",
      admin_configuration: "Ouvrez la configuration autorisée avec le raccourci ci-dessous.",
      consultant_dashboard: "Ouvrez votre cockpit Consultant avec le raccourci ci-dessous.",
      consultant_pipeline: "Ouvrez votre pipeline de candidatures avec le raccourci ci-dessous.",
      consultant_sourcing: "Ouvrez votre file de sourcing avec le raccourci ci-dessous.",
      consultant_cv_intake: "Ouvrez la validation des CV avec le raccourci ci-dessous.",
      consultant_tech: "Ouvrez l’espace Solutions technologiques avec le raccourci ci-dessous.",
      staff_training: "Ouvrez vos pôles autorisés avec le raccourci ci-dessous.",
      staff_business: "Ouvrez vos pôles autorisés avec le raccourci ci-dessous.",
      company_dashboard: "Ouvrez votre espace entreprise avec le raccourci ci-dessous.",
      company_offers: "Ouvrez vos offres avec le raccourci ci-dessous.",
      company_applications: "Ouvrez les candidatures reçues avec le raccourci ci-dessous.",
      company_presentations: "Ouvrez les présentations confidentielles avec le raccourci ci-dessous.",
      candidate_profile: "Ouvrez votre profil et vos documents avec le raccourci ci-dessous.",
      shared_messages: "Ouvrez votre messagerie avec le raccourci ci-dessous.",
      shared_help: "Ouvrez le centre d’aide avec le raccourci ci-dessous.",
      shared_mailings: "Ouvrez la bibliothèque de mailings avec le raccourci ci-dessous.",
    };
    return { answer: answers[topic], questions: [] };
  }

  const localized: Record<string, WorkspaceAssistantAnswer> = {
    en: { answer: topic === "feature_unavailable" ? "This feature is not included in your active permissions. Ask the OWNER to review your access." : "I found the workspace module matching your request. Open it using the shortcut below.", questions: [] },
    es: { answer: topic === "feature_unavailable" ? "Esta función no está incluida en tus permisos activos. Pide al OWNER que revise tu acceso." : "He identificado el módulo de tu espacio que corresponde a tu solicitud. Ábrelo con el acceso directo siguiente.", questions: [] },
    de: { answer: topic === "feature_unavailable" ? "Diese Funktion ist nicht in Ihren aktiven Berechtigungen enthalten. Bitten Sie den OWNER, Ihren Zugriff zu prüfen." : "Ich habe das passende Modul in Ihrem Arbeitsbereich gefunden. Öffnen Sie es über die folgende Verknüpfung.", questions: [] },
    it: { answer: topic === "feature_unavailable" ? "Questa funzione non rientra nelle autorizzazioni attive del tuo account. Chiedi all’OWNER di verificare l’accesso." : "Ho individuato il modulo corrispondente alla tua richiesta. Aprilo tramite il collegamento seguente.", questions: [] },
    ar: { answer: topic === "feature_unavailable" ? "هذه الميزة غير متاحة ضمن صلاحيات حسابك الحالية. اطلب من OWNER مراجعة صلاحيات الوصول." : "حددت الوحدة المناسبة لطلبك. افتحها من خلال الاختصار أدناه.", questions: [] },
    nl: { answer: topic === "feature_unavailable" ? "Deze functie valt niet onder je actieve machtigingen. Vraag de OWNER om je toegang te controleren." : "Ik heb de werkruimtemodule gevonden die bij je verzoek past. Open deze met de onderstaande snelkoppeling.", questions: [] },
  };
  return localized[locale] ?? localized.en;
}

export function shouldResolveWorkspaceAssistantLocally(topic: WorkspaceAssistantTopic): boolean {
  return topic !== "workspace_navigation" && topic !== "interview_practice";
}

export function buildWorkspaceAssistantRequest(topic: WorkspaceAssistantTopic, locale: string) {
  const safeLocale = /^[a-z]{2}(?:-[A-Z]{2})?$/.test(locale) ? locale : "fr";
  return {
    userPrompt: "Provide general guidance for the selected topic. Ask concise clarifying questions. Do not invent prices, specific services, legal advice, or facts about this platform.",
    jsonSchemaName: "workspace_assistant_reply",
    jsonSchema: ASSISTANT_SCHEMA,
    context: { classification: "MOCK_DATA" as const, isMockData: true },
    geminiAllowedFields: {
      title: "assistant guidance",
      missionType: topic,
      descriptionSummary: "Reply in language code " + safeLocale + ". Provide general guidance without accessing personal or confidential information.",
    },
  };
}

export function normalizeWorkspaceAssistantAnswer(value: unknown): WorkspaceAssistantAnswer | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.answer !== "string") return null;
  const answer = candidate.answer.trim();
  if (answer.length < 10 || answer.length > 1200 || /(?:€|\bEUR\b|\b\d[\d.,]*\s*(?:euros?|€)\b)/i.test(answer)) return null;
  const questions = Array.isArray(candidate.questions)
    ? candidate.questions.filter((question): question is string => typeof question === "string")
      .map((question) => question.trim())
      .filter((question) => question.length > 0 && question.length <= 180 && !/(?:€|\bEUR\b|\b\d[\d.,]*\s*(?:euros?|€)\b)/i.test(question)).slice(0, 3)
    : [];
  return { answer, questions };
}

export function getWorkspaceAssistantSchema() {
  return ASSISTANT_SCHEMA;
}

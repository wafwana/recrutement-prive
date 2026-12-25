import type { Permission } from "@/lib/auth/permissions";

// Rôle ASSISTANT_IA_TECHNIQUE — directive OWNER du 2026-12-25.
// Assistant IA de l'OWNER uniquement : il ne surpasse ni l'OWNER ni Inès.
// L'OWNER détient l'autorité suprême, voit toutes ses actions dans le journal
// d'audit et peut suspendre/révoquer le compte à tout moment (bouton d'arrêt).
export const ASSISTANT_IA_ROLE = "ASSISTANT_IA_TECHNIQUE" as const;
export const ASSISTANT_IA_EMAIL = "assistant@recrutement-prive.com";

// Permissions maximales du rôle, sous validation de l'OWNER : lecture
// candidats/vivier/bibliothèque CV/métiers, intégration CV et contacts
// classés, préparation outreach/offres/présentations, matching transversal,
// sourcing et recherche proactive, dépôt de documents. Toute permission hors
// de cette liste est refusée au rôle, même si elle lui était attribuée.
export const ASSISTANT_IA_ALLOWED_PERMISSIONS = [
  "CANDIDATES_VIEW",
  "CV_INTAKE",
  "CV_LIBRARY",
  "CV_MATCHING",
  "METIERS_DOSSIERS",
  "SOURCING",
  "OFFRES_VIVIER",
  "JOBS_MANAGE",
  "PRESENTATIONS_MANAGE",
  "CRM",
  "ENTERPRISE_OFFER_SOURCING",
  "DOCUMENTS_DEPOSIT",
  "DOCUMENTS_VIEW",
] as const satisfies readonly Permission[];

// Interdits sans exception : rôle OWNER/ADMIN et promotion, permissions,
// rôles, sécurité, authentification, pré-comptabilité, prestations/tarifs,
// honoraires/facturation, sorties d'argent/paiements, suppression définitive,
// publication/mise en production sans autorisation OWNER, secrets.
export const ASSISTANT_IA_FORBIDDEN_PERMISSIONS = [
  "CANDIDATES_MANAGE",
  "ARCHIVAGE",
  "PRE_COMPTABILITE",
  "PRESTATIONS_TARIFS",
  "FACTURATION",
  "COMPANIES_MANAGE",
  "REPORTING",
  "MESSAGING_CLIENTS_ENTERPRISE",
  "PLATFORM_SETTINGS",
  "PARTNERS_MANAGE",
  "TECH_SOLUTIONS_MANAGE",
  "TECH_CRM_MANAGE",
  "TECH_PROJECTS_MANAGE",
  "TECH_SOURCING_MANAGE",
  "TRAINING_REQUESTS_MANAGE",
  "TRAINING_TRAINERS_VIEW",
  "TRAINING_MISSIONS_MANAGE",
  "TRAINING_MATCHING_VIEW",
  "BUSINESS_OPPORTUNITIES_VIEW",
  "BUSINESS_OPPORTUNITIES_MANAGE",
  "BUSINESS_NETWORK_MANAGE",
  "BUSINESS_SOURCING_MANAGE",
  "BUSINESS_FINANCE_VIEW",
  "SECURE_CONTACTS_AUTHORIZE",
] as const satisfies readonly Permission[];

export function isAssistantIaRole(role: string | null | undefined): boolean {
  return role === ASSISTANT_IA_ROLE;
}

export function isAssistantIaAllowedPermission(permission: string): boolean {
  return (ASSISTANT_IA_ALLOWED_PERMISSIONS as readonly string[]).includes(permission);
}

// Attribution par l'OWNER seul, uniquement depuis un compte candidat existant
// (profil préservé) ou réattribution au même rôle. Jamais depuis OWNER,
// ADMIN, CONSULTANT ou ENTREPRISE : aucun chemin de promotion/démotion.
export function canAssignAssistantIa(currentRole: string | null | undefined): boolean {
  return currentRole === "CANDIDAT" || currentRole === ASSISTANT_IA_ROLE;
}

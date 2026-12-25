import { prisma } from "@/lib/prisma";
import type { Role } from "@prisma/client";
import { isAssistantIaAllowedPermission, isAssistantIaRole } from "@/lib/auth/assistant-ia";

export const PERMISSIONS = [
  "CANDIDATES_VIEW",
  "CANDIDATES_MANAGE",
  "CV_INTAKE",
  "CV_LIBRARY",
  "CV_MATCHING",
  "METIERS_DOSSIERS",
  "SOURCING",
  "OFFRES_VIVIER",
  "ARCHIVAGE",
  "PRE_COMPTABILITE",
  "PRESTATIONS_TARIFS",
  "FACTURATION",
  "JOBS_MANAGE",
  "PRESENTATIONS_MANAGE",
  "COMPANIES_MANAGE",
  "CRM",
  "REPORTING",
  "DOCUMENTS_DEPOSIT",
  "DOCUMENTS_VIEW",
  "MESSAGING_CLIENTS_ENTERPRISE",
  "PLATFORM_SETTINGS",
  "ENTERPRISE_OFFER_SOURCING",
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
] as const;

export type Permission = (typeof PERMISSIONS)[number];

// Permissions granulaires par pôle (2, 3, 4) attribuées par l'OWNER seul aux
// ADMIN et CONSULTANT. Aucune n'est accordée par défaut à la création.
// Restent strictement OWNER, jamais délégables : affaires personnelles et
// arbitrage des commissions Pôle 4, vérification des justificatifs formateur
// Pôle 3, création/suspension/révocation des ADMIN et consultants, Ines.
export const POLE_PERMISSION_GROUPS = {
  pole2: ["TECH_SOLUTIONS_MANAGE", "TECH_CRM_MANAGE", "TECH_PROJECTS_MANAGE", "TECH_SOURCING_MANAGE"],
  pole3: ["TRAINING_REQUESTS_MANAGE", "TRAINING_TRAINERS_VIEW", "TRAINING_MISSIONS_MANAGE", "TRAINING_MATCHING_VIEW"],
  pole4: ["BUSINESS_OPPORTUNITIES_VIEW", "BUSINESS_OPPORTUNITIES_MANAGE", "BUSINESS_NETWORK_MANAGE", "BUSINESS_SOURCING_MANAGE", "BUSINESS_FINANCE_VIEW"],
} as const satisfies Record<string, readonly Permission[]>;

const LEGACY_PERMISSION_ALIASES: Record<string, Permission> = {
  CV_IMPORT: "CV_INTAKE",
  MATCHING: "CV_MATCHING",
  ARCHIVING: "ARCHIVAGE",
  PRE_ACCOUNTING: "PRE_COMPTABILITE",
  PRICING_MANAGEMENT: "PRESTATIONS_TARIFS",
};

export async function getUserPermissions(userId: string): Promise<Permission[] | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const record = await prisma.systemSetting.findUnique({
      where: { key: `permissions:${userId}` },
      select: { value: true },
    });
    if (!record) return null;
    const value = record.value;
    if (!Array.isArray(value)) return [];
    const normalized = new Set<string>();
    for (const item of value) {
      if (typeof item !== "string") continue;
      const canonical = LEGACY_PERMISSION_ALIASES[item] || item;
      if ((PERMISSIONS as readonly string[]).includes(canonical)) normalized.add(canonical);
    }
    return [...normalized].filter((item): item is Permission =>
      (PERMISSIONS as readonly string[]).includes(item),
    );
  } catch {
    return null;
  }
}

export async function hasPermission(userId: string, role: Role | string | undefined, permission: Permission): Promise<boolean> {
  if (role === "OWNER") return true;
  // Plafond du rôle ASSISTANT_IA_TECHNIQUE : hors liste autorisée, refus
  // systématique, même si la permission figure dans son enregistrement.
  if (isAssistantIaRole(role) && !isAssistantIaAllowedPermission(permission)) return false;
  const permissions = await getUserPermissions(userId);
  if (permissions === null) return false;
  return permissions.includes(permission);
}

export async function requirePermission(
  userId: string,
  role: Role | string | undefined,
  permission: Permission,
): Promise<boolean> {
  return hasPermission(userId, role, permission);
}

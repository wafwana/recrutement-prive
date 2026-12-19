import { POLE_PERMISSION_GROUPS, type Permission } from "./permissions";

// Garde serveur Pôles 2, 3 et 4 pour ADMIN et CONSULTANT.
// L'OWNER seul crée/désigne/suspend/révoque les ADMIN et consultants et
// attribue leurs permissions (routes /api/owner/admins et
// /api/owner/permissions, strictement OWNER, auditées). Aucune permission
// n'est accordée par défaut. Un ADMIN ne modifie jamais l'OWNER ni ses
// propres droits. Ines est réservée à l'OWNER seul : les ADMIN et
// consultants n'ont que l'assistant générique, limité aux permissions
// ci-dessous. Restent strictement OWNER : affaires personnelles et
// arbitrage des commissions Pôle 4, vérification des justificatifs
// formateur Pôle 3.

export type PoleStaffRole = "OWNER" | "ADMIN" | "CONSULTANT" | string;

export function isPoleStaffRole(role: PoleStaffRole | undefined): boolean {
  return role === "ADMIN" || role === "CONSULTANT";
}

export function canStaffAccessPole(
  role: PoleStaffRole | undefined,
  permissions: readonly Permission[],
  permission: Permission,
): boolean {
  if (role === "OWNER") return true;
  if (!isPoleStaffRole(role)) return false;
  return permissions.includes(permission);
}

export function staffPoleAccess(
  role: PoleStaffRole | undefined,
  permissions: readonly Permission[],
): Record<keyof typeof POLE_PERMISSION_GROUPS, Permission[]> {
  const result = {} as Record<keyof typeof POLE_PERMISSION_GROUPS, Permission[]>;
  for (const [pole, group] of Object.entries(POLE_PERMISSION_GROUPS)) {
    result[pole as keyof typeof POLE_PERMISSION_GROUPS] = group.filter((permission) =>
      canStaffAccessPole(role, permissions, permission),
    );
  }
  return result;
}

// Visibilité stricte par pôle : l'OWNER seul permet la visibilité d'un pôle
// à un ADMIN/consultant, via ses permissions respectives. Autorisé Pôle 2
// uniquement = il ne voit et n'administre que le Pôle 2 selon les
// permissions accordées, aucun autre pôle visible ni accessible
// (interface, assistant et gardes serveur partagent ce calcul).
export function visiblePoles(
  role: PoleStaffRole | undefined,
  permissions: readonly Permission[],
): Array<keyof typeof POLE_PERMISSION_GROUPS> {
  if (role === "OWNER") return Object.keys(POLE_PERMISSION_GROUPS) as Array<keyof typeof POLE_PERMISSION_GROUPS>;
  return staffAssistantPoles(role, permissions);
}

// L'assistant générique des ADMIN/consultants ne propose que les pôles
// couverts par leurs permissions autorisées, jamais Ines ni les modules
// OWNER (gouvernance, finances personnelles, arbitrage).
export function staffAssistantPoles(
  role: PoleStaffRole | undefined,
  permissions: readonly Permission[],
): Array<keyof typeof POLE_PERMISSION_GROUPS> {
  if (!isPoleStaffRole(role)) return [];
  const access = staffPoleAccess(role, permissions);
  return (Object.keys(access) as Array<keyof typeof POLE_PERMISSION_GROUPS>).filter(
    (pole) => access[pole].length > 0,
  );
}

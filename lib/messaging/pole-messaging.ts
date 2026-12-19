import type { Permission } from "@/lib/auth/permissions";
const POLE_PERMISSION_GROUPS = { pole2:["TECH_SOLUTIONS_MANAGE","TECH_CRM_MANAGE","TECH_PROJECTS_MANAGE","TECH_SOURCING_MANAGE"], pole3:["TRAINING_REQUESTS_MANAGE","TRAINING_TRAINERS_VIEW","TRAINING_MISSIONS_MANAGE","TRAINING_MATCHING_VIEW"], pole4:["BUSINESS_OPPORTUNITIES_VIEW","BUSINESS_OPPORTUNITIES_MANAGE","BUSINESS_NETWORK_MANAGE","BUSINESS_SOURCING_MANAGE","BUSINESS_FINANCE_VIEW"] } as const;

// Messagerie directe interne par pôle, passerelle du Pôle 1 : tout reste sur
// la plateforme. Cloisonnement strict : un ADMIN/consultant n'accède qu'aux
// pôles couverts par les permissions que l'OWNER lui a accordées. Avant
// validation OWNER, les identités sont anonymisées (alias par rôle et pôle),
// les coordonnées externes sont bloquées par la modération existante, et les
// notifications ne contiennent ni corps de message ni identité.

export type PoleNumber = 1 | 2 | 3 | 4;

export function parsePole(value: unknown): PoleNumber | null {
  const n = typeof value === "string" ? Number(value) : value;
  return n === 1 || n === 2 || n === 3 || n === 4 ? (n as PoleNumber) : null;
}

export function poleMode(pole: PoleNumber): string {
  return `POLE_${pole}`;
}

export function poleFromMode(mode: string | null | undefined): PoleNumber | null {
  const match = /^POLE_([1-4])$/.exec(mode ?? "");
  return match ? (Number(match[1]) as PoleNumber) : null;
}

export function staffCanAccessPoleMessaging(
  role: string | undefined,
  permissions: readonly Permission[],
  pole: PoleNumber,
): boolean {
  if (role === "OWNER") return true;
  if (role !== "ADMIN" && role !== "CONSULTANT") return false;
  if (pole === 1) return permissions.includes("MESSAGING_CLIENTS_ENTERPRISE");
  const group = POLE_PERMISSION_GROUPS[`pole${pole}` as keyof typeof POLE_PERMISSION_GROUPS];
  return group.some((permission) => permissions.includes(permission));
}

// Paires autorisées : jamais candidat-entreprise en direct (règle Pôle 1),
// jamais externe-externe. Le staff et l'OWNER échangent avec entreprises et
// particuliers ; les externes échangent avec le staff/OWNER du pôle.
export function polePairAllowed(senderRole: string, recipientRole: string): boolean {
  const staff = new Set(["OWNER", "ADMIN", "CONSULTANT"]);
  const external = new Set(["ENTREPRISE", "CANDIDAT", "SPONSOR"]);
  if (staff.has(senderRole) && staff.has(recipientRole)) return true;
  if (staff.has(senderRole) && external.has(recipientRole)) return true;
  if (external.has(senderRole) && staff.has(recipientRole)) return true;
  return false;
}

export function poleAlias(role: string, pole: PoleNumber): string {
  const labels: Record<string, string> = {
    OWNER: "Direction",
    ADMIN: "Administration",
    CONSULTANT: "Consultant",
    ENTREPRISE: "Entreprise",
    CANDIDAT: "Particulier",
    SPONSOR: "Partenaire",
  };
  return `${labels[role] ?? "Interlocuteur"} · Pôle ${pole}`;
}

export function needsOwnerValidation(senderRole: string, recipientRole: string): boolean {
  const external = new Set(["ENTREPRISE", "CANDIDAT", "SPONSOR"]);
  return external.has(senderRole) || external.has(recipientRole);
}

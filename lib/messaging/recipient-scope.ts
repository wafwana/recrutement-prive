/**
 * Returns the recipient roles a signed-in user may discover in the new-message
 * picker. null means OWNER's unrestricted back-office view; an empty array
 * means no new-message recipients are available.
 */
export function getMessageRecipientRoles(
  role: string | undefined,
  canMessageClients = false,
): string[] | null {
  if (role === "OWNER") return null;
  if (role === "ADMIN" || role === "CONSULTANT") {
    return canMessageClients ? ["ENTREPRISE"] : [];
  }
  if (role === "CANDIDAT") return ["OWNER", "ADMIN", "CONSULTANT"];
  if (role === "ENTREPRISE" || role === "SPONSOR") return ["OWNER"];
  return [];
}

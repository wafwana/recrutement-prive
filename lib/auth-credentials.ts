import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password-crypto";
import { isLoginBlockedPendingEmailVerification } from "@/lib/signup-verification";

export async function authenticateCredentials(credentials?: Record<string, unknown> | null) {
  const email = String(credentials?.email ?? "").trim().toLowerCase();
  const password = String(credentials?.password ?? "");
  if (!email || !password) return null;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) return null;

  // Comptes du nouveau flux d'inscription non encore vérifiés par e-mail :
  // connexion refusée (réponse générique, après vérification du mot de passe
  // pour ne pas créer d'oracle). Comptes antérieurs et OWNER/ADMIN non
  // concernés : voir isLoginBlockedPendingEmailVerification.
  if (isLoginBlockedPendingEmailVerification(user)) return null;

  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

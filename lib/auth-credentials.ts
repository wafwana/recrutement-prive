import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password-crypto";

export async function authenticateCredentials(credentials?: Record<string, unknown> | null) {
  const email = String(credentials?.email ?? "").trim().toLowerCase();
  const password = String(credentials?.password ?? "");
  if (!email || !password) return null;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) return null;
  // Bouton d'arrêt OWNER : un compte ASSISTANT_IA_TECHNIQUE suspendu ou
  // révoqué ne peut plus se connecter. Les autres rôles sont inchangés.
  if (user.role === "ASSISTANT_IA_TECHNIQUE" && user.status !== "ACTIVE") return null;

  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

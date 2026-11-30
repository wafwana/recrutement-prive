import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { getMessageRecipientRoles } from "@/lib/messaging/recipient-scope";
import MessageCenter from "./MessageCenter";

export default async function MessagesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");

  const role = session.user.role || undefined;
  const canMessageClients =
    (role === "ADMIN" || role === "CONSULTANT")
      ? await hasPermission(session.user.id, role, "MESSAGING_CLIENTS_ENTERPRISE")
      : false;

  if ((role === "ADMIN" || role === "CONSULTANT") && !canMessageClients) {
    redirect(role === "ADMIN" ? "/espace/admin" : "/espace/consultant");
  }

  const allowedRecipientRoles = getMessageRecipientRoles(role, canMessageClients);
  const users = await prisma.user.findMany({
    where: {
      id: { not: session.user.id },
      status: "ACTIVE",
      ...(allowedRecipientRoles === null ? {} : { role: { in: allowedRecipientRoles as Role[] } }),
    },
    orderBy: [{ name: "asc" }, { email: "asc" }],
    take: 100,
    select: { id: true, name: true, email: true, role: true },
  });

  return (
    <MessageCenter
      currentUserId={session.user.id}
      currentUserRole={role || ""}
      recipients={users}
    />
  );
}

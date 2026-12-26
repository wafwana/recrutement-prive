import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Marquer les alertes Ines comme lues : OWNER seul, revérifié en base.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const me = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, status: true } });
  if (!me || me.role !== "OWNER" || me.status !== "ACTIVE") {
    return NextResponse.json({ error: "Réservé à l'OWNER." }, { status: 403 });
  }
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  const id = typeof body?.id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(body.id) ? body.id : null;
  const updated = await prisma.ownerNotification.updateMany({
    where: { status: "UNREAD", ...(id ? { id } : {}) },
    data: { status: "READ" },
  });
  await prisma.auditLog.create({
    data: { actorUserId: session.user.id, actorRole: "OWNER", action: "OWNER_ALERTES_INES_READ", targetType: "OwnerNotification", targetId: id, details: { count: updated.count } },
  }).catch(() => undefined);
  return NextResponse.json({ ok: true, read: updated.count });
}

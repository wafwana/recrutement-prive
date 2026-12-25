import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  ASSISTANT_IA_ALLOWED_PERMISSIONS,
  ASSISTANT_IA_EMAIL,
  ASSISTANT_IA_ROLE,
  canAssignAssistantIa,
} from "@/lib/auth/assistant-ia";
import { z } from "zod";

// Gestion du rôle ASSISTANT_IA_TECHNIQUE — OWNER seul, revérifié en base.
// Attribution à assistant@recrutement-prive.com, bouton d'arrêt (suspension
// immédiate), réactivation, révocation, journal d'audit visible OWNER seul.
const actionSchema = z.object({
  action: z.enum(["ASSIGN", "SUSPEND", "REACTIVATE", "REVOKE"]),
  reason: z.string().trim().min(5, "Le motif est obligatoire (5 caractères minimum)."),
});

async function requireOwner() {
  const session = getActiveSessionContext() || (await auth());
  if (!session?.user?.id) return null;
  const owner = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, status: true },
  });
  if (!owner || owner.role !== "OWNER" || owner.status !== "ACTIVE") return null;
  return owner.id;
}

async function targetAccount() {
  return prisma.user.findUnique({
    where: { email: ASSISTANT_IA_EMAIL },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
  });
}

export async function GET() {
  const ownerId = await requireOwner();
  if (!ownerId) return NextResponse.json({ error: "Accès réservé à l'OWNER" }, { status: 403 });
  const account = await targetAccount();
  const audit = account
    ? await prisma.auditLog.findMany({
        where: { OR: [{ actorUserId: account.id }, { targetId: account.id, action: { startsWith: "ASSISTANT_IA" } }] },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, actorRole: true, action: true, targetType: true, targetId: true, createdAt: true },
      })
    : [];
  return NextResponse.json({ account, audit, allowedPermissions: ASSISTANT_IA_ALLOWED_PERMISSIONS });
}

export async function POST(request: Request) {
  const ownerId = await requireOwner();
  if (!ownerId) return NextResponse.json({ error: "Accès réservé à l'OWNER" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 }); }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Action ou motif invalide." }, { status: 400 });
  const account = await targetAccount();
  if (!account) return NextResponse.json({ error: "Compte assistant introuvable." }, { status: 404 });
  const { action, reason } = parsed.data;

  try {
    if (action === "ASSIGN") {
      if (!canAssignAssistantIa(account.role)) {
        return NextResponse.json({ error: "Attribution refusée : le compte n'est pas un compte candidat." }, { status: 409 });
      }
      const updated = await prisma.user.update({
        where: { id: account.id },
        data: { role: ASSISTANT_IA_ROLE, status: "ACTIVE" },
        select: { id: true, email: true, role: true, status: true },
      });
      await prisma.systemSetting.upsert({
        where: { key: `permissions:${account.id}` },
        create: { key: `permissions:${account.id}`, value: [...ASSISTANT_IA_ALLOWED_PERMISSIONS] },
        update: { value: [...ASSISTANT_IA_ALLOWED_PERMISSIONS] },
      });
      await prisma.auditLog.create({
        data: { actorUserId: ownerId, actorRole: "OWNER", action: "ASSISTANT_IA_ASSIGN", targetType: "USER", targetId: account.id,
          details: { email: account.email, previousRole: account.role, newRole: ASSISTANT_IA_ROLE, reason } },
      });
      return NextResponse.json({ account: updated });
    }

    if (account.role !== ASSISTANT_IA_ROLE) {
      return NextResponse.json({ error: "Le compte ne porte pas le rôle ASSISTANT_IA_TECHNIQUE." }, { status: 409 });
    }
    if (action === "SUSPEND" || action === "REACTIVATE") {
      const status = action === "SUSPEND" ? "SUSPENDED" : "ACTIVE";
      const updated = await prisma.user.update({
        where: { id: account.id }, data: { status },
        select: { id: true, email: true, role: true, status: true },
      });
      await prisma.auditLog.create({
        data: { actorUserId: ownerId, actorRole: "OWNER", action: `ASSISTANT_IA_${action}`, targetType: "USER", targetId: account.id,
          details: { email: account.email, previousStatus: account.status, newStatus: status, reason } },
      });
      return NextResponse.json({ account: updated });
    }
    // REVOKE : retour au rôle candidat, profil préservé, permissions retirées.
    const updated = await prisma.user.update({
      where: { id: account.id }, data: { role: "CANDIDAT", status: "ACTIVE" },
      select: { id: true, email: true, role: true, status: true },
    });
    await prisma.systemSetting.deleteMany({ where: { key: `permissions:${account.id}` } });
    await prisma.auditLog.create({
      data: { actorUserId: ownerId, actorRole: "OWNER", action: "ASSISTANT_IA_REVOKE", targetType: "USER", targetId: account.id,
        details: { email: account.email, previousRole: ASSISTANT_IA_ROLE, newRole: "CANDIDAT", reason } },
    });
    return NextResponse.json({ account: updated });
  } catch {
    // Fail-closed : migration enum non encore appliquée en production ou base
    // indisponible. Aucun contournement, aucun rôle partiellement attribué.
    return NextResponse.json(
      { error: "Indisponible : appliquer d'abord la migration du rôle en production, puis réessayer." },
      { status: 503 },
    );
  }
}

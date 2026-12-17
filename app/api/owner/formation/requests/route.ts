import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canTransitionTraining } from "@/lib/formation/training";
import { listTrainingRecords, saveTrainingRecords } from "@/lib/formation/request-store";

// Cockpit Pôle 3 réservé OWNER : validation formateur et qualification des
// demandes sont des décisions sensibles (cadrage #422 §10, #457 §3).
async function requireOwner() {
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ error: "Authentification requise." }, { status: 401 }) };
  if (session.user.role !== "OWNER") return { error: NextResponse.json({ error: "Accès réservé à l'OWNER." }, { status: 403 }) };
  return { session: session as { user: { id: string; role: string } } };
}
export async function GET() {
  const guard = await requireOwner();
  if (guard.error) return guard.error;
  return NextResponse.json({ requests: await listTrainingRecords() });
}
export async function PATCH(request: Request) {
  const guard = await requireOwner();
  if (guard.error || !guard.session) return guard.error;
  const body = await request.json().catch(() => null) as { id?: unknown; status?: unknown } | null;
  if (!body || typeof body.id !== "string" || typeof body.status !== "string") {
    return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  }
  const records = await listTrainingRecords();
  const record = records.find((r) => r.id === body.id);
  if (!record) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (!canTransitionTraining(record.status, body.status)) {
    return NextResponse.json({ error: `Transition ${record.status} → ${body.status} non autorisée.` }, { status: 409 });
  }
  const now = new Date().toISOString();
  record.history.push({ status: body.status, actorUserId: guard.session.user.id, at: now });
  record.status = body.status;
  record.updatedAt = now;
  await saveTrainingRecords(records);
  await prisma.auditLog.create({ data: {
    actorUserId: guard.session.user.id, actorRole: "OWNER",
    action: "POLE3_TRAINING_STATUS_CHANGED", targetType: "TrainingRecord", targetId: record.id,
    details: { status: body.status },
  } }).catch(() => undefined);
  return NextResponse.json({ request: record });
}

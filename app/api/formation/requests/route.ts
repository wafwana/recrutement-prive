import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { parseCompanyTrainingInput, parseTrainerApplicationInput } from "@/lib/formation/training";
import { listTrainingRecords, saveTrainingRecords, type TrainingRecord } from "@/lib/formation/request-store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const records = await listTrainingRecords();
  const mine = records.filter((r) => r.userId === session.user.id);
  return NextResponse.json({ requests: mine });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || !session.user.role) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  const records = await listTrainingRecords();
  const now = new Date().toISOString();
  let record: TrainingRecord;

  if (body.kind === "ENTREPRISE") {
    if (session.user.role !== "ENTREPRISE") return NextResponse.json({ error: "Accès entreprise requis." }, { status: 403 });
    let access;
    try { access = await requireCompanyAccess(typeof body.companyId === "string" ? body.companyId : undefined); }
    catch { return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 }); }
    const input = parseCompanyTrainingInput(body);
    if (!input) return NextResponse.json({ error: "Demande de formation incomplète ou invalide." }, { status: 400 });
    record = { id: randomUUID(), kind: "ENTREPRISE", userId: session.user.id, companyId: access.companyId,
      status: "NOUVELLE", payload: { ...input }, history: [{ status: "NOUVELLE", actorUserId: session.user.id, at: now }],
      createdAt: now, updatedAt: now };
  } else if (body.kind === "FORMATEUR") {
    if (session.user.role === "OWNER" || session.user.role === "ADMIN") {
      return NextResponse.json({ error: "Les comptes OWNER/ADMIN ne déposent pas de candidature formateur." }, { status: 403 });
    }
    const input = parseTrainerApplicationInput(body);
    if (!input) return NextResponse.json({ error: "Candidature formateur incomplète ou invalide." }, { status: 400 });
    const pending = records.some((r) => r.kind === "FORMATEUR" && r.userId === session.user.id
      && ["EN_ATTENTE_VERIFICATION", "VALIDEE"].includes(r.status));
    if (pending) return NextResponse.json({ error: "Une candidature formateur est déjà en cours pour ce compte." }, { status: 409 });
    record = { id: randomUUID(), kind: "FORMATEUR", userId: session.user.id, companyId: null,
      status: "EN_ATTENTE_VERIFICATION", payload: { ...input },
      history: [{ status: "EN_ATTENTE_VERIFICATION", actorUserId: session.user.id, at: now }],
      createdAt: now, updatedAt: now };
  } else {
    return NextResponse.json({ error: "Type de demande inconnu." }, { status: 400 });
  }

  await saveTrainingRecords([record, ...records]);
  await prisma.ownerNotification.create({ data: {
    title: record.kind === "ENTREPRISE" ? "Pôle 3 — nouvelle demande de formation entreprise" : "Pôle 3 — nouvelle candidature formateur",
    message: `Demande ${record.id} en statut ${record.status}. Ouvrir le cockpit Pôle 3 pour la qualifier.`,
    senderRole: session.user.role,
  } }).catch(() => undefined);
  await prisma.auditLog.create({ data: {
    actorUserId: session.user.id, actorRole: session.user.role,
    action: record.kind === "ENTREPRISE" ? "POLE3_TRAINING_REQUEST_CREATED" : "POLE3_TRAINER_APPLICATION_CREATED",
    targetType: "TrainingRecord", targetId: record.id,
  } }).catch(() => undefined);
  return NextResponse.json({ request: record }, { status: 201 });
}

import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/security/rate-limit";
import {
  buildInesAnswer,
  buildInesDecisionJournal,
  isInesAvailableForRole,
  parseInesDecisionInput,
  type InesPoleSnapshot,
} from "@/lib/ai/ines-owner";
import { buildInesReadiness } from "@/lib/ai/ines-readiness";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";

// Ines : assistante personnelle OWNER uniquement. Tout autre rôle, ADMIN
// compris, est refusé côté serveur et garde l'assistant générique cloisonné.
async function requireOwner() {
  const session = getActiveSessionContext() || (await auth());
  const actorId = typeof session?.user?.id === "string" ? session.user.id : "";
  const role = session?.user?.role;
  if (!actorId || !isInesAvailableForRole(role)) return null;
  // Revérification en base, fail-closed : le rôle de session ne suffit pas.
  const user = await prisma.user.findUnique({ where: { id: actorId }, select: { role: true } });
  if (!user || !isInesAvailableForRole(user.role)) return null;
  return actorId;
}

async function countSettingEntries(prefix: string): Promise<number> {
  const settings = await prisma.systemSetting.findMany({
    where: { key: { startsWith: prefix } },
    select: { value: true },
  });
  let total = 0;
  for (const setting of settings) {
    if (Array.isArray(setting.value)) total += setting.value.length;
    else if (setting.value && typeof setting.value === "object") total += 1;
  }
  return total;
}

async function loadSnapshot(): Promise<InesPoleSnapshot> {
  const [
    candidates, companies, openJobs, applications, cvIntakesPending,
    prospects, projects, proposals, pole3Requests, pole4Opportunities, unreadNotifications,
    pendingOffers, pendingProfiles, pendingDocuments,
  ] = await Promise.all([
    prisma.candidateProfile.count(),
    prisma.company.count(),
    prisma.job.count({ where: { status: "OPEN" } }),
    prisma.application.count(),
    prisma.cvIntake.count({ where: { status: { in: ["A_ANALYSER", "ANALYSE_EN_COURS", "NON_ANALYSE"] } } }),
    prisma.techProspect.count(),
    prisma.techProject.count(),
    prisma.techProposal.count(),
    countSettingEntries("pole3:"),
    countSettingEntries("pole4:"),
    prisma.ownerNotification.count({ where: { status: "UNREAD" } }),
    prisma.externalJobOpportunity.count({ where: { status: { in: ["QUALIFIED", "MATCHING"] } } }),
    prisma.sourcedCandidate.count({
      where: {
        status: { in: ["DETECTED", "REVIEWING", "MATCHED"] },
        OR: [{ source: { not: "PLATFORM_CV_INTAKE" } }, { consentStatus: "AUTHORIZED" }],
      },
    }),
    prisma.candidateDocument.findMany({
      where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
      orderBy: { createdAt: "asc" },
      take: 20,
      select: { id: true, name: true, docType: true, createdAt: true, candidate: { select: { id: true, user: { select: { name: true } } } } },
    }),
  ]);
  return {
    pole1: { candidates, companies, openJobs, applications, cvIntakesPending },
    pole2: { prospects, projects, proposals },
    pole3: { requests: pole3Requests },
    pole4: { opportunities: pole4Opportunities },
    unreadNotifications,
    trouvaillesPending: pendingOffers + pendingProfiles,
    readiness: buildInesReadiness(),
    pendingDocuments: pendingDocuments.map((d) => ({
      id: d.id, candidateId: d.candidate.id, candidateName: d.candidate.user.name ?? "Candidat",
      docType: d.docType, fileName: d.name, receivedAt: d.createdAt.toLocaleDateString("fr-FR"),
    })),
  };
}

export async function POST(request: Request) {
  const actorId = await requireOwner();
  if (!actorId) {
    return NextResponse.json({ error: "Ines est réservée au compte OWNER." }, { status: 403 });
  }
  const limit = rateLimit(`ines-owner:${actorId}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Limite temporaire atteinte." }, { status: 429 });
  }
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
  const input = body as Record<string, unknown>;

  // Décision OWNER sur une proposition préparée par Ines : journalisée,
  // jamais exécutée par l'assistante elle-même.
  if (input.decision !== undefined || input.proposalId !== undefined) {
    const parsed = parseInesDecisionInput(input);
    if (!parsed) return NextResponse.json({ error: "Décision invalide." }, { status: 400 });
    const journal = buildInesDecisionJournal(parsed.proposalId, parsed.decision);
    await prisma.auditLog.create({
      data: { actorUserId: actorId, actorRole: "OWNER", ...journal },
    });
    return NextResponse.json(
      { ok: true, decision: parsed.decision, proposalId: parsed.proposalId, journaled: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 1000) {
    return NextResponse.json({ error: "Saisissez une demande de 1 à 1000 caractères." }, { status: 400 });
  }
  const snapshot = await loadSnapshot();
  const { answer, proposals } = buildInesAnswer(message, snapshot);
  return NextResponse.json(
    { assistant: "Ines", answer, proposals, provider: "local", providerDataSent: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ingestGlobalCandidates, purgeExpiredPublicSignals, refreshProactiveCandidatePool } from "@/lib/sourcing/ingest";

export async function GET(request: Request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const owner = await prisma.user.findFirst({
    where: { role: "OWNER", status: "ACTIVE" },
    select: { id: true },
  });

  if (!owner) {
    return NextResponse.json({ error: "OWNER actif introuvable." }, { status: 503 });
  }

  // Rétention : purge des signaux publics sans consentement expirés.
  let retention: Awaited<ReturnType<typeof purgeExpiredPublicSignals>> | { purged: number; error: true } = { purged: 0, error: true };
  try {
    retention = await purgeExpiredPublicSignals(owner.id);
  } catch (error) {
    console.warn(JSON.stringify({ event: "cron.global-candidates.retention.failed", error: error instanceof Error ? error.name : "UnknownError" }));
  }

  const result = await ingestGlobalCandidates({
    actorUserId: owner.id,
  });
  const proactive = await refreshProactiveCandidatePool(owner.id);

  console.log(JSON.stringify({
    event: "cron.global-candidates",
    activeSourcesCount: result.activeSourcesCount,
    fetched: result.fetched,
    created: result.created,
    updated: result.updated,
    matched: result.matched,
    fallbackSource: result.fallbackSource,
    purgedExpiredSignals: retention.purged,
    proactiveCandidates: proactive.candidatesEvaluated,
    durationMs: Date.now() - startedAt,
  }));
  return NextResponse.json({ ...result, retention, proactive });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getConfiguredSourcesAsync } from "@/lib/sourcing/global";
import { ingestFranceTravailJobs, ingestGlobalJobs, refreshProactiveCandidatePool } from "@/lib/sourcing/ingest";
import { readBatchOffset, writeBatchOffset } from "@/lib/sourcing/batch-state";
import { selectNextSource } from "@/lib/sourcing/source-rotation";

export async function GET(request: Request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const owner = await prisma.user.findFirst({ where: { role: "OWNER", status: "ACTIVE" }, select: { id: true } });
  if (!owner) return NextResponse.json({ error: "OWNER actif introuvable." }, { status: 503 });

  const sources = await getConfiguredSourcesAsync("RP_GLOBAL_JOB_SOURCES");

  // Source française structurée : France Travail si identifiants serveur
  // configurés (inactif sinon, aucun scraping). Borné à 10 offres par run.
  let franceTravail: Awaited<ReturnType<typeof ingestFranceTravailJobs>> | { configured: true; error: string } | null = null;
  try {
    franceTravail = await ingestFranceTravailJobs(owner.id, { maxItems: 10 });
  } catch (error) {
    franceTravail = { configured: true, error: error instanceof Error ? error.message : "Erreur inconnue" };
    console.warn(JSON.stringify({ event: "cron.global-jobs.france-travail.failed", error: error instanceof Error ? error.name : "UnknownError" }));
  }

  if (!sources.length) {
    console.log(JSON.stringify({ event: "cron.global-jobs", sourceCount: 0, franceTravailConfigured: franceTravail?.configured ?? false, durationMs: Date.now() - startedAt }));
    return NextResponse.json({ ok: true, sourceCount: 0, offers: 0, results: [], franceTravail, message: "Aucune source d’offres configurée." });
  }
  const results = [];
  const sourceRotationKey = "sourcing:global-jobs-source-rotation";
  const sourceOffset = await readBatchOffset(sourceRotationKey, sources.length);
  const rotation = selectNextSource(sources, sourceOffset);
  let sourceCursorSaved = true;

  // One feed and at most two offers per invocation. The offset rotates even if
  // a source fails, so one unavailable feed cannot starve the remaining sources.
  if (rotation.source) {
    try {
      results.push(await ingestGlobalJobs(rotation.source, owner.id, { maxItems: 2 }));
    } catch (error) {
      results.push({ sourceUrl: rotation.source, error: error instanceof Error ? error.message : "Erreur inconnue" });
    } finally {
      try {
        await writeBatchOffset(sourceRotationKey, rotation.nextOffset, rotation.total);
      } catch (error) {
        sourceCursorSaved = false;
        console.warn("[global-jobs] Source rotation checkpoint failed", error instanceof Error ? error.name : "UnknownError");
      }
    }
  }

  let proactive: Awaited<ReturnType<typeof refreshProactiveCandidatePool>> | null = null;
  try {
    proactive = await refreshProactiveCandidatePool(owner.id);
  } catch (error) {
    console.warn("[global-jobs] Proactive candidate pool refresh failed", error);
  }

  console.log(JSON.stringify({
    event: "cron.global-jobs",
    sourceCount: sources.length,
    franceTravailConfigured: franceTravail?.configured ?? false,
    results: results.map((entry) => "error" in entry
      ? { sourceUrl: entry.sourceUrl, error: true }
      : { sourceUrl: entry.sourceUrl, fetched: entry.fetched, created: entry.created, updated: entry.updated, duplicatesSkipped: entry.duplicatesSkipped, qualified: entry.qualified, matched: entry.matched, expired: entry.expired }),
    proactiveCandidates: proactive?.candidatesEvaluated ?? null,
    durationMs: Date.now() - startedAt,
  }));
  return NextResponse.json({ results, franceTravail, proactive, sourceRotation: { sourceCount: rotation.total, selectedIndex: rotation.index, nextOffset: rotation.nextOffset, checkpointSaved: sourceCursorSaved }, batchLimitPerSourceRun: 2 });
}

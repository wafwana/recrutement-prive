import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { z } from "zod";
import { isSafeHttpsUrl } from "@/lib/security/ssrf";
import { hasExplicitConfiguredSources } from "@/lib/sourcing/global";

const configSchema = z.object({
  sourceType: z.enum(["CANDIDATE", "JOB"]).default("CANDIDATE"),
  sources: z.array(z.string().trim().url("Chaque source doit être une URL valide (https://)")).max(20).default([]),
});
const sourceConfig = (sourceType: "CANDIDATE" | "JOB") => sourceType === "JOB"
  ? { envName: "RP_GLOBAL_JOB_SOURCES", key: "sourcing:job_sources", auditAction: "UPDATE_JOB_SOURCING_CONFIG" }
  : { envName: "RP_GLOBAL_CANDIDATE_SOURCES", key: "sourcing:candidate_sources", auditAction: "UPDATE_CANDIDATE_SOURCING_CONFIG" };

function readSavedSources(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.flatMap((item) => {
    if (typeof item !== "string") return [];
    const checked = isSafeHttpsUrl(item);
    return checked.safe && checked.url ? [checked.url] : [];
  }))];
}

async function requireOwnerOrSourcingAccess() {
  const active = getActiveSessionContext();
  const session = active || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : null;
  const role = typeof session?.user?.role === "string" ? session.user.role : null;
  if (!userId || !["OWNER", "ADMIN", "CONSULTANT"].includes(role || "")) return null;
  if (!(await hasPermission(userId, role || undefined, "SOURCING"))) return null;
  return { userId, role };
}

export async function GET() {
  const actor = await requireOwnerOrSourcingAccess();
  if (!actor) return NextResponse.json({ error: "Non autorisé." }, { status: 403 });
  const records = await prisma.systemSetting.findMany({
    where: { key: { in: ["sourcing:candidate_sources", "sourcing:job_sources"] } },
    select: { key: true, value: true, updatedAt: true },
  });
  const byKey = new Map(records.map((record) => [record.key, record]));
  const candidateRecord = byKey.get("sourcing:candidate_sources");
  const jobRecord = byKey.get("sourcing:job_sources");
  const candidateSources = readSavedSources(candidateRecord?.value);
  const jobSources = readSavedSources(jobRecord?.value);
  return NextResponse.json({
    sources: candidateSources,
    candidateSources,
    jobSources,
    updatedAt: candidateRecord?.updatedAt ?? null,
    jobUpdatedAt: jobRecord?.updatedAt ?? null,
    candidateManagedByEnvironment: hasExplicitConfiguredSources("RP_GLOBAL_CANDIDATE_SOURCES"),
    jobManagedByEnvironment: hasExplicitConfiguredSources("RP_GLOBAL_JOB_SOURCES"),
  });
}

export async function POST(request: Request) {
  const actor = await requireOwnerOrSourcingAccess();
  if (!actor) return NextResponse.json({ error: "Non autorisé." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 }); }
  const parsed = configSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "URLs de sources invalides." }, { status: 400 });

  const config = sourceConfig(parsed.data.sourceType);
  if (hasExplicitConfiguredSources(config.envName)) {
    return NextResponse.json({ error: `Les sources sont pilotées par ${config.envName} dans l’environnement serveur. Aucune modification en base n’a été enregistrée.` }, { status: 409 });
  }

  const validSources: string[] = [];
  for (const rawUrl of parsed.data.sources) {
    const checked = isSafeHttpsUrl(rawUrl);
    if (!checked.safe || !checked.url) {
      return NextResponse.json({ error: `URL rejetée pour motif de sécurité : ${checked.reason} (${rawUrl})` }, { status: 400 });
    }
    validSources.push(checked.url);
  }
  const uniqueSources = [...new Set(validSources)];
  await prisma.systemSetting.upsert({
    where: { key: config.key },
    create: { key: config.key, value: uniqueSources },
    update: { value: uniqueSources, updatedAt: new Date() },
  });
  await prisma.auditLog.create({
    data: {
      actorUserId: actor.userId,
      actorRole: actor.role || "STAFF",
      action: config.auditAction,
      targetType: "SYSTEM_SETTING",
      details: {
        sourceType: parsed.data.sourceType,
        sourcesCount: uniqueSources.length,
        sourceHosts: uniqueSources.map((source) => new URL(source).hostname.toLowerCase()),
      },
    },
  });
  return NextResponse.json({ ok: true, sourceType: parsed.data.sourceType, sources: uniqueSources });
}

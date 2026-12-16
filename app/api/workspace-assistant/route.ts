import { NextResponse } from "next/server";
import { auth, getActiveSessionContext } from "@/auth";
import { getUserPermissions, type Permission } from "@/lib/auth/permissions";
import { callGeminiStructured } from "@/lib/ai/gemini";
import { evaluatePrivacyGuardrails } from "@/lib/ai/privacy";
import {
  buildWorkspaceAssistantRequest,
  getWorkspaceAssistantActions,
  getWorkspaceAssistantFallback,
  getWorkspaceAssistantSchema,
  getWorkspaceAssistantTopic,
  normalizeWorkspaceAssistantAnswer,
  shouldResolveWorkspaceAssistantLocally,
  type WorkspaceAssistantRole,
} from "@/lib/ai/workspace-assistant";
import { getGuidedWorkspaceAnswer } from "@/lib/ai/workspace-guided-workflows";
import { getOwnerCopilotResult } from "@/lib/ai/owner-platform-copilot";
import { rateLimit } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/prisma";
import { taxonomyCodesForIds } from "@/lib/taxonomy/resolve";
import {
  buildCandidateDossierAnswer,
  buildCompanyDossierAnswer,
  buildMinimizedProviderPayload,
  buildOperationsAnswer,
  detectAssistantDossierIntent,
  type CandidateDossierSnapshot,
  type CompanyDossierSnapshot,
  type OperationsSnapshot,
} from "@/lib/ai/assistant-dossier";

const ALLOWED_ROLES: readonly WorkspaceAssistantRole[] = [
  "OWNER",
  "ADMIN",
  "CONSULTANT",
  "ENTREPRISE",
  "CANDIDAT",
];
const SUPPORTED_LOCALES = new Set(["fr", "en", "es", "de", "it", "ar", "nl"]);


async function loadCandidateSnapshot(actorId: string): Promise<CandidateDossierSnapshot | null> {
  const profile = await prisma.candidateProfile.findUnique({
    where: { userId: actorId },
    select: {
      id: true, headline: true, bio: true, location: true, skills: true,
      experienceYears: true, subCategoryIds: true,
      primaryCategory: { select: { code: true } },
    },
  });
  if (!profile) return null;
  const [documents, applications] = await Promise.all([
    prisma.candidateDocument.findMany({ where: { candidateId: profile.id }, select: { docType: true } }),
    prisma.application.findMany({
      where: { candidateId: profile.id, userId: actorId },
      select: { status: true, job: { select: { title: true, jobCategory: { select: { code: true } }, subCategory: { select: { code: true } } } } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
  ]);
  const applicationsByStatus: Record<string, number> = {};
  for (const application of applications) {
    applicationsByStatus[application.status] = (applicationsByStatus[application.status] ?? 0) + 1;
  }
  return {
    exists: true,
    headlinePresent: Boolean(profile.headline?.trim()),
    bioPresent: Boolean(profile.bio?.trim()),
    locationPresent: Boolean(profile.location?.trim()),
    skillsCount: Array.isArray(profile.skills) ? profile.skills.filter((v) => typeof v === "string" && v.trim()).length : 0,
    experienceYears: profile.experienceYears,
    sectorCode: profile.primaryCategory?.code ?? null,
    subCategoryCodes: await taxonomyCodesForIds(
      Array.isArray(profile.subCategoryIds) ? profile.subCategoryIds.filter((v): v is string => typeof v === "string") : [],
    ),
    hasCvDocument: documents.some((doc) => doc.docType === "CV"),
    documentsCount: documents.length,
    applicationsByStatus,
    applicationJobs: applications.map((application) => ({
      title: application.job.title,
      status: application.status,
      categoryCode: application.job.jobCategory?.code ?? null,
      subCategoryCode: application.job.subCategory?.code ?? null,
    })),
  };
}

async function loadCompanySnapshot(actorId: string): Promise<CompanyDossierSnapshot | null> {
  const memberships = await prisma.companyMember.findMany({
    where: { userId: actorId },
    select: { companyId: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length !== 1) return null;
  const companyId = memberships[0].companyId;
  const jobs = await prisma.job.findMany({
    where: { companyId },
    select: { status: true, jobCategory: { select: { code: true } }, _count: { select: { applications: true } } },
  });
  const applications = await prisma.application.findMany({
    where: { job: { companyId } },
    select: { status: true },
  });
  const jobsByStatus: Record<string, number> = {};
  const jobCategoryCodes = new Set<string>();
  for (const job of jobs) {
    jobsByStatus[job.status] = (jobsByStatus[job.status] ?? 0) + 1;
    if (job.jobCategory?.code) jobCategoryCodes.add(job.jobCategory.code);
  }
  const applicationsByStatus: Record<string, number> = {};
  for (const application of applications) {
    applicationsByStatus[application.status] = (applicationsByStatus[application.status] ?? 0) + 1;
  }
  return { exists: true, jobsByStatus, applicationsByStatus, jobCategoryCodes: [...jobCategoryCodes] };
}

async function loadOperationsSnapshot(): Promise<OperationsSnapshot> {
  const [candidates, companies, openJobs, applications, cvIntakesPending] = await Promise.all([
    prisma.candidateProfile.count(),
    prisma.company.count(),
    prisma.job.count({ where: { status: "OPEN" } }),
    prisma.application.count(),
    prisma.cvIntake.count({ where: { status: { in: ["A_ANALYSER", "ANALYSE_EN_COURS", "NON_ANALYSE"] } } }),
  ]);
  return { candidates, companies, openJobs, applications, cvIntakesPending };
}

export async function POST(request: Request) {
  const session = getActiveSessionContext() || await auth();
  const actorId = typeof session?.user?.id === "string" ? session.user.id : "";
  const role = session?.user?.role;
  if (!actorId || typeof role !== "string" || !ALLOWED_ROLES.includes(role as WorkspaceAssistantRole)) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const limit = rateLimit(`workspace-assistant:${actorId}`, 12, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Limite temporaire atteinte. Réessayez dans quelques instants." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))) } },
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) {
    return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
  }
  let body: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 4096) {
      return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
    }
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 1000) {
    return NextResponse.json({ error: "Saisissez une demande de 1 à 1000 caractères." }, { status: 400 });
  }
  const locale = typeof input.locale === "string" && SUPPORTED_LOCALES.has(input.locale)
    ? input.locale
    : "fr";

  const permissions: Permission[] = role === "ADMIN" || role === "CONSULTANT"
    ? (await getUserPermissions(actorId)) ?? []
    : [];
  const topic = getWorkspaceAssistantTopic(role as WorkspaceAssistantRole, message, permissions);
  const fallback = getGuidedWorkspaceAnswer(
    role as WorkspaceAssistantRole,
    topic,
    message,
    getWorkspaceAssistantFallback(locale, topic),
  );
  const actions = getWorkspaceAssistantActions(role as WorkspaceAssistantRole, topic, permissions);

  // Au-delà de la navigation : dossier réel selon le rôle, traitement local.
  // Aucune donnée personnelle n'est envoyée à un fournisseur externe, même
  // avec consentement : la réponse locale suffit (minimisation). Le payload
  // minimisé n'est construit que pour prouver le périmètre autorisé.
  const dossierIntent = detectAssistantDossierIntent(role as WorkspaceAssistantRole, message);
  if (dossierIntent) {
    const consentToProvider = input.consentToProvider === true;
    let dossierAnswer = null;
    if (role === "CANDIDAT" || (role === "OWNER" && dossierIntent !== "operations_overview")) {
      const snapshot = await loadCandidateSnapshot(actorId);
      buildMinimizedProviderPayload(snapshot, consentToProvider);
      dossierAnswer = buildCandidateDossierAnswer(dossierIntent, snapshot);
    } else if (role === "ENTREPRISE") {
      dossierAnswer = buildCompanyDossierAnswer(dossierIntent, await loadCompanySnapshot(actorId));
    } else {
      const authorized =
        role === "OWNER" ||
        (role === "ADMIN" && permissions.some((permission) => ["REPORTING", "CANDIDATES_VIEW", "CANDIDATES_MANAGE"].includes(permission))) ||
        (role === "CONSULTANT" && permissions.some((permission) => ["SOURCING", "CV_INTAKE"].includes(permission)));
      dossierAnswer = buildOperationsAnswer(authorized ? await loadOperationsSnapshot() : null);
    }
    return NextResponse.json(
      { ...dossierAnswer, actions, provider: "local", dossierIntent, providerDataSent: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const ownerCopilot = getOwnerCopilotResult(role as WorkspaceAssistantRole, message);
  if (ownerCopilot) {
    return NextResponse.json(
      { answer: ownerCopilot.answer, questions: ownerCopilot.questions, actions, ownerCopilot: true, intent: ownerCopilot.intent, nextSteps: ownerCopilot.nextSteps, provider: "local" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  // Navigation is deterministic: return the verified OWNER destination directly
  // instead of asking Gemini to improvise or repeat generic welcome guidance.
  if (shouldResolveWorkspaceAssistantLocally(topic)) {
    return NextResponse.json(
      { ...fallback, actions, provider: "local" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const aiRequest = buildWorkspaceAssistantRequest(topic, locale);
  const guardrail = evaluatePrivacyGuardrails(
    "gemini",
    aiRequest.context,
    aiRequest.userPrompt,
    false,
    aiRequest.geminiAllowedFields,
  );
  if (!guardrail.allowed || !guardrail.sanitizedPrompt) {
    return NextResponse.json({ ...fallback, actions, provider: "local" }, { headers: { "Cache-Control": "no-store" } });
  }

  const generated = process.env.GEMINI_API_KEY
    ? await callGeminiStructured<unknown>({
        ...aiRequest,
        userPrompt: guardrail.sanitizedPrompt,
        jsonSchema: getWorkspaceAssistantSchema(),
      })
    : null;
  const answer = normalizeWorkspaceAssistantAnswer(generated);
  return NextResponse.json({
    ...(answer ?? fallback),
    actions,
    provider: answer ? "gemini" : "local",
  }, { headers: { "Cache-Control": "no-store" } });
}

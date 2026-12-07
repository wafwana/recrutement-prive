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

const ALLOWED_ROLES: readonly WorkspaceAssistantRole[] = [
  "OWNER",
  "ADMIN",
  "CONSULTANT",
  "ENTREPRISE",
  "CANDIDAT",
];
const SUPPORTED_LOCALES = new Set(["fr", "en", "es", "de", "it", "ar", "nl"]);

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

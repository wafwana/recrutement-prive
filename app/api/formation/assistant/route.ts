import { NextResponse } from "next/server";
import { requireCompanyAccess } from "@/lib/company-access";
import { auditFoundation, getFoundationsActor, withFoundations } from "@/lib/formation/foundations-server";
import { buildFormationAssistantAnswer } from "@/lib/formation/assistant";
import { loadFormationAssistantSnapshot } from "@/lib/formation/matching-server";

// Assistant Pôle 3 local et déterministe : snapshot selon le rôle réel
// revérifié en base (OWNER agrégats, ENTREPRISE sa seule société via
// requireCompanyAccess, formateur son profil, salarié ses formations).
// Fail-closed : aucun périmètre applicable = 403, tables absentes = 503
// existant. Aucune donnée vers un fournisseur IA ; le message n'est ni
// journalisé ni conservé, seul l'intent est audité.
export async function POST(request: Request) {
  return withFoundations(async () => {
    const actor = await getFoundationsActor();
    if (!actor) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 1000) {
      return NextResponse.json({ error: "Message requis (1000 caractères maximum)." }, { status: 400 });
    }
    let companyId: string | undefined;
    if (actor.role === "ENTREPRISE") {
      try {
        companyId = (await requireCompanyAccess(
          typeof body?.companyId === "string" ? body.companyId : undefined,
        )).companyId;
      } catch {
        return NextResponse.json({ error: "Accès à cette entreprise refusé." }, { status: 403 });
      }
    }
    const loaded = await loadFormationAssistantSnapshot(actor, companyId);
    if (!loaded) {
      return NextResponse.json(
        { error: "Aucun périmètre formation associé à ce compte." }, { status: 403 },
      );
    }
    const result = buildFormationAssistantAnswer({
      scope: loaded.scope,
      message,
      snapshot: loaded.snapshot,
      consentToExternalPayload: body?.consentToExternalPayload === true,
    });
    await auditFoundation(actor, "POLE3_ASSISTANT_USED", "FormationAssistant", loaded.scope, {
      intent: result.intent, refused: result.refused,
    });
    return NextResponse.json({ available: true, scope: loaded.scope, ...result });
  });
}

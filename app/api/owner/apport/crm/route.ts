import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildAgenda, diagnosticProgress, parseDiagnosticState } from "@/lib/apport-affaires/crm";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";

// CRM Pôle 4 : agenda relances/tâches classé par échéance et diagnostic
// entreprise outillé en 10 étapes (constaté/déclaré/estimé/objectif par
// étape, stocké sans migration dans le réglage système du dossier).
// Strictement OWNER, aucun envoi automatique.

const diagKey = (id: string) => `pole4:diagnostic:${id}`;

export async function GET(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const opportunityId = new URL(request.url).searchParams.get("opportunityId");
    if (opportunityId) {
      const opportunity = await prisma.businessOpportunity.findUnique({
        where: { id: opportunityId }, select: { id: true, reference: true },
      });
      if (!opportunity) return NextResponse.json({ error: "Opportunité introuvable." }, { status: 404 });
      const setting = await prisma.systemSetting.findUnique({ where: { key: diagKey(opportunityId) } }).catch(() => null);
      const diagnostic = parseDiagnosticState(setting?.value);
      return NextResponse.json({ available: true, diagnostic, progress: diagnosticProgress(diagnostic) });
    }
    const exchanges = await prisma.businessExchange.findMany({
      where: { status: "A_FAIRE" }, orderBy: { dueAt: "asc" }, take: 300,
    });
    const opportunities = await prisma.businessOpportunity.findMany({
      where: { id: { in: [...new Set(exchanges.map((e) => e.opportunityId))] } },
      select: { id: true, reference: true },
    });
    const agenda = buildAgenda(exchanges, new Map(opportunities.map((o) => [o.id, o.reference])));
    return NextResponse.json({ available: true, agenda });
  });
}

export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;

    if (body?.action === "diagnostic") {
      const opportunityId = typeof body.opportunityId === "string" ? body.opportunityId : "";
      const opportunity = await prisma.businessOpportunity.findUnique({
        where: { id: opportunityId }, select: { id: true, reference: true },
      });
      if (!opportunity) return NextResponse.json({ error: "Opportunité introuvable." }, { status: 404 });
      const diagnostic = parseDiagnosticState(body.diagnostic);
      diagnostic.updatedAt = new Date().toISOString();
      await prisma.systemSetting.upsert({
        where: { key: diagKey(opportunityId) },
        create: { key: diagKey(opportunityId), value: diagnostic as never },
        update: { value: diagnostic as never },
      });
      const progress = diagnosticProgress(diagnostic);
      await auditPole4(actor, "POLE4_DIAGNOSTIC_UPDATED", "BusinessOpportunity", opportunityId,
        { reference: opportunity.reference, done: progress.done, total: progress.total });
      return NextResponse.json({ available: true, diagnostic, progress });
    }

    if (body?.action === "exchange-status") {
      const exchangeId = typeof body.exchangeId === "string" ? body.exchangeId : "";
      const to = typeof body.to === "string" ? body.to : "";
      if (!["FAIT", "ANNULE", "A_FAIRE"].includes(to)) {
        return NextResponse.json({ error: "Statut de tâche invalide." }, { status: 400 });
      }
      const exchange = await prisma.businessExchange.findUnique({ where: { id: exchangeId } });
      if (!exchange) return NextResponse.json({ error: "Tâche introuvable." }, { status: 404 });
      const dueAt = typeof body.dueAt === "string" && body.dueAt ? new Date(body.dueAt) : exchange.dueAt;
      if (dueAt && Number.isNaN(dueAt.getTime())) return NextResponse.json({ error: "Échéance invalide." }, { status: 400 });
      const updated = await prisma.businessExchange.update({
        where: { id: exchangeId },
        data: { status: to, dueAt, doneAt: to === "FAIT" ? new Date() : null },
      });
      if (to === "A_FAIRE" && dueAt) {
        await prisma.businessOpportunity.update({
          where: { id: exchange.opportunityId },
          data: { nextAction: exchange.title, nextActionAt: dueAt },
        }).catch(() => undefined);
      }
      await auditPole4(actor, "POLE4_EXCHANGE_STATUS", "BusinessExchange", exchangeId, { to });
      return NextResponse.json({ available: true, exchange: updated });
    }

    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  });
}

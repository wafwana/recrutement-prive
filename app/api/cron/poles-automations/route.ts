import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  polesAutomationDedupeTitle,
  polesAutomationMessage,
  polesAutomationTotal,
  profitabilityAlert,
  type PolesAutomationCounts,
} from "@/lib/automations/poles";

// Toile d'araignée Pôles 2-3-4, horaire décalé : signaux réels comptés,
// notification OWNER dédupliquée par jour, aucun contact automatique,
// aucune donnée inventée. Tables P3/P4 absentes = compteur indisponible
// signalé, jamais simulé.
export async function GET(request: Request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 3600_000);
  const counts: PolesAutomationCounts = {
    pole2NextActionsDue: 0, pole2MilestonesDue: 0, pole2TasksDue: 0,
    pole3TrainerDocsPending: 0, pole3MissionsUnassigned: 0, pole3SessionsSoon: 0,
    pole4ExchangesDue: 0, pole4InvoicesOverdue: 0,
    pole4CommissionsToValidate: 0, pole4MatchesProposed: 0,
  };
  const unavailable: string[] = [];
  const run = async (label: string, fn: () => Promise<void>) => {
    try { await fn(); } catch (error) {
      unavailable.push(label);
      console.warn(JSON.stringify({ event: "cron.poles-automations.part.failed", part: label, error: error instanceof Error ? error.name : "UnknownError" }));
    }
  };
  await run("pole2", async () => {
    counts.pole2NextActionsDue = await prisma.techProspect.count({ where: { nextActionAt: { lte: now }, status: { notIn: ["SIGNE", "ABANDONNE"] } } });
    counts.pole2MilestonesDue = await prisma.techProjectMilestone.count({ where: { dueAt: { lte: soon }, completedAt: null } });
    counts.pole2TasksDue = await prisma.techProjectTask.count({ where: { dueAt: { lte: soon }, completedAt: null } });
  });
  await run("pole3", async () => {
    counts.pole3TrainerDocsPending = await prisma.trainerDocument.count({ where: { reviewStatus: "EN_ATTENTE" } });
    counts.pole3MissionsUnassigned = await prisma.trainingMission.count({ where: { status: "A_ASSIGNER" } });
    counts.pole3SessionsSoon = await prisma.trainingSession.count({ where: { status: "PLANIFIEE", startsAt: { gte: now, lte: soon } } });
  });
  await run("pole4", async () => {
    counts.pole4ExchangesDue = await prisma.businessExchange.count({ where: { status: "A_FAIRE", dueAt: { lte: now } } });
    counts.pole4InvoicesOverdue = await prisma.businessInvoice.count({ where: { status: { in: ["EMISE", "EN_ATTENTE_PAIEMENT", "EN_RETARD", "PARTIELLEMENT_PAYEE"] }, dueAt: { lt: now } } });
    counts.pole4CommissionsToValidate = await prisma.businessCommission.count({ where: { status: "A_VALIDER" } });
    counts.pole4MatchesProposed = await prisma.businessMatch.count({ where: { status: "PROPOSE" } });
  });
  let profitability: string | null = null;
  await run("rentabilite", async () => {
    const { getOwnerBillingLegalSettings } = await import("@/lib/owner/billing-legal-settings");
    const legal = await getOwnerBillingLegalSettings();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const [recruitment, business, countries] = await Promise.all([
      prisma.recruitmentInvoice.aggregate({ where: { issuedAt: { gte: yearStart }, status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } }, _sum: { amountHt: true } }),
      prisma.businessInvoice.aggregate({ where: { issuedAt: { gte: yearStart }, status: { in: ["EMISE", "EN_ATTENTE_PAIEMENT", "PARTIELLEMENT_PAYEE", "PAYEE", "EN_RETARD"] } }, _sum: { amountHt: true } }).catch(() => ({ _sum: { amountHt: 0 } })),
      prisma.businessOpportunity.findMany({ where: { country: { not: null } }, distinct: ["country"], select: { country: true } }).catch(() => []),
    ]);
    profitability = profitabilityAlert({
      annualTurnoverHt: (recruitment._sum.amountHt ?? 0) + (business._sum.amountHt ?? 0) + legal.annualRevenueOutsidePlatform,
      annualNetProfitEstimate: legal.annualNetProfitEstimate,
      companyTransitionReviewRevenue: legal.companyTransitionReviewRevenue,
      companyTransitionReviewProfit: legal.companyTransitionReviewProfit,
      countries: countries.length,
    });
  });
  const total = polesAutomationTotal(counts);
  let notified = false;
  if (total > 0 || profitability) {
    const title = polesAutomationDedupeTitle(now.toISOString().slice(0, 10));
    const existing = await prisma.ownerNotification.findFirst({ where: { title }, select: { id: true } });
    if (!existing) {
      await prisma.ownerNotification.create({
        data: { title, message: [polesAutomationMessage(counts), profitability].filter(Boolean).join(" · "), senderRole: "SYSTEM" },
      });
      notified = true;
    }
  }
  console.log(JSON.stringify({ event: "cron.poles-automations", ...counts, total, notified, unavailable, durationMs: Date.now() - startedAt }));
  return NextResponse.json({ ok: true, counts, total, notified, unavailable, profitabilityAlert: Boolean(profitability) });
}

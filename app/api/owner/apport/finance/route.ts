import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canTransitionCommission, parseCommissionInput } from "@/lib/apport-affaires/business";
import { canTransitionFinance } from "@/lib/apport-affaires/parcours";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";
import { apportContent, notifyUserAsync } from "@/lib/notifications/service";

// Commissions, honoraires, contrats, factures et paiements Pôle 4.
// Aucun taux par défaut : une commission proportionnelle exige taux +
// assiette contractualisés avant l'opération. Validation/arbitrage OWNER.

function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000_000 ? n : null;
}
function str(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}
function dateOrNull(value: unknown): Date | null {
  if (typeof value !== "string" || !value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const opportunityId = typeof body?.opportunityId === "string" ? body.opportunityId : "";
    const opportunity = await prisma.businessOpportunity.findUnique({ where: { id: opportunityId } });
    if (!opportunity) return NextResponse.json({ error: "Opportunité introuvable." }, { status: 404 });

    if (body?.action === "commission") {
      const input = parseCommissionInput(body);
      if (!input) {
        return NextResponse.json(
          { error: "Commission invalide : forfait avec montant, ou proportionnelle avec taux et assiette contractualisés. Aucun taux par défaut." },
          { status: 400 },
        );
      }
      const commission = await prisma.businessCommission.create({
        data: {
          opportunityId, beneficiaryKind: input.beneficiaryKind,
          beneficiaryUserId: input.beneficiaryKind === "OWNER" ? actor.userId
            : input.beneficiaryKind === "APPORTEUR" ? opportunity.ownerUserId : null,
          referrerProfileId: input.beneficiaryKind === "APPORTEUR" ? opportunity.referrerProfileId : null,
          type: input.type, amount: input.amount, ratePercent: input.ratePercent,
          baseAmount: input.baseAmount, baseDescription: input.baseDescription,
          trigger: input.trigger, contractRef: input.contractRef, currency: input.currency,
          status: "PREVUE", dueAt: input.dueAt,
        },
      });
      await auditPole4(actor, "POLE4_COMMISSION_CREATED", "BusinessCommission", commission.id,
        { opportunityId, type: commission.type, beneficiaryKind: commission.beneficiaryKind });
      return NextResponse.json({ available: true, commission }, { status: 201 });
    }

    if (body?.action === "contract") {
      const title = str(body.title, 300);
      if (!title) return NextResponse.json({ error: "Titre du contrat requis." }, { status: 400 });
      const status = str(body.status, 40) || "BROUILLON";
      if (!["BROUILLON", "EN_NEGOCIATION", "SIGNE", "EN_COURS", "TERMINE", "RESILIE", "LITIGIEUX"].includes(status)) {
        return NextResponse.json({ error: "Statut de contrat invalide." }, { status: 400 });
      }
      const contract = await prisma.businessContract.create({
        data: {
          opportunityId, title, reference: str(body.reference, 200), parties: str(body.parties, 500),
          amount: num(body.amount), currency: str(body.currency, 3)?.toUpperCase() || "EUR",
          status, signedAt: dateOrNull(body.signedAt), documentRef: str(body.documentRef, 500),
        },
      });
      await auditPole4(actor, "POLE4_CONTRACT_CREATED", "BusinessContract", contract.id, { opportunityId, status });
      return NextResponse.json({ available: true, contract }, { status: 201 });
    }

    if (body?.action === "invoice") {
      const reference = str(body.reference, 200) || str(body.title, 200);
      const amountHt = num(body.amountHt) ?? num(body.amount);
      if (!reference || amountHt === null) return NextResponse.json({ error: "Référence et montant HT requis." }, { status: 400 });
      const status = str(body.status, 40) || "BROUILLON";
      if (!["BROUILLON", "EMISE", "EN_ATTENTE_PAIEMENT", "PAYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD", "ANNULEE", "LITIGIEUSE"].includes(status)) {
        return NextResponse.json({ error: "Statut de facture invalide." }, { status: 400 });
      }
      const invoice = await prisma.businessInvoice.create({
        data: {
          opportunityId, reference, kind: str(body.kind, 40) || "HONORAIRES",
          contractId: str(body.contractId, 60), commissionId: str(body.commissionId, 60),
          amountHt, amountTtc: num(body.amountTtc),
          currency: str(body.currency, 3)?.toUpperCase() || "EUR", status,
          issuedAt: dateOrNull(body.issuedAt) || (status !== "BROUILLON" ? new Date() : null),
          dueAt: dateOrNull(body.dueAt),
        },
      });
      await auditPole4(actor, "POLE4_INVOICE_CREATED", "BusinessInvoice", invoice.id, { opportunityId, status });
      return NextResponse.json({ available: true, invoice }, { status: 201 });
    }

    if (body?.action === "payment") {
      const amount = num(body.amount);
      const direction = str(body.direction, 40);
      if (amount === null || !direction || !["ENCAISSEMENT", "REVERSEMENT"].includes(direction)) {
        return NextResponse.json({ error: "Montant et sens (encaissement/reversement) requis." }, { status: 400 });
      }
      const status = str(body.status, 40) || "PREVU";
      if (!["PREVU", "ENCAISSE", "REVERSE", "ECHOUE", "ANNULE"].includes(status)) {
        return NextResponse.json({ error: "Statut de paiement invalide." }, { status: 400 });
      }
      const payment = await prisma.businessPayment.create({
        data: {
          opportunityId, invoiceId: str(body.invoiceId, 60), direction, amount,
          currency: str(body.currency, 3)?.toUpperCase() || "EUR", status,
          method: str(body.method, 80), reference: str(body.reference, 200),
          dueAt: dateOrNull(body.dueAt),
          paidAt: dateOrNull(body.paidAt) || (status === "ENCAISSE" || status === "REVERSE" ? new Date() : null),
        },
      });
      await auditPole4(actor, "POLE4_PAYMENT_CREATED", "BusinessPayment", payment.id,
        { opportunityId, direction, status });
      return NextResponse.json({ available: true, payment }, { status: 201 });
    }

    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  });
}

// Arbitrage OWNER : commissions, contrats, factures, paiements et litiges,
// transitions fermées, validation tracée. Aucun taux par défaut.
export async function PATCH(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const id = typeof body?.id === "string" ? body.id : "";
    const entity = typeof body?.entity === "string" ? body.entity : "commission";
    const toStatus = typeof body?.to === "string" ? body.to : "";
    if (entity !== "commission") {
      const delegate = entity === "contract" ? prisma.businessContract
        : entity === "invoice" ? prisma.businessInvoice
        : entity === "payment" ? prisma.businessPayment : null;
      if (!delegate) return NextResponse.json({ error: "Entité financière inconnue." }, { status: 400 });
      const current = await (delegate as any).findUnique({ where: { id } });
      if (!current) return NextResponse.json({ error: "Élément financier introuvable." }, { status: 404 });
      if (!canTransitionFinance(entity, current.status, toStatus)) {
        return NextResponse.json({ error: `Transition interdite : ${current.status} → ${toStatus || "?"}.` }, { status: 409 });
      }
      const data: Record<string, unknown> = { status: toStatus };
      if (entity === "contract" && toStatus === "SIGNE" && !current.signedAt) data.signedAt = new Date();
      if (entity === "invoice" && toStatus === "EMISE" && !current.issuedAt) data.issuedAt = new Date();
      if (entity === "payment" && ["ENCAISSE", "REVERSE"].includes(toStatus) && !current.paidAt) data.paidAt = new Date();
      const updated = await (delegate as any).update({ where: { id }, data });
      await auditPole4(actor, "POLE4_FINANCE_TRANSITION", entity, id, { from: current.status, to: toStatus });
      return NextResponse.json({ available: true, [entity]: updated });
    }
    const commission = await prisma.businessCommission.findUnique({ where: { id } });
    if (!commission) return NextResponse.json({ error: "Commission introuvable." }, { status: 404 });
    const to = typeof body?.to === "string" ? body.to : "";
    if (!canTransitionCommission(commission.status, to)) {
      return NextResponse.json({ error: `Transition de commission interdite : ${commission.status} → ${to || "?"}.` }, { status: 409 });
    }
    const updated = await prisma.businessCommission.update({
      where: { id },
      data: {
        status: to,
        validatedByUserId: to === "VALIDEE" ? actor.userId : commission.validatedByUserId,
        validatedAt: to === "VALIDEE" ? new Date() : commission.validatedAt,
        decisionNote: str(body?.decisionNote, 2000) ?? commission.decisionNote,
      },
    });
    await auditPole4(actor, "POLE4_COMMISSION_TRANSITION", "BusinessCommission", id,
      { from: commission.status, to });
    if (commission.beneficiaryKind === "APPORTEUR" && commission.beneficiaryUserId) {
      notifyUserAsync(commission.beneficiaryUserId, "apport",
        apportContent(`commission : ${to.toLowerCase()}`), { dedupeKey: `pole4:commission:${id}:${to}` });
    }
    return NextResponse.json({ available: true, commission: updated });
  });
}

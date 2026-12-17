import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditPole4, pole4RateGuard, readPole4Json, requireOwnerActor, withPole4 } from "@/lib/apport-affaires/server";
import { buildPole4Invoice } from "@/lib/apport-affaires/facturation";
import { getOwnerBillingLegalSettings } from "@/lib/owner/billing-legal-settings";

// Facturation Pôle 4 par passerelle Pôle 1, adaptée apporteur.
export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const commissionId = typeof body?.commissionId === "string" ? body.commissionId : "";
    if (!commissionId) return NextResponse.json({ error: "Commission requise." }, { status: 400 });
    const commission = await prisma.businessCommission.findUnique({ where: { id: commissionId } });
    if (!commission) return NextResponse.json({ error: "Commission introuvable." }, { status: 404 });
    const opportunity = await prisma.businessOpportunity.findUnique({
      where: { id: commission.opportunityId },
      select: { id: true, reference: true, domain: true, country: true, title: true },
    });
    if (!opportunity) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    const referrerProfile = commission.referrerProfileId
      ? await prisma.referrerProfile.findUnique({ where: { id: commission.referrerProfileId }, select: { displayCode: true } })
      : null;
    if (!["VALIDEE", "A_VALIDER"].includes(commission.status)) {
      return NextResponse.json({ error: "Commission non facturable en l’état." }, { status: 409 });
    }
    const dueAt = typeof body?.dueAt === "string" && !Number.isNaN(new Date(body.dueAt).getTime())
      ? new Date(body.dueAt) : commission.dueAt ?? new Date(Date.now() + 30 * 86400000);
    let draft;
    try {
      draft = buildPole4Invoice({
        kind: "COMMISSION",
        beneficiaryKind: commission.beneficiaryKind as "OWNER" | "APPORTEUR" | "PARTENAIRE" | "CONSEIL",
        beneficiaryLabel: commission.beneficiaryKind === "APPORTEUR"
          ? `Apporteur ${referrerProfile?.displayCode ?? "externe"}` : commission.beneficiaryKind,
        opportunityReference: opportunity.reference,
        domain: opportunity.domain,
        country: opportunity.country,
        description: `Commission apport d’affaires — ${opportunity.title}`,
        amountHt: commission.amount, ratePercent: commission.ratePercent,
        baseAmount: commission.baseAmount, baseDescription: commission.baseDescription,
        contractRef: commission.contractRef, trigger: commission.trigger,
        dueAt, currency: commission.currency,
      }, await getOwnerBillingLegalSettings());
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Facture invalide." }, { status: 400 });
    }
    const invoice = await prisma.businessInvoice.create({
      data: {
        opportunityId: opportunity.id, commissionId: commission.id,
        reference: `P4-F-${opportunity.reference}-${Date.now().toString(36).toUpperCase()}`,
        kind: draft.kind, amountHt: draft.amountHt, amountTtc: draft.amountTtc,
        currency: draft.currency, status: "EMISE", issuedAt: new Date(), dueAt: draft.dueAt,
      },
    });
    await auditPole4(actor, "POLE4_INVOICE_ISSUED", "BusinessInvoice", invoice.id,
      { pole: 4, domain: draft.domain, bankAccountKey: draft.bankAccountKey, beneficiaryKind: draft.beneficiaryKind });
    return NextResponse.json({ invoice, mentions: draft.mentions, bankAccountKey: draft.bankAccountKey }, { status: 201 });
  });
}

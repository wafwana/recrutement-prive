import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createBusinessCheckout, invoicePayable, isBusinessPaymentMethod,
} from "@/lib/apport-affaires/passerelles";
import { auditPole4, requireOwnerActor, withPole4, pole4RateGuard, readPole4Json } from "@/lib/apport-affaires/server";

// Paiement d'une facture Pôle 4 par passerelle Pôle 1 : mêmes moyens
// (carte, SEPA, virement), montant issu de la facture, paiement tracé
// en PREVU jusqu'à confirmation, aucun taux ni secret exposé.

export async function POST(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const limited = pole4RateGuard(actor, "write"); if (limited) return limited;
    const body = await readPole4Json(request) as Record<string, unknown> | null;
    const invoiceId = typeof body?.invoiceId === "string" ? body.invoiceId : "";
    if (!invoiceId || !isBusinessPaymentMethod(body?.method)) {
      return NextResponse.json(
        { error: "Facture et moyen de paiement (CARD, SEPA_DEBIT, BANK_TRANSFER) requis." },
        { status: 400 },
      );
    }
    const invoice = await prisma.businessInvoice.findUnique({
      where: { id: invoiceId },
      include: { opportunity: { select: { id: true, reference: true } } },
    });
    if (!invoice) return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
    if (!invoicePayable(invoice.status)) {
      return NextResponse.json({ error: `Facture non payable dans l'état ${invoice.status}.` }, { status: 409 });
    }
    const amount = invoice.amountTtc ?? invoice.amountHt;
    let checkout;
    try {
      checkout = await createBusinessCheckout({
        invoiceId: invoice.id, reference: invoice.reference, amountTtc: amount,
        currency: invoice.currency, method: body.method,
        opportunityReference: invoice.opportunity.reference,
      });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Paiement indisponible." },
        { status: 503 },
      );
    }
    const payment = await prisma.businessPayment.create({
      data: {
        opportunityId: invoice.opportunityId, invoiceId: invoice.id,
        direction: "ENCAISSEMENT", amount, currency: invoice.currency,
        status: "PREVU", method: body.method, reference: checkout.reference,
      },
      select: { id: true, amount: true, currency: true, status: true, method: true, reference: true },
    });
    await auditPole4(actor, "POLE4_PAYMENT_CHECKOUT", "BusinessInvoice", invoice.id,
      { method: body.method, provider: checkout.provider, paymentId: payment.id });
    return NextResponse.json(
      { available: true, payment, provider: checkout.provider, checkoutUrl: checkout.checkoutUrl },
      { status: 201 },
    );
  });
}

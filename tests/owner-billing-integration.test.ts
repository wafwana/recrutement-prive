import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { runWithTestSession } from "../auth";
import { prisma } from "../lib/prisma";
import { GET, POST } from "../app/api/owner/facturation/route";

test("OWNER quote conversion, issuance and payment lifecycle on isolated database", { skip: process.env.BILLING_TEST_DATABASE !== "1" }, async () => {
  const url = new URL(process.env.DATABASE_URL || "");
  assert.ok(["localhost", "127.0.0.1", "::1"].includes(url.hostname), "Billing integration test requires a local isolated database");
  const suffix = randomUUID();
  const ownerId = `billing-test-${suffix}`;
  const company = await prisma.company.create({ data: { name: `Billing test ${suffix}`, address: "Test", country: "FR" } });
  const bankKey = "owner.billing.bank-accounts";
  let createdBankSetting = false;
  const owner = { user: { id: ownerId, role: "OWNER" } };
  const action = (body: Record<string, unknown>) => runWithTestSession(owner, () => POST(new Request("http://localhost/api/owner/facturation", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })));
  try {
    await prisma.systemSetting.create({ data: { key: bankKey, value: [{ key: "FR", iban: "FRTEST", bic: "TEST", accountHolder: "Test" }, { key: "BE", iban: "BETEST" }] } });
    createdBankSetting = true;
    const denied = await runWithTestSession({ user: { id: `admin-${suffix}`, role: "ADMIN" } }, () => GET());
    assert.equal(denied.status, 403);
    const details = {
      documentType: "QUOTE", companyId: company.id, bankAccountKey: "FR",
      description: "Mission", lineItems: [{ description: "Prestation", quantity: 2, unitAmount: "19.99", discountPercent: 0 }],
      paymentDays: 30, validityDays: 30, depositPercent: 25, paymentTerms: "Acompte à la commande",
    };
    const created = await action({ action: "CREATE_DOCUMENT", ...details });
    assert.equal(created.status, 201);
    const quote = (await created.json()).invoice;
    assert.equal(quote.amountTtc, 39.98);
    assert.equal(quote.depositAmount, 10);
    const edited = await action({ action: "UPDATE_DRAFT_DOCUMENT", documentId: quote.id, ...details });
    assert.equal(edited.status, 200);
    assert.equal((await action({ action: "RECORD_QUOTE_DECISION", quoteId: quote.id, decision: "ACCEPTED", acceptanceReference: "Accord signé test" })).status, 200);
    const converted = await action({ action: "CONVERT_ACCEPTED_QUOTE", quoteId: quote.id });
    assert.equal(converted.status, 201);
    const invoice = (await converted.json()).invoice;
    assert.equal(invoice.sourceQuoteId, quote.id);
    assert.equal(invoice.amountTtc, quote.amountTtc);
    assert.equal((await action({ action: "CONVERT_ACCEPTED_QUOTE", quoteId: quote.id })).status, 409);
    assert.equal((await action({ action: "UPDATE_DRAFT_DOCUMENT", documentId: invoice.id, ...details, documentType: "INVOICE" })).status, 409);
    assert.equal((await action({ action: "ISSUE_INVOICE", invoiceId: invoice.id })).status, 200);
    assert.equal((await action({ action: "ISSUE_INVOICE", invoiceId: invoice.id })).status, 409);
    const request = { action: "RECORD_PAYMENT", invoiceId: invoice.id, amount: 39.98, idempotencyKey: `pay-${suffix}` };
    const paymentResponse = await action(request);
    assert.equal(paymentResponse.status, 201);
    const payment = (await paymentResponse.json()).payment;
    assert.equal((await action(request)).status, 200);
    assert.equal((await action({ ...request, amount: 1 })).status, 409);
    assert.equal((await action({ ...request, amount: 1.001, idempotencyKey: `other-${suffix}` })).status, 400);
    assert.equal((await prisma.recruitmentInvoice.findUniqueOrThrow({ where: { id: invoice.id } })).status, "ISSUED");
    assert.equal((await action({ action: "CONFIRM_PAYMENT", paymentId: payment.id })).status, 409);
    assert.equal((await action({ action: "MARK_PAYMENT_RECEIVED", paymentId: payment.id })).status, 200);
    assert.equal((await action({ action: "CONFIRM_PAYMENT", paymentId: payment.id })).status, 200);
    assert.equal((await prisma.recruitmentInvoice.findUniqueOrThrow({ where: { id: invoice.id } })).status, "PAID");
    assert.equal((await action({ action: "RECONCILE_PAYMENT", paymentId: payment.id })).status, 200);
  } finally {
    await prisma.auditLog.deleteMany({ where: { actorUserId: ownerId } });
    await prisma.recruitmentInvoice.deleteMany({ where: { companyId: company.id } });
    await prisma.company.delete({ where: { id: company.id } });
    if (createdBankSetting) await prisma.systemSetting.deleteMany({ where: { key: bankKey } });
    await prisma.$disconnect();
  }
});

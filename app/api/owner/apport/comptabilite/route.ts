import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerActor, withPole4 } from "@/lib/apport-affaires/server";
import {
  POLE1_BANK_ACCOUNTS_KEY, accountingCsv, accountingTotalsByDomain,
  maskBankAccounts, pole4AccountingEntries,
} from "@/lib/apport-affaires/comptabilite";

// Comptabilité Pôle 4 par passerelle Pôle 1 : mêmes comptes bancaires
// (configuration existante, IBAN masqué), écritures distinguées pôle/domaine.
export async function GET(request: Request) {
  return withPole4(async () => {
    const actor = await requireOwnerActor();
    if (actor instanceof NextResponse) return actor;
    const [bankSetting, invoices, payments, commissions] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: POLE1_BANK_ACCOUNTS_KEY }, select: { value: true } }),
      prisma.businessInvoice.findMany({ take: 1000, orderBy: { createdAt: "asc" },
        select: { reference: true, kind: true, amountHt: true, amountTtc: true, currency: true, status: true, issuedAt: true, createdAt: true, opportunity: { select: { domain: true, country: true } } } }),
      prisma.businessPayment.findMany({ take: 1000, orderBy: { createdAt: "asc" },
        select: { direction: true, amount: true, currency: true, status: true, reference: true, paidAt: true, createdAt: true, opportunity: { select: { domain: true, country: true } } } }),
      prisma.businessCommission.findMany({ take: 1000, orderBy: { createdAt: "asc" },
        select: { beneficiaryKind: true, amount: true, currency: true, status: true, createdAt: true, opportunity: { select: { domain: true, country: true, reference: true } } } }),
    ]);
    const entries = pole4AccountingEntries({ invoices, payments, commissions });
    if (new URL(request.url).searchParams.get("format") === "csv") {
      return new NextResponse(accountingCsv(entries), {
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="comptabilite-pole-4.csv"' },
      });
    }
    return NextResponse.json({
      bankAccounts: maskBankAccounts(bankSetting?.value),
      entries, totalsByDomain: accountingTotalsByDomain(entries),
    });
  });
}

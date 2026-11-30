import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import AdminSecureContactQueue from "./AdminSecureContactQueue";

export default async function AdminSecureContactsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || role !== "ADMIN") redirect("/connexion");

  const [canAuthorize, canConfirmPayment] = await Promise.all([
    hasPermission(userId, role, "SECURE_CONTACTS_AUTHORIZE"),
    hasPermission(userId, role, "FACTURATION"),
  ]);
  if (!canAuthorize && !canConfirmPayment) redirect("/espace/admin");

  const clauses: Prisma.ContactMeetingWhereInput[] = [];
  if (canAuthorize) clauses.push({ status: "REQUESTED" });
  if (canConfirmPayment) clauses.push({ paymentStatus: "PENDING" });
  const where: Prisma.ContactMeetingWhereInput = { OR: clauses };

  const rows = await prisma.contactMeeting.findMany({
    where,
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      id: true,
      status: true,
      channel: true,
      createdAt: true,
      scheduledAt: true,
      paymentStatus: true,
      paymentMethod: true,
      paymentReference: true,
      priceTtc: true,
      currency: true,
      presentation: {
        select: {
          candidateAlias: true,
          companyAlias: true,
          mission: { select: { title: true } },
        },
      },
    },
  });

  const meetings = rows.map((row) => ({
    id: row.id,
    status: row.status,
    channel: row.channel,
    createdAt: row.createdAt.toISOString(),
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    paymentStatus: row.paymentStatus,
    paymentMethod: row.paymentMethod,
    paymentReference: row.paymentReference,
    priceTtc: row.priceTtc,
    currency: row.currency,
    candidateAlias: row.presentation.candidateAlias,
    companyAlias: row.presentation.companyAlias,
    missionTitle: row.presentation.mission.title,
  }));

  return (
    <main className="mx-auto w-[min(1100px,calc(100%-40px))] py-12 md:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Espace ADMIN · Autorisations</p>
          <h1 className="mt-3 font-serif text-4xl">Contacts sécurisés</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-white/50">
            File de traitement limitée aux autorisations et confirmations de paiement qui vous sont déléguées. Les identités et coordonnées personnelles restent masquées.
          </p>
        </div>
        <Link href="/espace/admin" className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-white/55">Retour ADMIN</Link>
      </div>
      <AdminSecureContactQueue
        meetings={meetings}
        canAuthorize={canAuthorize}
        canConfirmPayment={canConfirmPayment}
      />
    </main>
  );
}

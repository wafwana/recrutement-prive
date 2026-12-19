import { redirect } from "next/navigation";
import PoleLogo from "@/app/components/PoleLogo";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isPole4TableMissing } from "@/lib/apport-affaires/business";
import { auditPole4, opportunitySelect } from "@/lib/apport-affaires/server";
import ApporteurSpace from "./ApporteurSpace";
import Pole4Guide from "@/app/apport-affaires/Pole4Guide";

export const dynamic = "force-dynamic";

// Espace apporteur externe cloisonné : profil complémentaire validé par
// l'OWNER, ses seuls dossiers et commissions. Aucun accès aux affaires
// OWNER ni aux autres apporteurs. Tables absentes → état indisponible.
export default async function ApporteurPage() {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) redirect("/connexion");
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { id: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") redirect("/connexion");
  if (user.role === "OWNER") redirect("/espace/owner/apport-affaires");
  if (user.role === "ADMIN") redirect("/espace");

  let data;
  try {
    const profile = await prisma.referrerProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true, displayCode: true, status: true, activity: true, presentation: true,
        sectors: true, zones: true, validatedAt: true, createdAt: true,
      },
    });
    const [opportunities, commissions, payments] = profile
      ? await Promise.all([
          prisma.businessOpportunity.findMany({
            where: { ownerUserId: user.id, ownerKind: "EXTERNE" },
            orderBy: { createdAt: "desc" }, take: 100,
            select: {
              ...opportunitySelect,
              exchanges: {
                where: { visibility: "PARTAGE_APPORTEUR" },
                orderBy: { createdAt: "desc" }, take: 20,
                select: { id: true, kind: true, title: true, body: true, status: true, dueAt: true, createdAt: true },
              },
            },
          }),
          prisma.businessCommission.findMany({
            where: { referrerProfileId: profile.id },
            orderBy: { createdAt: "desc" }, take: 100,
            select: {
              id: true, opportunityId: true, type: true, amount: true, ratePercent: true,
              baseAmount: true, baseDescription: true, trigger: true, currency: true,
              status: true, dueAt: true, createdAt: true,
            },
          }),
          prisma.businessPayment.findMany({
            where: { opportunity: { ownerUserId: user.id, ownerKind: "EXTERNE" }, direction: "REVERSEMENT" },
            orderBy: { createdAt: "desc" }, take: 100,
            select: { id: true, opportunityId: true, amount: true, currency: true, status: true, dueAt: true, paidAt: true },
          }),
        ])
      : [[], [], []];
    data = { profile, opportunities, commissions, payments };
    if (profile) {
      await auditPole4({ userId: user.id, role: user.role }, "POLE4_REFERRER_DASHBOARD_READ", "ReferrerProfile", profile.id, {});
    }
  } catch (error) {
    if (!isPole4TableMissing(error)) throw error;
    return (
      <section className="mx-auto w-[min(900px,calc(100%-40px))] py-16 md:w-[min(900px,calc(100%-72px))]">
        <PoleLogo pole={4} className="mb-6 h-32 w-32" />
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#F97316]">Pôle 4 · Apporteur d&apos;affaires</p>
        <h1 className="mt-4 font-serif text-4xl text-white">Espace apporteur en attente d&apos;activation</h1>
        <p className="mt-4 border-l-4 border-[#F97316] bg-white/5 px-5 py-4 text-sm leading-7 text-white/70">
          Cet espace ouvrira après l&apos;activation du Pôle 4 par le cabinet. Votre compte reste
          utilisable pour vos autres espaces ; aucune déclaration n&apos;est perdue, elle commencera
          ici dès l&apos;ouverture.
        </p>
      </section>
    );
  }

  return (<><ApporteurSpace data={JSON.parse(JSON.stringify(data))} /><Pole4Guide audience="APPORTEUR" /></>);
}

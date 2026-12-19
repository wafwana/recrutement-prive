import { redirect } from "next/navigation";
import PoleLogo from "@/app/components/PoleLogo";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeBusinessIndicators, isPole4TableMissing } from "@/lib/apport-affaires/business";
import { auditPole4, opportunitySelect } from "@/lib/apport-affaires/server";
import { aggregateBusinessByCountry, businessSectorOptions, commercialAssistantBrief } from "@/lib/apport-affaires/ecosystem";
import { computeProfitability } from "@/lib/apport-affaires/parcours";
import OwnerApportCockpit from "./OwnerApportCockpit";
import Pole4Guide from "@/app/apport-affaires/Pole4Guide";
import { rankBusinessMatchesTaxonomy } from "@/lib/apport-affaires/passerelles";

export const dynamic = "force-dynamic";

// Cockpit personnel OWNER Pôle 4 : revenus, actions du jour, pipeline,
// réseau anti-doublons, matching expliqué, arbitrage des commissions.
// Strictement OWNER, revérifié en base. Tables absentes (migration non
// appliquée) → état explicite indisponible, fail-closed.
export default async function OwnerApportPage() {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) redirect("/connexion");
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { id: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE" || user.role !== "OWNER") redirect("/espace");

  let data;
  try {
    const [opportunities, companies, contacts, commissions, contracts, invoices, payments, referrers, matches, exchanges] =
      await Promise.all([
        prisma.businessOpportunity.findMany({
          orderBy: [{ nextActionAt: "asc" }, { createdAt: "desc" }], take: 300, select: opportunitySelect,
        }),
        prisma.businessNetworkCompany.findMany({
          orderBy: { createdAt: "desc" }, take: 300,
          include: { _count: { select: { contacts: true, opportunities: true } } },
        }),
        prisma.businessContact.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
        prisma.businessCommission.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
        prisma.businessContract.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.businessInvoice.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.businessPayment.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
        prisma.referrerProfile.findMany({
          orderBy: { createdAt: "desc" }, take: 200,
          select: {
            id: true, displayCode: true, status: true, activity: true, presentation: true,
            sectors: true, zones: true, validatedAt: true, createdAt: true,
            _count: { select: { opportunities: true, commissions: true } },
          },
        }),
        prisma.businessMatch.findMany({ orderBy: { score: "desc" }, take: 100 }),
        prisma.businessExchange.findMany({ where: { status: "A_FAIRE" }, orderBy: { dueAt: "asc" }, take: 100 }),
      ]);
    data = { opportunities, companies, contacts, commissions, contracts, invoices, payments, referrers, matches, exchanges };
  } catch (error) {
    if (!isPole4TableMissing(error)) throw error;
    return (
      <section className="mx-auto w-[min(900px,calc(100%-40px))] py-16 md:w-[min(900px,calc(100%-72px))]">
        <PoleLogo pole={4} className="mb-6 h-32 w-32" />
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#F97316]">Pôle 4 · Apporteur d&apos;affaires</p>
        <h1 className="mt-4 font-serif text-4xl text-white">Cockpit en attente d&apos;activation</h1>
        <p className="mt-4 border-l-4 border-[#F97316] bg-white/5 px-5 py-4 text-sm leading-7 text-white/70">
          Le code du Pôle 4 est présent, mais ses tables ne le sont pas encore : la migration
          <code className="mx-1 text-white">20261217170000_pole_4_apport_affaires_foundations</code>
          doit être appliquée par l&apos;OWNER en production avant le déploiement, selon l&apos;ordre
          fusion OWNER → migration production OWNER → déploiement OWNER → vérification. Aucune
          donnée n&apos;est affichée ni créée dans cet état (fail-closed).
        </p>
      </section>
    );
  }

  await auditPole4({ userId: user.id, role: user.role }, "POLE4_COCKPIT_READ", "BusinessOpportunity", "cockpit",
    { opportunities: data.opportunities.length });

  const indicators = computeBusinessIndicators({
    opportunities: data.opportunities, commissions: data.commissions, contracts: data.contracts,
    invoices: data.invoices, payments: data.payments,
  });
  const suggestedMatches = rankBusinessMatchesTaxonomy(data.opportunities).map((pair) => ({
    sourceId: pair.source.id, sourceReference: pair.source.reference, sourceTitle: pair.source.title,
    targetId: pair.target.id, targetReference: pair.target.reference, targetTitle: pair.target.title,
    score: pair.score, reasons: pair.reasons, gaps: pair.gaps,
    alreadyDecided: data.matches.some((m) =>
      m.sourceOpportunityId === pair.source.id && m.targetOpportunityId === pair.target.id),
  }));

  // Passerelles écosystème Pôle 1 : carte mondiale (même moteur géographique),
  // taxonomie des secteurs commune, assistant commercial local à garde-fous.
  const mapData = aggregateBusinessByCountry(data.opportunities, data.companies);
  const now = new Date();
  const assistantBrief = commercialAssistantBrief({
    overdueCount: data.opportunities.filter((o) => o.outcome === "EN_COURS" && o.nextActionAt && o.nextActionAt < now).length,
    toQualifyCount: data.opportunities.filter((o) => o.qualification === "A_QUALIFIER" && o.outcome === "EN_COURS").length,
    negotiationsCount: indicators.counts.inNegotiation,
    commissionsToValidate: data.commissions.filter((c) => c.status === "A_VALIDER"),
    referrersPendingCount: data.referrers.filter((r) => r.status === "EN_ATTENTE_VALIDATION").length,
    suggestedMatchesCount: suggestedMatches.filter((m) => !m.alreadyDecided).length,
    opportunitiesCount: data.opportunities.length,
    companiesCount: data.companies.length,
    unlocatedCount: mapData.unlocatedOpportunities + mapData.unlocatedCompanies,
  });

  // Sérialisation explicite (dates → ISO) pour le composant client.
  const serialized = JSON.parse(JSON.stringify({
    ...data, indicators, profitability: computeProfitability({ opportunities: data.opportunities, commissions: data.commissions, contracts: data.contracts, invoices: data.invoices, payments: data.payments }), suggestedMatches, mapData, assistantBrief,
    sectorOptions: businessSectorOptions(),
  }));
  return (<><OwnerApportCockpit data={serialized} /><Pole4Guide audience="OWNER" /></>);
}

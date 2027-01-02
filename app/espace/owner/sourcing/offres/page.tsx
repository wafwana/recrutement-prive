import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { getConfiguredSourcesAsync } from "@/lib/sourcing/global";
import SourcingRunButton from "@/components/owner/SourcingRunButton";

export default async function AdminEnterpriseOfferSourcingPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role || !["OWNER", "ADMIN", "CONSULTANT"].includes(role)) redirect("/connexion");

  const [canSourceOffers, canRunGeneralSourcing] = role === "OWNER"
    ? [true, true]
    : await Promise.all([
        hasPermission(userId, role, "ENTERPRISE_OFFER_SOURCING"),
        hasPermission(userId, role, "SOURCING"),
      ]);
  if (!canSourceOffers && !canRunGeneralSourcing) {
    redirect(role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace");
  }

  const [jobSources, offers, lastJobAudit] = await Promise.all([
    getConfiguredSourcesAsync("RP_GLOBAL_JOB_SOURCES"),
    prisma.externalJobOpportunity.findMany({
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        title: true,
        companyName: true,
        country: true,
        city: true,
        source: true,
        sourceUrl: true,
        publishedAt: true,
        categoryCode: true,
        subCategoryCode: true,
        status: true,
        translations: true,
      },
    }),
    prisma.auditLog.findFirst({
      where: { action: "GLOBAL_JOB_SOURCING" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  return (
    <main className="mx-auto w-[min(1200px,calc(100%-40px))] py-12 md:w-[min(1200px,calc(100%-72px))] md:py-20">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#F97316]">Espace ADMIN · Sourcing entreprise</p>
          <h1 className="mt-3 font-serif text-4xl">Sourcing des offres entreprises</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-white/50">
            Collecte des offres depuis les sources HTTPS autorisées, déduplication et conservation de la provenance. Cette vue ne donne pas accès au sourcing des candidats.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SourcingRunButton />
          <Link href="/espace/admin" className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-white/60">Retour ADMIN</Link>
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <Link href="#fiches-offres" className="group block border border-white/10 bg-[#111] p-5 transition hover:border-[#c7a15a]/60 hover:bg-[#151515] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a15a]">
          <p className="text-[10px] uppercase tracking-[0.15em] text-white/35">Offres détectées</p>
          <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{offers.length}</p>
          <p className="mt-2 text-[9px] uppercase tracking-[0.14em] text-white/30 group-hover:text-[#c7a15a]">Voir les fiches →</p>
        </Link>
        <Link href="/espace/owner/sourcing" className="group block border border-white/10 bg-[#111] p-5 transition hover:border-[#c7a15a]/60 hover:bg-[#151515] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a15a]">
          <p className="text-[10px] uppercase tracking-[0.15em] text-white/35">Sources actives</p>
          <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{jobSources.length}</p>
          <p className="mt-2 text-[9px] uppercase tracking-[0.14em] text-white/30 group-hover:text-[#c7a15a]">Voir les sources →</p>
        </Link>
        <div className="border border-white/10 bg-[#111] p-5">
          <p className="text-[10px] uppercase tracking-[0.15em] text-white/35">Dernier passage</p>
          <p className="mt-2 text-sm text-white/65">{lastJobAudit ? new Date(lastJobAudit.createdAt).toLocaleString("fr-FR") : "Aucun historique"}</p>
        </div>
      </div>

      {jobSources.length === 0 ? (
        <div className="mt-8 border border-[#F97316]/30 bg-[#F97316]/5 p-5 text-sm text-white/70">
          Aucune source d'offres n'est configurée. L'OWNER doit définir les sources HTTPS autorisées dans la configuration du sourcing.
        </div>
      ) : null}

      <section id="fiches-offres" className="mt-8 overflow-hidden border border-white/10 scroll-mt-24">
        <div className="grid grid-cols-1 gap-2 border-b border-white/10 bg-[#111] px-5 py-4 text-[10px] uppercase tracking-[0.14em] text-white/35 md:grid-cols-[2fr_1.2fr_1fr_1fr_1fr]">
          <span>Offre</span><span>Entreprise</span><span>Localisation</span><span>Qualification</span><span>Source</span>
        </div>
        <div className="divide-y divide-white/10">
          {offers.map((offer) => {
            const translations = offer.translations && typeof offer.translations === "object"
              ? offer.translations as Record<string, unknown>
              : {};
            const french = translations.fr && typeof translations.fr === "object"
              ? translations.fr as Record<string, unknown>
              : {};
            const title = typeof french.titleFr === "string" && french.titleFr.trim() ? french.titleFr : offer.title;
            return (
              <article key={offer.id} className="grid grid-cols-1 gap-3 px-5 py-5 md:grid-cols-[2fr_1.2fr_1fr_1fr_1fr] md:items-center">
                <div>
                  <p className="text-sm font-medium text-white/85">{title}</p>
                  <span className="mt-2 inline-block border border-white/10 bg-white/5 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-white/45">{offer.status}</span>
                </div>
                <p className="text-xs text-white/55">{offer.companyName || "Entreprise non renseignée"}</p>
                <p className="text-xs text-white/55">{[offer.city, offer.country].filter(Boolean).join(", ") || "—"}</p>
                <p className="text-xs text-white/55">{offer.categoryCode || "À qualifier"}{offer.subCategoryCode ? ` · ${offer.subCategoryCode}` : ""}</p>
                <div className="min-w-0">
                  {offer.sourceUrl ? <a href={offer.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-xs text-[#F97316] hover:underline">{offer.source || offer.sourceUrl}</a> : <span className="text-xs text-white/40">{offer.source || "Source inconnue"}</span>}
                  {offer.publishedAt ? <p className="mt-1 text-[10px] text-white/30">{new Date(offer.publishedAt).toLocaleDateString("fr-FR")}</p> : null}
                </div>
              </article>
            );
          })}
          {offers.length === 0 ? <p className="px-5 py-12 text-center text-sm text-white/35">Aucune offre détectée pour le moment.</p> : null}
        </div>
      </section>
    </main>
  );
}

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { compareOfferPriority, getFinancialStatus, parseSalary } from "@/lib/offers/salary";
import { extractOfferCountries, matchOfferCountry } from "@/lib/offers/country";
import { getOfferMatchingStatus } from "@/lib/offers/matching-status";
import BackButton from "@/components/navigation/BackButton";
import BatchProcessOffersButton from "@/components/owner/BatchProcessOffersButton";
import ToutSelectionner from "@/components/owner/ToutSelectionner";
import SelectionLotActions from "@/components/owner/SelectionLotActions";
import { processOwnerRawOffer } from "@/app/espace/owner/offres/nouvelle/raw-actions";

async function submitRawOffer(formData: FormData) { "use server"; await processOwnerRawOffer(formData); }

const sourceLabels: Record<string, string> = {
  OWNER_RAW: "Rentrée par Emery (OWNER)",
  OWNER: "Rentrée par Emery (OWNER)",
  MANUAL: "Ajoutée manuellement",
};

const statusLabels: Record<string, string> = {
  DETECTED: "Nouvelle",
  A_QUALIFIER: "À qualifier",
  QUALIFYING: "Qualification en cours",
  QUALIFIED: "Qualifiée",
  MATCHING: "Matchings traités",
  CONTACTED: "Contactée",
  FILLED: "Pourvue",
  ARCHIVED: "Archivée",
  REJECTED: "Écartée",
  INTEGRATING: "Intégration en cours",
  INTEGRATED_DRAFT: "Brouillon interne créé",
};

export default async function OfferPoolPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; country?: string; offreRentree?: string; offreId?: string; titre?: string }>;
}) {
  const session = await auth();
  const id = session?.user?.id;
  const role = session?.user?.role;
  if (!id || !["OWNER", "ADMIN", "CONSULTANT"].includes(role || "")) redirect("/connexion");
  if (!(await hasPermission(id, role, "OFFRES_VIVIER"))) {
    const fallbackRedirect = role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace";
    redirect(fallbackRedirect);
  }

  const params = await searchParams;
  const q = params.q?.trim().toLowerCase() || "";
  const statusFilter = params.status?.trim() || "";
  const statusFilters = statusFilter ? statusFilter.split(",").map((v) => v.trim()).filter(Boolean) : [];
  const countryFilter = params.country?.trim() || "";

  const [offers, total, toQualify, qualified, matching, rejected, integratedDraft] = await Promise.all([
    prisma.externalJobOpportunity.findMany({
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 5000,
      select: {
        id: true, title: true, companyName: true, country: true, city: true,
        categoryCode: true, subCategoryCode: true, source: true, sourceUrl: true,
        publishedAt: true, salary: true, status: true, rawData: true,
      },
    }),
    prisma.externalJobOpportunity.count(),
    prisma.externalJobOpportunity.count({ where: { status: { in: ["DETECTED", "A_QUALIFIER", "QUALIFYING", "INTEGRATING"] } } }),
    prisma.externalJobOpportunity.count({ where: { status: "QUALIFIED" } }),
    prisma.externalJobOpportunity.count({ where: { status: "MATCHING" } }),
    prisma.externalJobOpportunity.count({ where: { status: "REJECTED" } }),
    prisma.externalJobOpportunity.count({ where: { status: "INTEGRATED_DRAFT" } }),
  ]);

  const countries = extractOfferCountries(offers);

  const filtered = offers.filter((offer) => {
    if (statusFilters.length && !statusFilters.includes(offer.status)) return false;
    if (countryFilter && !matchOfferCountry(offer.country, countryFilter)) return false;
    if (!q) return true;
    return [offer.title, offer.companyName, offer.country, offer.city, offer.categoryCode, offer.subCategoryCode]
      .some((value) => String(value || "").toLowerCase().includes(q));
  });

  filtered.sort((a, b) => {
    const salaryOrder = compareOfferPriority(a, b);
    if (salaryOrder !== 0) return salaryOrder;
    return 0;
  });

  return (
    <section className="mx-auto w-[min(1400px,calc(100%-40px))] py-12 md:py-20">
      <BackButton />
      {params.offreRentree === "1" && (
        <div role="status" className="mt-6 border border-emerald-500/50 bg-emerald-500/10 p-5 text-sm text-emerald-100">
          <p className="font-semibold">✅ Offre rentrée{params.titre ? ` : ${params.titre}` : ""}</p>
          <p className="mt-2 text-white/75">Responsable : Emery — OWNER. Elle est surlignée ci-dessous dans le vivier, dossier et matching lancés.</p>
          {params.offreId && <a href={`#offre-${params.offreId}`} className="mt-3 inline-block border border-emerald-400/60 px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-emerald-200">Voir l'offre créée ↓</a>}
        </div>
      )}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Owner · Vivier des offres</p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Vivier des offres.</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">
            Vivier strictement interne : offres issues du sourcing automatique ou ajoutées manuellement,
            conservées pour qualification et matching. Aucune offre détaillée n’est exposée publiquement.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <BatchProcessOffersButton />
          <Link href="/espace/owner/sourcing" className="border border-[#F97316] px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">
            Lancer / voir le sourcing
          </Link>
          <Link href="/espace/owner/matching" className="border border-white/20 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/80">
            Voir les candidats matchés
          </Link>
        </div>
      </div>

      <div className="mt-8 border border-white/10 bg-[#0b0f14] p-6">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Pipeline des offres</p>
        <div className="mt-5 grid gap-3 md:grid-cols-4">
          {[
            ["SOURCE","Offres détectées · provenance conservée","text-[#c7a15a]","DETECTED"],
            ["QUALIFICATION","Offres en attente de qualification","text-white/70","DETECTED,A_QUALIFIER,QUALIFYING,INTEGRATING"],
            ["MATCHING","Offres dont le rapprochement a été traité","text-[#F97316]","MATCHING"],
            ["VIVIER","Offres qualifiées prêtes pour le travail RP","text-[#c7a15a]","QUALIFIED"],
          ].map(([title,desc,color,status]) => (
            <Link
              key={title}
              href={`/espace/owner/offres-vivier?status=${status}#fiches`}
              aria-current={statusFilter === status ? "page" : undefined}
              className={`block border bg-[#111] p-4 transition hover:border-[#c7a15a]/60 hover:bg-[#151515] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a15a] ${statusFilter === status ? "border-[#c7a15a]/70" : "border-white/10"}`}
            >
              <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${color}`}>{title}</p>
              <p className="mt-2 text-xs leading-5 text-white/45">{desc}</p>
              <p className="mt-3 text-[9px] uppercase tracking-[0.16em] text-white/30">Voir les fiches →</p>
            </Link>
          ))}
        </div>
        <p className="mt-5 text-xs leading-6 text-white/35">La source affichée sur chaque offre indique l'origine réelle. Le statut MATCHING ne signifie pas « offre sourcée » : il indique qu'un rapprochement offre ↔ candidat a été traité.</p>
      </div>

      <nav aria-label="Onglets des fiches offres" className="mt-8 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-6">
        {([
          ["Offres conservées", total, ""],
          ["À qualifier / En cours", toQualify, "DETECTED,A_QUALIFIER,QUALIFYING,INTEGRATING"],
          ["Qualifiées", qualified, "QUALIFIED"],
          ["Matchings traités", matching, "MATCHING"],
          ["Écartées", rejected, "REJECTED"],
          ["Brouillons internes", integratedDraft, "INTEGRATED_DRAFT"],
        ] as [string, number, string][]).map(([label, value, status]) => {
          const active = statusFilter === status;
          return (
            <Link
              key={label}
              href={status ? `/espace/owner/offres-vivier?status=${status}#fiches` : "/espace/owner/offres-vivier#fiches"}
              aria-current={active ? "page" : undefined}
              className={`group block p-5 transition hover:bg-[#181818] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a15a] ${active ? "bg-[#1d1710] outline outline-1 outline-[#c7a15a]/70" : "bg-[#111]"}`}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</p>
              <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{value}</p>
              <p className={`mt-2 text-[9px] uppercase tracking-[0.14em] ${active ? "text-[#c7a15a]" : "text-white/30 group-hover:text-[#c7a15a]"}`}>{active ? "● Onglet affiché ci-dessous" : "Voir les fiches →"}</p>
            </Link>
          );
        })}
      </nav>

      <div className="mt-8 border border-[#F97316]/30 bg-[#F97316]/5 p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-[#F97316]">Priorité automatique</p>
        <p className="mt-2 text-sm text-white/75">
          Les rémunérations lisibles sont annualisées lorsque la fréquence est connue puis classées du montant le plus élevé au plus faible.
          Une offre sans salaire n'est pas considérée comme faible : les signaux financiers explicitement fournis par la source sont contrôlés.
          Si aucun salaire n'est publié, elle reste en « rémunération à négocier » et aucun montant n'est inventé.
          Lorsque deux devises différentes sont détectées, elles ne sont pas comparées artificiellement sans taux de change fiable.
        </p>
      </div>

      <form method="get" className="mt-8 grid gap-3 border border-white/10 p-5 md:grid-cols-[2fr_1fr_1fr_auto]">
        <input name="q" defaultValue={params.q || ""} placeholder="Titre, entreprise, ville, métier…" className="border border-white/10 bg-transparent px-4 py-3 text-sm outline-none" />
        <select name="status" defaultValue={statusFilter} className="border border-white/10 bg-[#111] px-4 py-3 text-sm">
          <option value="">Tous les statuts</option>
          <option value="DETECTED,A_QUALIFIER,QUALIFYING,INTEGRATING">À qualifier / En cours (toutes)</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select name="country" defaultValue={params.country || ""} className="border border-white/10 bg-[#111] px-4 py-3 text-sm">
          <option value="">Tous les pays</option>
          {countries.map((country) => <option key={country} value={country}>{country}</option>)}
        </select>
        <button className="border border-[#c7a15a] px-5 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Rechercher</button>
      </form>

      <div id="fiches" role="status" className="mt-8 flex flex-wrap items-center justify-between gap-3 border border-[#c7a15a]/40 bg-[#c7a15a]/5 px-5 py-4 scroll-mt-24">
        <p className="text-sm text-white/80">📂 <strong>{filtered.length} fiche(s) affichée(s)</strong>{statusFilters.length ? ` — ${statusFilters.map((st) => statusLabels[st] || st).join(" · ")}` : " — toutes les offres conservées"}{q || countryFilter ? " (recherche/pays appliqués)" : ""}. Cliquez une fiche pour ouvrir son détail complet.</p>
        {(statusFilters.length || q || countryFilter) && <Link href="/espace/owner/offres-vivier#fiches" className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a]">Tout afficher</Link>}
      </div>

      <ToutSelectionner name="lot-vivier" label="offres / entreprises affichées" />
      <SelectionLotActions name="lot-vivier" kind="OFFER" label="offres / entreprises" />
      <div className="mt-4 overflow-hidden border border-white/10">
        <div className="hidden border-b border-white/10 bg-[#111] px-5 py-4 text-[10px] uppercase tracking-[0.16em] text-white/35 md:grid md:grid-cols-[2fr_1.1fr_1fr_1fr_1fr]">
          <span>Offre / salaire</span><span>Entreprise</span><span>Localisation</span><span>Métier</span><span>État · provenance · matching</span>
        </div>
        {filtered.map((offer) => {
          const salary = parseSalary(offer.salary);
          const rawObj = offer.rawData && typeof offer.rawData === "object" && !Array.isArray(offer.rawData) ? (offer.rawData as Record<string, unknown>) : null;
          const matchingObj = rawObj?.matching && typeof rawObj.matching === "object" ? (rawObj.matching as Record<string, unknown>) : null;
          const matchCount = typeof matchingObj?.matchCount === "number" ? matchingObj.matchCount : null;
          const matchingStatus = getOfferMatchingStatus(offer);

          return (
            <article key={offer.id} id={`offre-${offer.id}`} className={`grid grid-cols-1 gap-3 border-b border-white/10 px-5 py-5 last:border-b-0 md:grid-cols-[2fr_1.1fr_1fr_1fr_1fr] md:items-center ${params.offreId===offer.id?"bg-emerald-500/10 outline outline-1 outline-emerald-500/50":""}`}>
              <div>
                <p className="text-sm text-white/85">{offer.title}</p>
                <label className="mt-2 flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="lot-vivier" value={offer.id} data-label={offer.title} className="h-5 w-5 accent-emerald-500" /> Cocher pour traiter par lot</label>
                <Link href={"/espace/owner/offres-vivier/" + offer.id} className="mt-2 inline-block text-[10px] uppercase tracking-[0.12em] text-[#c7a15a] underline underline-offset-4">Consulter le détail complet</Link>
                {offer.salary ? (
                  <p className="mt-1 text-sm font-medium text-[#F97316]">{offer.salary}</p>
                ) : (
                  <p className="mt-1 text-xs text-white/30">Salaire non communiqué</p>
                )}
                {salary.value !== null && <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-white/30">Priorité salaire · {Math.round(salary.value).toLocaleString("fr-FR")} / an{salary.currency ? ` · ${salary.currency}` : ""}</p>}
                {salary.value === null && (
                  <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-[#c7a15a]">
                    Rémunération à négocier · signal financier source : {{
                      SOURCE_POSITIVE: "signal positif",
                      SOURCE_WATCH: "à surveiller",
                      SOURCE_DIFFICULTY: "difficulté signalée",
                      UNKNOWN: "à vérifier",
                    }[getFinancialStatus(offer.rawData)]}
                  </p>
                )}
                {matchCount !== null && (
                  <p className="mt-1 text-[10px] text-[#F97316]">
                    {matchCount} candidat(s) suggéré(s) en vivier
                  </p>
                )}
              </div>
              <p className="text-xs text-white/55">{offer.companyName || "Entreprise non renseignée"}</p>
              <p className="text-xs text-white/55">{[offer.city, offer.country].filter(Boolean).join(", ") || "—"}</p>
              <p className="text-xs text-white/55">{offer.categoryCode || "À qualifier"}{offer.subCategoryCode ? " · " + offer.subCategoryCode : ""}</p>
              <div>
                <p className={`text-xs font-medium ${matchingStatus.colorClass}`}>{matchingStatus.label}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/30">{sourceLabels[offer.source] || offer.source}</p>
                {offer.sourceUrl && <a href={offer.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-[#F97316] hover:underline">Source</a>}
                <div className="mt-3 flex flex-col gap-2">
                  <Link href={"/espace/owner/offres-vivier/" + offer.id + "/dossier"} className="border border-emerald-500/70 bg-emerald-500/10 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">🎯 Matcher des candidats</Link>
                  <Link href={"/espace/owner/offres-vivier/" + offer.id + "/propositions"} className="border border-[#F97316]/70 bg-[#F97316]/10 px-3 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F97316]">📨 Proposer un candidat</Link>
                  <Link href={"/espace/owner/offres-vivier/" + offer.id + "/dossier"} className="border border-[#c7a15a]/70 px-3 py-2 text-center text-[10px] uppercase tracking-[0.12em] text-[#c7a15a]">📂 Dossier de l'offre</Link>
                  <form action={submitRawOffer}><input type="hidden" name="externalJobId" value={offer.id}/><button className="w-full border border-white/20 px-3 py-2 text-[9px] uppercase tracking-[0.12em] text-white/60">✅ Accepter — créer le dossier</button></form>
                </div>
              </div>
            </article>
          );
        })}
        {!filtered.length && <div className="px-5 py-12 text-center text-sm text-white/35">Aucune fiche dans cet onglet pour ces critères. <Link href="/espace/owner/offres-vivier#fiches" className="text-[#c7a15a] underline underline-offset-4">Voir toutes les offres conservées →</Link></div>}
      </div>
    </section>
  );
}

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { matchCandidateToJob, MATCHING_DISPLAY_THRESHOLD } from "@/lib/matching/candidate-job";
import { parseCandidateGeographyPreferences } from "@/lib/matching/candidate-geography";
import { getTaxonomyOptions } from "@/lib/taxonomy/rp-taxonomy";
import { taxonomyCodesForIds } from "@/lib/taxonomy/resolve";
import {
  feedbackReasonLabel,
  filterAndSortOffers,
  listDismissedOffers,
  parseOfferFilters,
} from "@/lib/candidate/job-search";
import { systemSettingJobFeedbackStore } from "@/lib/candidate/job-feedback-store";
import { DismissOfferControl, RestoreOfferControl } from "./OfferFeedbackControls";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const inputClass =
  "mt-2 w-full border border-white/15 bg-black/20 p-2.5 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]";
const labelClass = "block text-[10px] uppercase tracking-[0.18em] text-white/50";
const linkClass =
  "border border-[#c7a15a]/50 px-4 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7a15a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]";

/**
 * Recherche d'offres réservée au candidat connecté propriétaire de son
 * dossier. Les offres restent privées : rien ici n'est exposé sur la page
 * publique /offres. Scores calculés par le moteur de matching unifié.
 */
export default async function CandidateOffersPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  if (session.user.role !== "CANDIDAT") redirect("/espace");

  const filters = parseOfferFilters(await searchParams);
  const taxonomy = getTaxonomyOptions("fr");
  const selectedSector = taxonomy.find((sector) => sector.code === filters.sectorCode) ?? null;

  const profile = await prisma.candidateProfile.findUnique({
    where: { userId: session.user.id },
    include: { primaryCategory: { select: { code: true } } },
  });

  const [openJobs, dismissed, applications] = await Promise.all([
    prisma.job.findMany({
      where: { status: "OPEN" },
      select: {
        id: true,
        title: true,
        location: true,
        description: true,
        requiredSkills: true,
        requiredExperienceYears: true,
        createdAt: true,
        company: { select: { name: true } },
        jobCategory: { select: { code: true } },
        subCategory: { select: { code: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    listDismissedOffers(systemSettingJobFeedbackStore, {
      userId: session.user.id,
      role: session.user.role,
    }),
    profile
      ? prisma.application.findMany({
          where: { candidateId: profile.id, userId: session.user.id },
          select: { jobId: true },
        })
      : Promise.resolve([]),
  ]);

  const appliedJobIds = new Set(applications.map((application) => application.jobId));
  const dismissedJobIds = new Set(dismissed.map((entry) => entry.jobId));

  const candidateForMatching = {
    geographicPreferences: parseCandidateGeographyPreferences(profile?.preferences),
    skills: Array.isArray(profile?.skills)
      ? profile.skills.filter((value): value is string => typeof value === "string")
      : [],
    experienceYears: profile?.experienceYears ?? null,
    headline: profile?.headline ?? null,
    bio: profile?.bio ?? null,
    location: profile?.location ?? null,
    country: profile?.country ?? null,
    primaryCategoryCode: profile?.primaryCategory?.code ?? null,
    subCategoryCodes: await taxonomyCodesForIds(
      Array.isArray(profile?.subCategoryIds)
        ? profile.subCategoryIds.filter((value): value is string => typeof value === "string")
        : [],
    ),
  };

  const scoredOffers = openJobs.map((job) => {
    const match = matchCandidateToJob(candidateForMatching, {
      requiredSkills: job.requiredSkills,
      requiredExperienceYears: job.requiredExperienceYears,
      title: job.title,
      description: job.description,
      location: job.location,
      categoryCode: job.jobCategory?.code ?? null,
      subCategoryCode: job.subCategory?.code ?? null,
    });
    return {
      jobId: job.id,
      title: job.title,
      companyName: job.company.name,
      location: job.location,
      description: job.description,
      requiredSkills: Array.isArray(job.requiredSkills)
        ? job.requiredSkills.filter((value): value is string => typeof value === "string")
        : [],
      categoryCode: job.jobCategory?.code ?? null,
      subCategoryCode: job.subCategory?.code ?? null,
      createdAt: job.createdAt,
      score: match.score,
      matchedSkills: match.matchedSkills,
      missingSkills: match.missingSkills,
      reasons: match.reasons,
      absentCriteria: match.absentCriteria,
      criteriaCoverage: match.criteriaCoverage,
    };
  });

  const results = filterAndSortOffers(scoredOffers, filters, dismissedJobIds);
  const dismissedOffers = dismissed
    .map((entry) => ({
      entry,
      offer: scoredOffers.find((offer) => offer.jobId === entry.jobId) ?? null,
    }))
    .filter((item) => item.offer !== null);

  const hasActiveFilters =
    filters.query !== "" ||
    filters.sectorCode !== null ||
    filters.subCategoryCode !== null ||
    filters.location !== "" ||
    filters.minScore > 0;

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))] md:py-16">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">
        Espace candidat · Offres
      </p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Rechercher une offre.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-white/50">
        Toutes les offres ouvertes suivies par le cabinet, classées par correspondance avec votre
        profil. Chaque score est expliqué critère par critère : les correspondances partielles
        restent visibles avec leurs écarts, et aucun score ne vaut décision de recrutement.
      </p>
      <Link
        href="/espace/candidat"
        className="mt-6 inline-block border border-white/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
      >
        ← Retour à mon espace
      </Link>

      {!profile && (
        <div className="mt-8 border border-amber-300/25 bg-amber-300/5 p-5 text-sm leading-6 text-amber-100/80">
          Votre profil candidat n&apos;est pas encore créé : les scores ci-dessous ne peuvent pas
          tenir compte de vos compétences.{" "}
          <Link href="/espace/candidat" className="underline">
            Complétez votre profil
          </Link>{" "}
          pour un matching pertinent.
        </div>
      )}

      <form
        method="get"
        action="/espace/candidat/offres"
        className="mt-10 border border-white/10 bg-[#111] p-6"
        aria-label="Filtres de recherche d'offres"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="offres-q" className={labelClass}>
              Mot-clé
            </label>
            <input
              id="offres-q"
              name="q"
              type="search"
              defaultValue={filters.query}
              maxLength={120}
              placeholder="Intitulé, compétence, entreprise…"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="offres-secteur" className={labelClass}>
              Secteur
            </label>
            <select
              id="offres-secteur"
              name="secteur"
              defaultValue={filters.sectorCode ?? ""}
              className={inputClass}
            >
              <option value="">Tous les secteurs</option>
              {taxonomy.map((sector) => (
                <option key={sector.code} value={sector.code}>
                  {sector.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="offres-sous-categorie" className={labelClass}>
              Sous-catégorie
            </label>
            <select
              id="offres-sous-categorie"
              name="sousCategorie"
              defaultValue={filters.subCategoryCode ?? ""}
              className={inputClass}
            >
              <option value="">
                {selectedSector ? "Toutes les sous-catégories du secteur" : "Choisissez d'abord un secteur"}
              </option>
              {(selectedSector?.subcategories ?? []).map((sub) => (
                <option key={sub.code} value={sub.code}>
                  {sub.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-white/35">
              Après un changement de secteur, cliquez sur « Rechercher » pour charger ses
              sous-catégories.
            </p>
          </div>
          <div>
            <label htmlFor="offres-lieu" className={labelClass}>
              Localisation
            </label>
            <input
              id="offres-lieu"
              name="lieu"
              type="text"
              defaultValue={filters.location}
              maxLength={120}
              placeholder="Ville ou région…"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="offres-score-min" className={labelClass}>
              Score minimum (/100)
            </label>
            <input
              id="offres-score-min"
              name="scoreMin"
              type="number"
              min={0}
              max={100}
              step={5}
              defaultValue={filters.minScore || ""}
              placeholder="0"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="offres-tri" className={labelClass}>
              Tri
            </label>
            <select id="offres-tri" name="tri" defaultValue={filters.sort} className={inputClass}>
              <option value="score">Meilleure correspondance d&apos;abord</option>
              <option value="date">Offres les plus récentes d&apos;abord</option>
            </select>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="border border-[#c7a15a]/60 bg-[#c7a15a]/10 px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f1ce8b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Rechercher
          </button>
          {hasActiveFilters && (
            <Link
              href="/espace/candidat/offres"
              className="border border-white/15 px-5 py-3 text-[10px] uppercase tracking-[0.18em] text-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
            >
              Réinitialiser les filtres
            </Link>
          )}
          <span aria-live="polite" className="text-xs text-white/40">
            {results.length} offre{results.length > 1 ? "s" : ""} ouverte
            {results.length > 1 ? "s" : ""}
            {dismissedOffers.length > 0
              ? ` · ${dismissedOffers.length} écartée${dismissedOffers.length > 1 ? "s" : ""} (voir plus bas)`
              : ""}
          </span>
        </div>
      </form>

      <div className="mt-8 space-y-3">
        {openJobs.length === 0 ? (
          <div className="border border-white/10 p-6 text-sm leading-6 text-white/45">
            Aucune offre ouverte n&apos;est actuellement suivie par le cabinet. Dès qu&apos;une
            offre paraît, elle apparaîtra ici avec son score expliqué. En attendant, complétez
            votre profil, vos compétences et vos préférences de mobilité pour améliorer le
            matching.
          </div>
        ) : results.length === 0 ? (
          <div className="border border-white/10 p-6 text-sm leading-6 text-white/45">
            Aucune offre ne correspond à ces filtres. Essayez d&apos;élargir le mot-clé, de baisser
            le score minimum ou de retirer le filtre de localisation. Pensez aussi à compléter vos
            compétences et votre secteur métier dans votre profil : le score ne peut reconnaître
            que ce qui y est renseigné.{" "}
            <Link href="/espace/candidat/offres" className="text-[#c7a15a] underline">
              Voir toutes les offres ouvertes
            </Link>
            .
          </div>
        ) : (
          results.map((offer) => (
            <article key={offer.jobId} className="border border-white/10 bg-[#111] p-5 sm:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <p className="font-serif text-xl text-white">
                    {offer.title}
                    {offer.score < MATCHING_DISPLAY_THRESHOLD && (
                      <span className="ml-3 align-middle text-[9px] uppercase tracking-[0.16em] text-amber-300/80">
                        Correspondance partielle
                      </span>
                    )}
                    {appliedJobIds.has(offer.jobId) && (
                      <span className="ml-3 align-middle text-[9px] uppercase tracking-[0.16em] text-emerald-300/80">
                        Candidature envoyée
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    {offer.companyName} · {offer.location || "Localisation non précisée"} · publiée
                    le {offer.createdAt.toLocaleDateString("fr-FR")}
                  </p>
                  <p className="mt-3 text-xs leading-5 text-white/50">{offer.reasons.join(" ")}</p>
                  {offer.matchedSkills.length > 0 && (
                    <p className="mt-2 text-xs text-emerald-300/80">
                      Compétences correspondantes : {offer.matchedSkills.slice(0, 6).join(", ")}
                    </p>
                  )}
                  {offer.missingSkills.length > 0 && (
                    <p className="mt-2 text-xs text-white/30">
                      Écarts à combler : {offer.missingSkills.slice(0, 5).join(", ")}
                    </p>
                  )}
                  {offer.absentCriteria.length > 0 && (
                    <p className="mt-2 text-xs text-white/25">
                      Critères non renseignés sur l&apos;offre, donc non évalués :{" "}
                      {offer.absentCriteria.join(" ")}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
                  <div className="min-w-20 border border-[#c7a15a]/30 px-4 py-3 text-center">
                    <p className="font-serif text-2xl text-[#c7a15a]">{offer.score}</p>
                    <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">/100</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/offres/${offer.jobId}`} className={linkClass}>
                      Voir l&apos;offre →
                    </Link>
                    {!appliedJobIds.has(offer.jobId) && (
                      <Link href={`/espace/candidat?jobId=${offer.jobId}`} className={linkClass}>
                        Postuler directement
                      </Link>
                    )}
                    <DismissOfferControl jobId={offer.jobId} jobTitle={offer.title} />
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      <section aria-labelledby="offres-ecartees" className="mt-12 border border-white/10 p-6">
        <h2 id="offres-ecartees" className="font-serif text-2xl text-white">
          Offres écartées
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
          Les offres que vous avez écartées ne figurent plus dans vos recommandations ni dans les
          résultats ci-dessus. Vos motifs restent internes au cabinet et ne sont jamais transmis
          aux entreprises. Vous pouvez réafficher une offre à tout moment.
        </p>
        {dismissedOffers.length === 0 ? (
          <p className="mt-5 text-sm text-white/40">
            Vous n&apos;avez écarté aucune offre pour le moment.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {dismissedOffers.map(({ entry, offer }) =>
              offer ? (
                <article
                  key={entry.jobId}
                  className="flex flex-col gap-4 border border-white/10 bg-[#111] p-5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-serif text-lg text-white/80">{offer.title}</p>
                    <p className="mt-1 text-xs text-white/40">
                      {offer.companyName} · {offer.location || "Localisation non précisée"} ·
                      score {offer.score}/100
                    </p>
                    <p className="mt-2 text-xs text-white/35">
                      Motif : {feedbackReasonLabel(entry.reason)}
                      {entry.comment ? ` — « ${entry.comment} »` : ""} · écartée le{" "}
                      {new Date(entry.dismissedAt).toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Link href={`/offres/${offer.jobId}`} className={linkClass}>
                      Voir l&apos;offre →
                    </Link>
                    <RestoreOfferControl jobId={offer.jobId} jobTitle={offer.title} />
                  </div>
                </article>
              ) : null,
            )}
          </div>
        )}
      </section>
    </section>
  );
}

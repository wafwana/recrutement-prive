import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import BackButton from "@/components/navigation/BackButton";
import TrouvailleDecisionButtons from "@/components/owner/TrouvailleDecisionButtons";
import FileQuotidienneLot from "@/components/owner/FileQuotidienneLot";
import ToutSelectionner from "@/components/owner/ToutSelectionner";
import { joursAttente, lotPrioritaire, propositionAutoPrete, resumeObjectif, trierFilePrioritaire } from "@/lib/owner/file-quotidienne";
import JobsoraImportButton from "@/components/owner/JobsoraImportButton";
import IndeedImportButton from "@/components/owner/IndeedImportButton";
import { JOBSORA_OFFERS } from "@/lib/owner/jobsora-dossiers";
import { INDEED_OFFERS } from "@/lib/owner/indeed-dossiers";
import {
  anonymizedProfileLabel,
  PENDING_OFFER_STATUSES,
  PENDING_PROFILE_STATUSES,
  QUALIFYING_OFFER_STATUSES,
} from "@/lib/owner/ines-trouvailles";

export const dynamic = "force-dynamic";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

// Ines — trouvailles à valider + dossiers en cours, OWNER seul.
// Ines trouve via le sourcing/matching existants ; vous acceptez ou refusez
// chaque trouvaille ; accepté = dossier créé directement + processus lancé.
export default async function InesTrouvaillesPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || session?.user?.role !== "OWNER") redirect("/espace");
  // Revérification en base, fail-closed : Ines est réservée à l'OWNER.
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (owner?.role !== "OWNER") redirect("/espace");

  const [
    pendingOffers,
    qualifyingCount,
    pendingProfiles,
    acceptedOffers,
    acceptedProfiles,
    presentationsCount,
    applicationsCount,
  ] = await Promise.all([
    prisma.externalJobOpportunity.findMany({
      where: { status: { in: [...PENDING_OFFER_STATUSES, ...QUALIFYING_OFFER_STATUSES] } },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      select: {
        id: true, title: true, companyName: true, country: true, city: true,
        categoryCode: true, subCategoryCode: true, salary: true, source: true,
        status: true, rawData: true, updatedAt: true,
      },
    }),
    prisma.externalJobOpportunity.count({ where: { status: { in: [...QUALIFYING_OFFER_STATUSES] } } }),
    prisma.sourcedCandidate.findMany({
      where: {
        status: { in: [...PENDING_PROFILE_STATUSES] },
        OR: [{ source: { not: "PLATFORM_CV_INTAKE" } }, { consentStatus: "AUTHORIZED" }],
      },
      orderBy: [{ matchingScore: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: {
        id: true, headline: true, location: true, skills: true,
        experienceYears: true, matchingScore: true, source: true, status: true,
      },
    }),
    prisma.externalJobOpportunity.findMany({
      where: { status: "INTEGRATED_DRAFT" },
      orderBy: [{ updatedAt: "desc" }],
      take: 50,
      select: { id: true, title: true, companyName: true, country: true, city: true, rawData: true, updatedAt: true },
    }),
    prisma.sourcedCandidate.findMany({
      where: { status: "VALIDATED" },
      orderBy: [{ updatedAt: "desc" }],
      take: 50,
      select: { id: true, headline: true, location: true, matchingScore: true, updatedAt: true },
    }),
    prisma.missionPresentation.count({ where: { state: { not: "MISSION_TERMINEE" } } }),
    prisma.application.count(),
  ]);

  const pendingTotal = pendingOffers.length + pendingProfiles.length;
  const matchCountOf = (offer: (typeof pendingOffers)[number]) => {
    const m = asRecord(asRecord(offer.rawData).matching).topMatches;
    return Array.isArray(m) ? m.length : 0;
  };
  const offresPrioritaires = trierFilePrioritaire(pendingOffers.map((o) => ({ ...o, matchCount: matchCountOf(o) })));
  const lotOffres = lotPrioritaire(offresPrioritaires);
  const profilsPrioritaires = [...pendingProfiles].sort((a, b) => (b.matchingScore ?? 0) - (a.matchingScore ?? 0));
  const debutJour = new Date(); debutJour.setHours(0, 0, 0, 0);
  const dossiersAujourdhui = acceptedOffers.filter((o) => new Date(o.updatedAt) >= debutJour).length;
  const propositionsPretes = offresPrioritaires.filter((o) => propositionAutoPrete(o)).length;
  const objectif = resumeObjectif(dossiersAujourdhui, propositionsPretes);

  return (
    <section className="mx-auto w-[min(1280px,calc(100%-32px))] py-10 md:py-14">
      <BackButton />
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Ines · réservée à l’OWNER</p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">Ines — trouvailles à valider</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/60">
        Ines trouve les offres et les profils avec le sourcing et le matching existants. Vous acceptez ou refusez
        chaque trouvaille : <strong className="text-white">accepté = dossier créé directement et processus lancé</strong>,
        refusé = motif journalisé. Aucun contact automatique, aucune identité exposée avant votre validation.
      </p>


      <div className="mt-8 border border-emerald-500/60 bg-emerald-500/10 p-5">
        <p className="text-base font-bold text-white">🎯 File prioritaire du jour — objectif 10 contrats/jour</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/75">{objectif.message}</p>
        <p className="mt-2 text-sm text-white/65">
          {pendingTotal} proposition(s) en attente non traitée(s) · {propositionsPretes} proposition(s) Ines déjà préparée(s) automatiquement (dossiers en attente avec candidats matchés) ·
          {" "}<Link href="/espace/owner/offres-vivier?status=INTEGRATED_DRAFT#fiches" className="text-emerald-300 underline underline-offset-4">suivre les dossiers et contrats →</Link>
        </p>
        <FileQuotidienneLot
          offres={lotOffres.map((o) => ({ kind: "OFFER" as const, id: o.id, label: o.title }))}
          profils={profilsPrioritaires.slice(0, 10).map((pr) => ({ kind: "PROFILE" as const, id: pr.id, label: pr.headline || "Profil" }))}
        />
      </div>

      <div className="mt-8 border border-[#F97316]/70 bg-[#F97316]/10 p-5">
        <p className="text-base font-bold text-white">🔔 Offres Indeed à traiter (fichier du 2 janvier 2027) ({INDEED_OFFERS.length} offres triées)</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/70">
          Fichiers transmis par l’OWNER : 47 offres au total (33 Indeed + 14 Jobsora), offres récentes dédupliquées mises à traiter avec dossier prospect par entreprise,
          1 ancienne écartée (publiée en février 2026). Un clic les rentre ci-dessous et sur la banderole Alertes Ines :
          vous acceptez chaque offre, Ines lance directement le processus complet (sourcing, rematching, propositions,
          dossier suivi). Aucun envoi avant le 04/01/2027 et votre validation, rien promis.
        </p>
        <div className="mt-4"><IndeedImportButton /></div>
      </div>

      <div className="mt-8 border border-[#F97316]/70 bg-[#F97316]/10 p-5">
        <p className="text-base font-bold text-white">🔔 Dossiers Jobsora à traiter ({JOBSORA_OFFERS.length} offres triées)</p>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/70">
          Heineken, SNCF, Rubix, APEI, Armée de l’Air, plus fiches du 2 janvier 2027 (soudeurs, médecins Denain, IAD, Migen…) avec dossier prospect par entreprise —
          alertes Jobsora des 26 et 27 décembre 2026, dédupliquées, provenance conservée. Un clic les met à traiter
          ci-dessous et sur la banderole Alertes Ines : vous acceptez, Ines lance directement le processus.
          Aucun envoi avant le 04/01/2027 et votre validation, rien promis.
        </p>
        <div className="mt-4"><JobsoraImportButton /></div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        <a href="#offres-a-decider" className="block border border-[#F97316]/60 bg-[#F97316]/10 p-5 hover:bg-[#F97316]/20">
          <p className="text-xs text-white/55">Trouvailles en attente de votre décision</p>
          <p className="mt-2 font-serif text-3xl text-[#F97316]">{pendingTotal}</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/40">Voir les fiches →</p>
        </a>
        <div className="border border-white/10 bg-[#111] p-5">
          <p className="text-xs text-white/45">Offres en qualification — décidables dès maintenant</p>
          <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{qualifyingCount}</p>
          <Link href="/espace/owner/offres-vivier" className="mt-2 inline-block text-xs text-[#f1ce8b] underline underline-offset-4">Voir le vivier des offres →</Link>
        </div>
        <a href="#dossiers-en-cours" className="block border border-white/10 bg-[#111] p-5 hover:border-[#c7a15a]/60">
          <p className="text-xs text-white/45">Dossiers offres en cours</p>
          <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{acceptedOffers.length}</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/40">Voir les fiches →</p>
        </a>
        <a href="#dossiers-en-cours" className="block border border-white/10 bg-[#111] p-5 hover:border-[#c7a15a]/60">
          <p className="text-xs text-white/45">Dossiers profils en cours</p>
          <p className="mt-2 font-serif text-3xl text-[#c7a15a]">{acceptedProfiles.length}</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/40">Voir les fiches →</p>
        </a>
      </div>

      <div className="mt-8 flex flex-wrap gap-3"><a href="#offres-a-decider" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">✅ Décider les offres ({pendingOffers.length})</a><a href="#profils-a-decider" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">👥 Décider les profils ({pendingProfiles.length})</a></div>
      <h2 id="offres-a-decider" className="mt-12 scroll-mt-24 font-serif text-3xl">1 · Offres trouvées par Ines ({pendingOffers.length})</h2>
      {pendingOffers.length ? (
        <>
        <ToutSelectionner name="lot-offre" label="offres" />
        <div className="mt-5 space-y-4">
          {offresPrioritaires.map((offer, rang) => {
            const matchCount = offer.matchCount;
            const attente = joursAttente(offer.updatedAt);
            return (
              <article key={offer.id} className="border border-white/10 bg-[#0d1117] p-5">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">
                  Offre {offer.status === "MATCHING" ? "matchée" : "qualifiée"} · {offer.categoryCode || "métier à préciser"}
                  {offer.subCategoryCode ? ` / ${offer.subCategoryCode}` : ""} · source {offer.source}
                </p>
                <h3 className="mt-2 text-xl text-white">{rang < 10 ? <span className="mr-2 border border-emerald-500/60 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-300">Priorité du jour #{rang + 1}</span> : null}{offer.title}</h3>
                <label className="mt-2 flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="lot-offre" value={offer.id} data-label={offer.title} className="h-5 w-5 accent-emerald-500" /> Cocher pour accepter par lot</label>
                {propositionAutoPrete(offer) ? <p className="mt-2 border border-[#F97316]/50 bg-[#F97316]/10 p-3 text-sm text-[#fdba74]">🤖 En attente depuis {attente} jour(s) sans traitement : Ines a préparé la proposition automatiquement ({matchCount} candidat(s) matché(s)). <Link href={`/espace/owner/offres-vivier/${offer.id}/propositions`} className="font-semibold underline underline-offset-4">Voir l'aperçu et valider l'envoi →</Link></p> : null}
                <p className="mt-1 text-sm text-white/65">
                  {offer.companyName || "Entreprise non renseignée"} · {[offer.city, offer.country].filter(Boolean).join(", ") || "lieu non précisé"}
                  {offer.salary ? ` · ${offer.salary}` : ""}
                </p>
                <p className="mt-1 text-xs text-white/45">
                  {matchCount} profil(s) rapproché(s) par le matching existant ·{" "}
                  <Link href={`/espace/owner/offres-vivier/${offer.id}`} className="text-[#f1ce8b] underline underline-offset-4">Ouvrir la fiche complète</Link>
                </p>
                <TrouvailleDecisionButtons kind="OFFER" id={offer.id} label={`l’offre ${offer.title}`} />
              </article>
            );
          })}
        </div>
        </>
      ) : (
        <p className="mt-5 border border-white/10 bg-[#111] p-6 text-sm text-white/55">
          Aucune offre qualifiée en attente. Ines continue le sourcing :{" "}
          <Link href="/espace/owner/sourcing" className="text-[#f1ce8b] underline underline-offset-4">voir / lancer le sourcing</Link>
          {" "}ou <Link href="/espace/owner/offres-vivier" className="text-[#f1ce8b] underline underline-offset-4">le vivier des offres</Link>.
        </p>
      )}

      <h2 id="profils-a-decider" className="mt-12 scroll-mt-24 font-serif text-3xl">2 · Profils trouvés par Ines ({pendingProfiles.length}) — acceptez ou refusez chaque profil</h2>
      <p className="mt-2 text-sm text-white/50">Profils anonymisés dans cette file : aucune identité, aucun contact automatique.</p>
      {pendingProfiles.length ? (
        <>
        <ToutSelectionner name="lot-profil" label="profils / candidats" />
        <div className="mt-5 space-y-4">
          {profilsPrioritaires.map((profile) => (
            <article key={profile.id} className="border border-white/10 bg-[#0d1117] p-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">
                {anonymizedProfileLabel(profile.id)} · source {profile.source}
                {typeof profile.matchingScore === "number" ? ` · compatibilité ${profile.matchingScore}/100` : ""}
              </p>
              <h3 className="mt-2 text-xl text-white">{profile.headline || "Profil sourcé sans intitulé"}</h3>
              <label className="mt-2 flex items-center gap-2 text-sm text-white/70"><input type="checkbox" name="lot-profil" value={profile.id} data-label={profile.headline || "Profil"} className="h-5 w-5 accent-[#F97316]" /> Cocher pour accepter par lot</label>
              <p className="mt-1 text-sm text-white/65">
                {profile.location || "Lieu non précisé"}
                {profile.experienceYears !== null ? ` · ${profile.experienceYears} an(s) d’expérience` : ""}
              </p>
              {stringList(profile.skills).length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {stringList(profile.skills).slice(0, 10).map((skill) => (
                    <span key={skill} className="border border-white/15 px-2 py-1 text-[11px] text-white/70">{skill}</span>
                  ))}
                </div>
              ) : null}
              <TrouvailleDecisionButtons kind="PROFILE" id={profile.id} label={`le ${anonymizedProfileLabel(profile.id)}`} />
            </article>
          ))}
        </div>
        </>
      ) : (
        <p className="mt-5 border border-white/10 bg-[#111] p-6 text-sm text-white/55">
          Aucun profil en attente. Ines continue la recherche :{" "}
          <Link href="/espace/owner/recherche-proactive" className="text-[#f1ce8b] underline underline-offset-4">recherche proactive de profils</Link>
          {" "}ou <Link href="/espace/owner/sourcing/qualification" className="text-[#f1ce8b] underline underline-offset-4">qualification des profils</Link>.
        </p>
      )}

      <h2 id="dossiers-en-cours" className="mt-14 font-serif text-3xl">3 · Dossiers en cours — où ils sont</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/espace/owner/offres-vivier?status=INTEGRATED_DRAFT", title: "Dossiers offres acceptées", detail: `${acceptedOffers.length} brouillon(s) interne(s) dans le vivier` },
          { href: "/espace/owner/sourcing/qualification", title: "Dossiers profils validés", detail: `${acceptedProfiles.length} profil(s) validé(s) dans le vivier profils` },
          { href: "/espace/owner/matching", title: "Matching en cours", detail: "Offres ↔ profils rapprochés, propositions anonymisées" },
          { href: "/espace/presentations", title: "Présentations anonymisées", detail: `${presentationsCount} présentation(s) active(s) · ${applicationsCount} candidature(s)` },
        ].map((card) => (
          <Link key={card.href} href={card.href} className="border border-white/10 bg-[#111] p-5 hover:border-[#c7a15a]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]">
            <p className="font-semibold text-white">{card.title} →</p>
            <p className="mt-2 text-sm text-white/55">{card.detail}</p>
          </Link>
        ))}
      </div>

      <h3 className="mt-8 text-lg font-semibold text-white">Dossiers offres acceptées ({acceptedOffers.length})</h3>
      {acceptedOffers.length ? (
        <ul className="mt-3 divide-y divide-white/10 border border-white/10">
          {acceptedOffers.map((offer) => (
            <li key={offer.id} className="flex flex-wrap items-center justify-between gap-3 bg-[#0d1117] p-4">
              <div>
                <p className="text-white">{offer.title}</p>
                <p className="text-xs text-white/45">
                  {offer.companyName || "Entreprise à vérifier"} · {[offer.city, offer.country].filter(Boolean).join(", ")} ·
                  dossier brouillon interne, entreprise en attente de vérification, aucune publication
                </p>
              </div>
              <Link href={`/espace/owner/offres-vivier/${offer.id}`} className="inline-flex min-h-11 items-center border border-[#c7a15a]/60 px-4 py-2 text-sm font-semibold text-[#f1ce8b] hover:bg-[#c7a15a]/10">
                Ouvrir le dossier →
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-white/50">Aucun dossier offre accepté pour le moment : acceptez une trouvaille ci-dessus, le dossier apparaîtra ici immédiatement.</p>
      )}

      <h3 className="mt-8 text-lg font-semibold text-white">Dossiers profils acceptés ({acceptedProfiles.length})</h3>
      {acceptedProfiles.length ? (
        <ul className="mt-3 divide-y divide-white/10 border border-white/10">
          {acceptedProfiles.map((profile) => (
            <li key={profile.id} className="flex flex-wrap items-center justify-between gap-3 bg-[#0d1117] p-4">
              <div>
                <p className="text-white">{anonymizedProfileLabel(profile.id)} — {profile.headline || "Profil validé"}</p>
                <p className="text-xs text-white/45">
                  {profile.location || "Lieu non précisé"}
                  {typeof profile.matchingScore === "number" ? ` · compatibilité ${profile.matchingScore}/100` : ""} ·
                  validé, matching et propositions anonymisées existants, aucun contact automatique
                </p>
              </div>
              <Link href="/espace/owner/sourcing/qualification" className="inline-flex min-h-11 items-center border border-[#c7a15a]/60 px-4 py-2 text-sm font-semibold text-[#f1ce8b] hover:bg-[#c7a15a]/10">
                Ouvrir le vivier profils →
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-white/50">Aucun dossier profil accepté pour le moment : acceptez une trouvaille ci-dessus, le dossier apparaîtra ici immédiatement.</p>
      )}
    </section>
  );
}

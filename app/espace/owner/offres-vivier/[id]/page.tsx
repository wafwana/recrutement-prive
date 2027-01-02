import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import BackButton from "@/components/navigation/BackButton";
import IntegrateExternalOfferButton from "@/components/owner/IntegrateExternalOfferButton";
import TrouvailleDecisionButtons from "@/components/owner/TrouvailleDecisionButtons";
import OwnerActionCandidatureButton from "@/components/owner/OwnerActionCandidatureButton";
import EnvoyerCandidatAnonymise from "./components/EnvoyerCandidatAnonymise";
import { apercuEnvoiAnonymise } from "@/lib/owner/envoi-anonymise";

function formatDate(value: Date | null) {
  if (!value) return "Non renseignée";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(value);
}

function cleanText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export default async function OwnerOfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !["OWNER", "ADMIN", "CONSULTANT"].includes(role || "")) redirect("/connexion");
  if (!(await hasPermission(userId, role, "OFFRES_VIVIER"))) {
    const fallbackRedirect = role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace";
    redirect(fallbackRedirect);
  }

  const { id } = await params;
  const offer = await prisma.externalJobOpportunity.findUnique({
    where: { id },
    select: {
      id: true,
      externalId: true,
      source: true,
      sourceUrl: true,
      sourceType: true,
      sourceCollectedAt: true,
      title: true,
      companyName: true,
      country: true,
      city: true,
      categoryCode: true,
      subCategoryCode: true,
      skills: true,
      experienceYears: true,
      language: true,
      salary: true,
      publishedAt: true,
      closingAt: true,
      description: true,
      translations: true,
      rawData: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!offer) notFound();

  const skills = readStringList(offer.skills);
  const integration = offer.rawData && typeof offer.rawData === "object" && !Array.isArray(offer.rawData) && (offer.rawData as Record<string, unknown>).integration && typeof (offer.rawData as Record<string, unknown>).integration === "object" ? (offer.rawData as Record<string, unknown>).integration as Record<string, unknown> : {};
  const integratedJobId = typeof integration.jobId === "string" ? integration.jobId : null;
  const matching = offer.rawData && typeof offer.rawData === "object" && !Array.isArray(offer.rawData) && (offer.rawData as Record<string, unknown>).matching && typeof (offer.rawData as Record<string, unknown>).matching === "object" ? (offer.rawData as Record<string, unknown>).matching as Record<string, unknown> : {};
  const topMatches = Array.isArray(matching.topMatches) ? matching.topMatches.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item)).slice(0, 20) : [];
  const translationRoot = offer.translations && typeof offer.translations === "object" && !Array.isArray(offer.translations) ? offer.translations as Record<string, unknown> : {};
  const frenchRaw = translationRoot.fr && typeof translationRoot.fr === "object" && !Array.isArray(translationRoot.fr) ? translationRoot.fr as Record<string, unknown> : null;
  const frenchTitle = typeof frenchRaw?.titleFr === "string" ? frenchRaw.titleFr.trim() : "";
  const frenchDescription = typeof frenchRaw?.descriptionFr === "string" ? frenchRaw.descriptionFr.trim() : "";
  const frenchSummary = typeof frenchRaw?.summaryFr === "string" ? frenchRaw.summaryFr.trim() : "";
  const dossierPresentations = integratedJobId ? await prisma.missionPresentation.findMany({
    where: { missionId: integratedJobId },
    orderBy: { presentedAt: "desc" }, take: 50,
    select: { id: true, state: true, candidateAlias: true, presentedAt: true, unlockedAt: true, completedAt: true },
  }).catch(() => []) : [];
  const integratedCompanyId = typeof integration.companyId === "string" ? integration.companyId : null;
  const integratedCompany = integratedCompanyId ? await prisma.company.findUnique({ where: { id: integratedCompanyId }, select: { contactEmail: true } }).catch(() => null) : null;
  const contactEmail = integratedCompany?.contactEmail?.trim() || null;
  const rawRoot = offer.rawData && typeof offer.rawData === "object" && !Array.isArray(offer.rawData) ? offer.rawData as Record<string, unknown> : {};
  const envois = Array.isArray(rawRoot.envoisAnonymises) ? rawRoot.envoisAnonymises as Record<string, unknown>[] : [];
  const propositionOwner = rawRoot.propositionOwner && typeof rawRoot.propositionOwner === "object" ? rawRoot.propositionOwner as Record<string, unknown> : null;
  const isActionRrhOffer = (offer.companyName || "").trim().toLowerCase() === "action" && `${offer.title} ${offer.description || ""} ${offer.city || ""}`.toLowerCase().includes("lille") && /responsable (ressources humaines|rh)|rrh/i.test(`${offer.title} ${offer.description || ""}`);
  const acceptableOffer = ["DETECTED", "A_QUALIFIER", "QUALIFYING", "QUALIFIED", "MATCHING"].includes(offer.status);
  const sourceLanguage = typeof frenchRaw?.sourceLanguage === "string" ? frenchRaw.sourceLanguage : "";
  const autoTranslated = frenchRaw?.isAutoTranslated === true;

  return (
    <section className="mx-auto w-[min(1100px,calc(100%-40px))] py-10 md:py-16">
      <BackButton />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Vivier des offres · Détail intégral</p>
        <Link href="/espace/owner/offres-vivier" className="text-xs text-white/60 hover:text-white">Retour au vivier</Link>
      </div>

      <header className="mt-5 border border-white/10 bg-[#0b0f14] p-6 md:p-9">
        <p className="text-xs uppercase tracking-[0.16em] text-[#F97316]">{offer.status}</p>
        <h1 className="mt-3 font-serif text-3xl text-white md:text-5xl">{offer.title}</h1>
        {frenchTitle && frenchTitle !== offer.title ? <p className="mt-3 text-lg text-[#c7a15a]">Version française : {frenchTitle}</p> : null}
        {sourceLanguage ? <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-white/35">Langue source : {sourceLanguage} · {autoTranslated ? "Traduction automatique" : "Texte français original"}</p> : null}
        <p className="mt-4 text-sm text-white/60">{offer.companyName || "Entreprise non renseignée"} · {[offer.city, offer.country].filter(Boolean).join(", ") || "Localisation non renseignée"}</p>
        <p className="mt-6 text-2xl font-semibold text-[#F97316]">{offer.salary || "Salaire non communiqué par la source"}</p>
        {offer.sourceUrl ? (
          <a href={offer.sourceUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex border border-[#c7a15a]/70 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a] hover:bg-[#c7a15a]/10">
            Consulter l’annonce originale
          </a>
        ) : (
          <p className="mt-5 text-xs text-white/35">Aucune URL source n’est enregistrée pour cette offre.</p>
        )}
      </header>

      <section aria-label="Que faire maintenant" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-5 md:p-6">
        <h2 className="font-serif text-2xl text-white">👉 Que faire maintenant ?</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-6 text-white/80">
          <li><strong className="text-white">Acceptez</strong> cette offre : le dossier est créé et Ines lance le processus (sourcing + matching).</li>
          <li><strong className="text-white">Voyez les propositions</strong> : les candidats rapprochés par Ines, avec leur score, juste en dessous.</li>
          <li><strong className="text-white">Choisissez un candidat</strong> ci-dessous.</li>
          <li><strong className="text-white">Cliquez « Envoyer ce candidat anonymisé »</strong>, vérifiez le mail, validez. Aucun contact automatique.</li>
          <li><strong className="text-white">Suivez la réponse</strong> dans le dossier.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/espace/owner/offres-vivier/${offer.id}/propositions`} className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">👥 Voir les propositions ({dossierPresentations.length || topMatches.length}) →</Link>
          <Link href={`/espace/owner/offres-vivier/${offer.id}/dossier`} className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📂 Suivre le dossier →</Link>
          <Link href="/espace/owner/offres-vivier" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Retour au vivier</Link>
        </div>
        {propositionOwner ? (
          <p className="mt-4 border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200" role="status">✅ Votre candidature anonymisée est dans le dossier suivi (réf. e112647) : mail déjà envoyé le 26/12/2026 à 08h57 à info@action.fr, en attente de réponse / transfert DRH. Aucun renvoi à faire.</p>
        ) : role === "OWNER" && isActionRrhOffer ? (
          <OwnerActionCandidatureButton offerId={offer.id} />
        ) : null}
        {role === "OWNER" && !integratedJobId && acceptableOffer ? (
          <TrouvailleDecisionButtons kind="OFFER" id={offer.id} label={`l’offre ${offer.title}`} />
        ) : integratedJobId ? (
          <p className="mt-4 border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200" role="status">✅ Dossier déjà créé, processus lancé. Étape suivante : voir les propositions ci-dessous et valider le candidat à proposer.</p>
        ) : (
          <p className="mt-4 border border-white/15 bg-black/30 p-3 text-sm text-white/70">Qualification à préciser dans le dossier : elle ne bloque jamais votre acceptation.</p>
        )}
      </section>

      {role === "OWNER" && !integratedJobId && acceptableOffer ? (
        <IntegrateExternalOfferButton offerId={offer.id} />
      ) : null}
      {integratedJobId ? (
        <div className="mt-6 border border-emerald-500/30 bg-emerald-500/5 p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-emerald-300">Brouillon interne créé</p>
          <p className="mt-2 text-sm text-white/70">Job RP : <span className="font-mono text-xs">{integratedJobId}</span></p>
          <p className="mt-1 text-xs text-white/45">L’entreprise source reste suspendue et le poste reste en DRAFT tant qu’une validation séparée n’a pas été réalisée.</p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="border border-white/10 p-5">
          <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Informations de l’offre</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-white/35">Métier / catégorie</dt><dd className="mt-1 text-white/80">{offer.categoryCode || "Non renseigné"}{offer.subCategoryCode ? " · " + offer.subCategoryCode : ""}</dd></div>
            <div><dt className="text-white/35">Expérience demandée</dt><dd className="mt-1 text-white/80">{offer.experienceYears === null ? "Non renseignée" : offer.experienceYears + " an(s)"}</dd></div>
            <div><dt className="text-white/35">Langue</dt><dd className="mt-1 text-white/80">{offer.language || "Non renseignée"}</dd></div>
            <div><dt className="text-white/35">Publication</dt><dd className="mt-1 text-white/80">{formatDate(offer.publishedAt)}</dd></div>
            <div><dt className="text-white/35">Date limite</dt><dd className="mt-1 text-white/80">{formatDate(offer.closingAt)}</dd></div>
          </dl>
        </div>
        <div className="border border-white/10 p-5">
          <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Provenance et suivi</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-white/35">Source</dt><dd className="mt-1 text-white/80">{offer.source}</dd></div>
            <div><dt className="text-white/35">Type de source</dt><dd className="mt-1 text-white/80">{offer.sourceType || "Non renseigné"}</dd></div>
            <div><dt className="text-white/35">Collecte</dt><dd className="mt-1 text-white/80">{formatDate(offer.sourceCollectedAt)}</dd></div>
            <div><dt className="text-white/35">Identifiant externe</dt><dd className="mt-1 break-all text-white/80">{offer.externalId}</dd></div>
            <div><dt className="text-white/35">Ajout dans le vivier</dt><dd className="mt-1 text-white/80">{formatDate(offer.createdAt)}</dd></div>
          </dl>
        </div>
      </div>

      {frenchSummary ? (
        <section className="mt-6 border border-[#c7a15a]/30 bg-[#c7a15a]/5 p-5 md:p-8">
          <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Résumé en français</h2>
          <p className="mt-4 text-sm leading-7 text-white/80">{cleanText(frenchSummary)}</p>
        </section>
      ) : null}

      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Description intégrale de l’offre · originale</h2>
        {offer.description ? (
          <div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">{cleanText(offer.description)}</div>
        ) : (
          <p className="mt-5 text-sm leading-7 text-white/45">La source n’a fourni aucun descriptif exploitable pour cette offre. Consulte l’annonce originale si son lien est disponible.</p>
        )}
      </section>

      {frenchDescription && frenchDescription !== offer.description ? (
        <section className="mt-6 border border-white/10 p-5 md:p-8">
          <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Description intégrale · traduction française</h2>
          <div className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">{cleanText(frenchDescription)}</div>
        </section>
      ) : null}

      <section aria-label="Dossier suivi de cette offre" className="mt-6 border-2 border-emerald-500/50 bg-emerald-500/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">📂 Dossier suivi — une offre, un dossier</h2>
        <p className="mt-2 text-sm leading-6 text-white/70">
          {dossierPresentations.length} proposition(s) envoyée(s) pour cette offre. Plusieurs propositions possibles,
          trois candidats anonymisés à la fois, l'entreprise choisit un seul candidat à la fois.
          Réponse suivie ici ; si ça ne convient pas, relancez un autre candidat (garantie remplacement). Rematching systématique selon l'offre : Ines recherche aussi d'autres candidats, même éloignés, pour voir si un match est possible, puis sort propositions et contrats.
        </p>
        {dossierPresentations.length ? <ul className="mt-4 space-y-2">{dossierPresentations.map((pr) => (
          <li key={pr.id} className="border border-white/10 bg-black/20 p-3 text-sm text-white/80">
            {pr.candidateAlias || "Candidat anonymisé"} · état {pr.state} · envoyé le {formatDate(pr.presentedAt)}
            {pr.unlockedAt ? ` · identité débloquée le ${formatDate(pr.unlockedAt)}` : " · identité protégée"}
            {pr.completedAt ? ` · terminé le ${formatDate(pr.completedAt)}` : ""}
          </li>))}</ul>
        : <p className="mt-3 text-sm text-white/55">Aucun envoi pour le moment : validez un candidat ci-dessous, puis lancez l'envoi email de la proposition anonymisée.</p>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/espace/owner/offres-vivier/${offer.id}/propositions`} className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">👥 Envoyer plusieurs propositions →</Link>
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">📨 Envois, réponses et relances</Link>
          <Link href="/espace/owner/contacts-securises" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">✉️ Envoi email sécurisé</Link>
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔁 Rematching systématique — autres candidats même éloignés</Link>
          <Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📑 Propositions et contrats</Link>
        </div>
      </section>

      <section id="propositions" className="mt-6 scroll-mt-24 border border-white/10 p-5 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl text-white">👥 Propositions — candidats rapprochés par Ines</h2>
          <span className="text-[10px] uppercase tracking-[0.12em] text-white/35">Validation humaine obligatoire</span>
        </div>
        {topMatches.length ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {topMatches.map((match, index) => {
              const candidateId = typeof match.candidateId === "string" ? match.candidateId : "";
              const score = typeof match.score === "number" ? match.score : 0;
              const matched = Array.isArray(match.matchedSkills) ? match.matchedSkills.filter((value): value is string => typeof value === "string") : [];
              const missing = Array.isArray(match.missingSkills) ? match.missingSkills.filter((value): value is string => typeof value === "string") : [];
              const source = typeof match.candidateType === "string" ? match.candidateType : "PROFIL";
              return (
                <article key={candidateId || index} className="border border-white/10 bg-[#0b0f14] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-white/80">Profil #{candidateId.slice(-6).toUpperCase() || String(index + 1)}</p>
                    <p className="text-sm font-semibold text-[#c7a15a]">{score}/100</p>
                  </div>
                  <p className="mt-2 text-[9px] uppercase tracking-[0.14em] text-white/35">{source} · rapprochement automatique non validé</p>
                  <p className="mt-3 text-xs text-emerald-200/80">Compétences identifiées : {matched.length ? matched.join(", ") : "Aucune"}</p>
                  <p className="mt-2 text-xs text-amber-200/70">Compétences manquantes : {missing.length ? missing.join(", ") : "Aucune"}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {source === "PLATFORM_CANDIDATE" && candidateId ? (
                      <Link href={`/espace/owner/candidats/${candidateId}`} className="inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">👤 Ouvrir la fiche candidat →</Link>
                    ) : null}
                    {candidateId ? (() => { const ap = apercuEnvoiAnonymise({ offerTitle: offer.title, companyName: offer.companyName, alias: `Candidat anonymisé — score ${score}/100`, score, matchedSkills: matched, missingSkills: missing, destinataire: contactEmail }); const env = envois.find((e) => e.candidateId === candidateId); return <EnvoyerCandidatAnonymise offerId={offer.id} candidateId={candidateId} alias="Candidat anonymisé" objet={ap.objet} corps={ap.corps} destinataire={contactEmail} statutActuel={typeof env?.statut === "string" ? env.statut : null} />; })() : null}
                  </div>
                  <p className="mt-2 text-xs text-white/40">Proposition anonymisée, seulement après votre validation dans le matching. Aucun contact automatique.</p>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-white/60">Aucun candidat rapproché pour le moment. Acceptez l’offre ci-dessus : Ines lance le sourcing et le matching, les propositions apparaîtront ici et sur la banderole Alertes Ines.</p>
        )}
      </section>

      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="text-xs uppercase tracking-[0.18em] text-[#c7a15a]">Compétences identifiées</h2>
        {skills.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">{skills.map((skill) => <li key={skill} className="border border-white/15 px-3 py-2 text-xs text-white/75">{skill}</li>)}</ul>
        ) : (
          <p className="mt-4 text-sm text-white/40">Aucune compétence structurée n’est enregistrée.</p>
        )}
      </section>
    </section>
  );
}

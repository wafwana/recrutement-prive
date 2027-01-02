import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { statutOffreFr, prochaineActionDossier, propositionsPrepareesFromMatches } from "@/lib/owner/dossier-processus";
import EnvoyerCandidatAnonymise from "../components/EnvoyerCandidatAnonymise";
import { apercuEnvoiAnonymise, statutEnvoiFr } from "@/lib/owner/envoi-anonymise";

function asRecord(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; }
function fmt(d: Date | null) { return d ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(d) : "Non renseignée"; }

async function loadOffer(id: string) {
  const session = await auth();
  const userId = session?.user?.id; const role = session?.user?.role;
  if (!userId || !["OWNER", "ADMIN", "CONSULTANT"].includes(role || "")) redirect("/connexion");
  if (!(await hasPermission(userId, role, "OFFRES_VIVIER"))) redirect(role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace");
  const offer = await prisma.externalJobOpportunity.findUnique({ where: { id } });
  if (!offer) notFound();
  const raw = asRecord(offer.rawData);
  const integration = asRecord(raw.integration);
  const jobId = typeof integration.jobId === "string" ? integration.jobId : null;
  const presentations = jobId ? await prisma.missionPresentation.findMany({
    where: { missionId: jobId }, orderBy: { presentedAt: "desc" }, take: 50,
    select: { id: true, state: true, candidateAlias: true, presentedAt: true, unlockedAt: true, completedAt: true, securityDetails: true },
  }).catch(() => []) : [];
  const topMatches = Array.isArray(asRecord(raw.matching).topMatches) ? (asRecord(raw.matching).topMatches as unknown[]).filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === "object") : [];
  const preparees = Array.isArray(raw.propositionsPreparees)
    ? (raw.propositionsPreparees as Record<string, unknown>[])
    : propositionsPrepareesFromMatches(topMatches) as unknown as Record<string, unknown>[];
  const companyId = typeof integration.companyId === "string" ? integration.companyId : null;
  const company = companyId ? await prisma.company.findUnique({ where: { id: companyId }, select: { contactEmail: true } }).catch(() => null) : null;
  const envois = Array.isArray(raw.envoisAnonymises) ? raw.envoisAnonymises as Record<string, unknown>[] : [];
  return { offer, raw, jobId, presentations, topMatches, preparees, role, contactEmail: company?.contactEmail?.trim() || null, envois };
}

export default async function OfferDossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { offer, raw, jobId, presentations, topMatches, preparees, contactEmail, envois } = await loadOffer(id);
  const suivi = asRecord(raw.dossierSuivi);
  const propositionOwner = asRecord(raw.propositionOwner);
  const rapproches = topMatches.filter((m) => typeof m.score === "number" && m.score >= 25);
  const prochaine = prochaineActionDossier({
    presentations: presentations.length, propositionsPreparees: preparees.length,
    candidatsRapproches: rapproches.length,
    suiviStatut: typeof suivi.statut === "string" ? suivi.statut : null,
  });
  return (
    <section className="mx-auto w-[min(1100px,calc(100%-40px))] py-10 md:py-16">
      <p className="text-[10px] uppercase tracking-[0.3em] text-emerald-300">Dossier suivi — une offre, un dossier</p>
      <h1 className="mt-3 font-serif text-3xl text-white md:text-5xl">📂 Dossier : {offer.title}</h1>
      <p className="mt-3 text-sm text-white/60">{offer.companyName || "Entreprise à vérifier"} · {[offer.city, offer.country].filter(Boolean).join(", ")} · {statutOffreFr(offer.status)}</p>

      
      <section className="mt-6 border border-white/15 bg-black/20 p-5">
        <h2 className="font-serif text-xl text-white">Que faire maintenant — en 5 étapes simples</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-white/80">
          <li>Accepter l’offre : le dossier se crée.</li>
          <li>Ines cherche les candidats qui correspondent.</li>
          <li>Choisir un candidat ci-dessous.</li>
          <li>Cliquer « Envoyer ce candidat anonymisé », vérifier le mail, valider.</li>
          <li>Suivre la réponse de l’entreprise ici, dans le dossier.</li>
        </ol>
      </section>
      <section className="mt-6 border-2 border-[#F97316]/60 bg-[#F97316]/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Que faire maintenant</h2>
        <p className="mt-3 text-sm text-white/85">{prochaine}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={`/espace/owner/offres-vivier/${offer.id}/propositions`} className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">👥 Voir les propositions ({preparees.length} préparée(s), {presentations.length} envoyée(s)) →</Link>
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">🔁 Relancer la recherche de candidats →</Link>
          <Link href={`/espace/owner/offres-vivier/${offer.id}`} className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Détail de l’offre</Link>
          <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔔 Tous les dossiers en cours →</Link>
        </div>
      </section>

      <section className="mt-8 border-2 border-emerald-500/50 bg-emerald-500/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">État du dossier</h2>
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li>{jobId ? "✅ Dossier créé, processus lancé : rematching et sourcing actifs." : "⏳ Dossier pas encore créé : acceptez l’offre sur sa fiche, le dossier se crée immédiatement et le rematching se lance."}</li>
          <li>Qualification : {offer.categoryCode || "métier à préciser dans le dossier"}{offer.subCategoryCode ? ` · ${offer.subCategoryCode}` : ""}</li>
          <li>Candidats rapprochés par Ines : {rapproches.length}. Propositions anonymisées préparées : {preparees.length} (trois à la fois, un seul choisi à la fois, garantie remplacement). Envoyées : {presentations.length}.</li>
          {typeof suivi.statut === "string" ? <li className="text-emerald-200">Suivi : {suivi.statut === "MAIL_ENVOYE_ATTENTE_REPONSE" ? "mail déjà envoyé, en attente de réponse — ne pas renvoyer" : suivi.statut}{typeof suivi.reference === "string" ? ` · réf. ${suivi.reference}` : ""}</li> : null}
          {typeof propositionOwner.candidateAlias === "string" ? <li>Proposition OWNER : {propositionOwner.candidateAlias}</li> : null}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">📨 Envois, réponses et levées d’anonymat →</Link>
          <Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📑 Contrats →</Link>
        </div>
      </section>

      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Propositions anonymisées préparées ({preparees.length})</h2>
        {preparees.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{preparees.map((pr, i) => (
          <article key={String(pr.candidateId || i)} className="border border-white/10 bg-black/20 p-4 text-sm text-white/80">
            <strong className="text-white">{String(pr.alias || `Candidat anonymisé ${i + 1}`)}</strong>
            <span className="block mt-1">Score {typeof pr.score === "number" ? pr.score : 0}/100 · à valider avant envoi, aucun contact pris.</span>
            {Array.isArray(pr.missingSkills) && pr.missingSkills.length ? <span className="block mt-1 text-white/50">Écarts : {(pr.missingSkills as string[]).slice(0, 4).join(", ")}</span> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {typeof pr.candidateId === "string" && pr.candidateType !== "SOURCED_CANDIDATE" ? <Link href={`/espace/owner/candidats/${pr.candidateId}`} className="inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">👤 Fiche candidat →</Link> : null}
              {typeof pr.candidateId === "string" ? (() => { const ap = apercuEnvoiAnonymise({ offerTitle: offer.title, companyName: offer.companyName, alias: String(pr.alias || "Candidat anonymisé"), score: typeof pr.score === "number" ? pr.score : 0, matchedSkills: Array.isArray(pr.matchedSkills) ? pr.matchedSkills as string[] : [], missingSkills: Array.isArray(pr.missingSkills) ? pr.missingSkills as string[] : [], destinataire: contactEmail }); const env = envois.find((e) => e.candidateId === pr.candidateId); return <EnvoyerCandidatAnonymise offerId={offer.id} candidateId={String(pr.candidateId)} alias={String(pr.alias || "Candidat anonymisé")} objet={ap.objet} corps={ap.corps} destinataire={contactEmail} statutActuel={typeof env?.statut === "string" ? env.statut : null} />; })() : null}
            </div>
          </article>
        ))}</div> : (
          <div className="mt-3 text-sm text-white/70">
            <p>Aucune proposition préparée pour l’instant : ce n’est pas un cul-de-sac, la recherche continue.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">🔁 Rematching élargi →</Link>
              <Link href="/espace/owner/candidats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🗂️ Chercher dans la CVthèque →</Link>
              <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">👥 Profils trouvés par Ines →</Link>
            </div>
          </div>
        )}
      </section>

      
      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Étape 5 — Suivi des réponses ({envois.length})</h2>
        <p className="mt-3 text-sm text-white/70">Si l’entreprise dit oui : contrat de mise en relation puis facture, modèles prêts dans Documents &amp; contrats. Si ça ne convient pas : envoyez le candidat suivant, garantie remplacement.</p>
        <div className="mt-4 flex flex-wrap gap-3"><Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">📑 Contrats et facturation →</Link><Link href="/espace/presentations" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📨 Réponses et levées d’anonymat →</Link></div>
        {envois.length ? <ul className="mt-4 space-y-3">{envois.map((e, i) => <li key={String(e.candidateId || i)} className="border border-white/10 bg-black/20 p-4 text-sm text-white/80"><strong className="text-white">{String(e.alias || "Candidat anonymisé")}</strong> · {statutEnvoiFr(String(e.statut || ""))}{typeof e.prochaineAction === "string" ? <span className="block mt-1">{e.prochaineAction}</span> : null}</li>)}</ul> : <p className="mt-3 text-sm text-white/60">Rien envoyé pour l’instant. Étape suivante : cliquez « Envoyer ce candidat anonymisé » sur un candidat ci-dessus.</p>}
      </section>
      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Offre et entreprise</h2>
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li>Entreprise : {offer.companyName || "à vérifier"}{offer.city || offer.country ? ` · ${[offer.city, offer.country].filter(Boolean).join(", ")}` : ""}</li>
          {offer.salary ? <li>Salaire annoncé : {offer.salary}</li> : null}
          <li>Source : {offer.source}{offer.publishedAt ? ` · publiée le ${fmt(offer.publishedAt)}` : ""}</li>
          {offer.sourceUrl ? <li><a href={offer.sourceUrl} target="_blank" rel="noreferrer" className="text-[#f1ce8b] underline">Voir l’annonce source →</a></li> : null}
        </ul>
        {offer.description ? <p className="mt-4 whitespace-pre-line text-sm leading-6 text-white/70">{offer.description.slice(0, 3000)}</p> : <p className="mt-4 text-sm text-white/60">Description à compléter dans le détail de l’offre.</p>}
        <p className="mt-4 text-sm text-white/60">Contrat de mise en relation : présélection 3 candidats 99 € + 80 € + 70 €, plafond 249 € TTC, imputé sur les honoraires si embauche. Modèles dans Documents &amp; contrats.</p>
      </section>
    </section>
  );
}

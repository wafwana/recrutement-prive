import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { propositionsPrepareesFromMatches } from "@/lib/owner/dossier-processus";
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
  const preparees = Array.isArray(raw.propositionsPreparees) ? (raw.propositionsPreparees as Record<string, unknown>[]) : propositionsPrepareesFromMatches(topMatches) as unknown as Record<string, unknown>[];
  const companyId = typeof integration.companyId === "string" ? integration.companyId : null;
  const company = companyId ? await prisma.company.findUnique({ where: { id: companyId }, select: { contactEmail: true } }).catch(() => null) : null;
  const envois = Array.isArray(raw.envoisAnonymises) ? raw.envoisAnonymises as Record<string, unknown>[] : [];
  return { offer, raw, jobId, presentations, topMatches, preparees, role, contactEmail: company?.contactEmail?.trim() || null, envois };
}

export default async function OfferPropositionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { offer, presentations, topMatches, preparees, contactEmail, envois } = await loadOffer(id);
  return (
    <section className="mx-auto w-[min(1100px,calc(100%-40px))] py-10 md:py-16">
      <p className="text-[10px] uppercase tracking-[0.3em] text-[#F97316]">Propositions — page distincte</p>
      <h1 className="mt-3 font-serif text-3xl text-white md:text-5xl">👥 Propositions pour {offer.title}</h1>
      <p className="mt-3 text-sm text-white/60">{offer.companyName || "Entreprise à vérifier"} · {[offer.city, offer.country].filter(Boolean).join(", ")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={`/espace/owner/offres-vivier/${offer.id}/dossier`} className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">📂 Suivre le dossier →</Link>
        <Link href={`/espace/owner/offres-vivier/${offer.id}`} className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Détail de l’offre</Link>
        <Link href="/espace/presentations" className="inline-flex min-h-11 items-center border border-[#F97316] px-5 py-2.5 text-sm font-bold text-[#F97316]">📨 Présentations et levées d’anonymat →</Link>
      </div>
      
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
      <section className="mt-8 border-2 border-emerald-500/50 bg-emerald-500/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Propositions envoyées / enregistrées ({presentations.length})</h2>
        {presentations.length ? <ul className="mt-4 space-y-3">{presentations.map((pr) => {
          const sec = asRecord(pr.securityDetails);
          return <li key={pr.id} className="border border-white/10 bg-black/20 p-4 text-sm text-white/80">
            <strong className="text-white">{pr.candidateAlias || "Candidat anonymisé"}</strong> · état {pr.state} · {fmt(pr.presentedAt)}
            {typeof sec.status === "string" ? <span className="block mt-1 text-emerald-200">Statut : {sec.status === "MAIL_ENVOYE_ATTENTE_REPONSE" ? "mail déjà envoyé, en attente de réponse — ne pas renvoyer" : sec.status}</span> : null}
            <span className="block mt-1 text-white/50">{pr.unlockedAt ? `Identité débloquée le ${fmt(pr.unlockedAt)}` : "Identité protégée (anonymisée)"}</span>
          </li>;
        })}</ul> : <p className="mt-3 text-sm text-white/60">Aucune proposition envoyée pour cette offre. {preparees.length ? "Validez une proposition préparée ci-dessous, puis lancez l’envoi anonymisé après aperçu." : "Aucun candidat rapproché pour l’instant : relancez la recherche ci-dessous, Ines continue de chercher."}</p>}
      </section>
      <section className="mt-6 border-2 border-emerald-500/50 bg-emerald-500/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Propositions anonymisées préparées par Ines ({preparees.length})</h2>
        {preparees.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{preparees.map((pr, i) => (
          <article key={String(pr.candidateId || i)} className="border border-white/10 bg-black/20 p-4 text-sm text-white/80">
            <strong className="text-white">{String(pr.alias || `Candidat anonymisé ${i + 1}`)}</strong>
            <span className="block mt-1">Score {typeof pr.score === "number" ? pr.score : 0}/100 · à valider avant envoi, un seul à la fois, garantie remplacement.</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {typeof pr.candidateId === "string" && pr.candidateType !== "SOURCED_CANDIDATE" ? <Link href={`/espace/owner/candidats/${pr.candidateId}`} className="inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">👤 Fiche candidat →</Link> : null}
              {typeof pr.candidateId === "string" ? (() => { const ap = apercuEnvoiAnonymise({ offerTitle: offer.title, companyName: offer.companyName, alias: String(pr.alias || "Candidat anonymisé"), score: typeof pr.score === "number" ? pr.score : 0, matchedSkills: Array.isArray(pr.matchedSkills) ? pr.matchedSkills as string[] : [], missingSkills: Array.isArray(pr.missingSkills) ? pr.missingSkills as string[] : [], destinataire: contactEmail }); const env = envois.find((e) => e.candidateId === pr.candidateId); return <EnvoyerCandidatAnonymise offerId={offer.id} candidateId={String(pr.candidateId)} alias={String(pr.alias || "Candidat anonymisé")} objet={ap.objet} corps={ap.corps} destinataire={contactEmail} statutActuel={typeof env?.statut === "string" ? env.statut : null} />; })() : null}
            </div>
          </article>
        ))}</div> : <div className="mt-3 text-sm text-white/70"><p>Aucune proposition préparée : recherche en cours, pas un cul-de-sac.</p><div className="mt-4 flex flex-wrap gap-3"><Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">🔁 Relancer la recherche →</Link><Link href="/espace/owner/candidats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🗂️ CVthèque →</Link></div></div>}
      </section>
      <section className="mt-6 border border-white/10 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Candidats rapprochés par Ines ({topMatches.length})</h2>
        {topMatches.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{topMatches.map((m, i) => {
          const candidateId = typeof m.candidateId === "string" ? m.candidateId : "";
          const score = typeof m.score === "number" ? m.score : 0;
          return <article key={candidateId || i} className="border border-white/10 bg-[#0b0f14] p-4">
            <p className="text-sm text-white/80">Profil #{candidateId.slice(-6).toUpperCase() || i + 1} · <span className="text-[#c7a15a] font-semibold">{score}/100</span></p>
            <div className="mt-3 flex flex-wrap gap-2">
              {candidateId ? <Link href={`/espace/owner/candidats/${candidateId}`} className="inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">👤 Fiche candidat →</Link> : null}
              {candidateId ? (() => { const ap = apercuEnvoiAnonymise({ offerTitle: offer.title, companyName: offer.companyName, alias: `Candidat anonymisé — score ${score}/100`, score, matchedSkills: Array.isArray(m.matchedSkills) ? m.matchedSkills as string[] : [], missingSkills: Array.isArray(m.missingSkills) ? m.missingSkills as string[] : [], destinataire: contactEmail }); const env = envois.find((e) => e.candidateId === candidateId); return <EnvoyerCandidatAnonymise offerId={offer.id} candidateId={candidateId} alias="Candidat anonymisé" objet={ap.objet} corps={ap.corps} destinataire={contactEmail} statutActuel={typeof env?.statut === "string" ? env.statut : null} />; })() : null}
            </div>
          </article>;
        })}</div> : <p className="mt-3 text-sm text-white/60">Aucun candidat rapproché pour le moment. <Link href="/espace/owner/matching" className="text-[#f1ce8b] underline">Lancer le rematching →</Link></p>}
      </section>
    </section>
  );
}

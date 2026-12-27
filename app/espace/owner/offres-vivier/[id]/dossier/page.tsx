import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";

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
  return { offer, raw, jobId, presentations, topMatches, role };
}

export default async function OfferDossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { offer, raw, jobId, presentations } = await loadOffer(id);
  const suivi = asRecord(raw.dossierSuivi);
  const propositionOwner = asRecord(raw.propositionOwner);
  return (
    <section className="mx-auto w-[min(1100px,calc(100%-40px))] py-10 md:py-16">
      <p className="text-[10px] uppercase tracking-[0.3em] text-emerald-300">Dossier suivi — page distincte</p>
      <h1 className="mt-3 font-serif text-3xl text-white md:text-5xl">📂 Dossier : {offer.title}</h1>
      <p className="mt-3 text-sm text-white/60">{offer.companyName || "Entreprise à vérifier"} · {[offer.city, offer.country].filter(Boolean).join(", ")} · statut offre {offer.status}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={`/espace/owner/offres-vivier/${offer.id}/propositions`} className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">👥 Voir les propositions ({presentations.length}) →</Link>
        <Link href={`/espace/owner/offres-vivier/${offer.id}`} className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Détail de l’offre</Link>
        <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔔 Tous les dossiers en cours →</Link>
      </div>
      <section className="mt-8 border-2 border-emerald-500/50 bg-emerald-500/5 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">État du dossier</h2>
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li>{jobId ? "✅ Dossier créé, processus lancé." : "⏳ Dossier pas encore créé : acceptez l’offre sur sa fiche, le dossier se crée immédiatement."}</li>
          <li>Qualification : {offer.categoryCode || "à préciser dans le dossier"}{offer.subCategoryCode ? ` · ${offer.subCategoryCode}` : ""}</li>
          <li>Propositions : {presentations.length} envoyée(s) / enregistrée(s), trois anonymisés à la fois, un seul choisi à la fois, garantie remplacement.</li>
          {typeof suivi.statut === "string" ? <li className="text-emerald-200">Suivi : {suivi.statut === "MAIL_ENVOYE_ATTENTE_REPONSE" ? "mail déjà envoyé, en attente de réponse — ne pas renvoyer" : suivi.statut}{typeof suivi.reference === "string" ? ` · réf. ${suivi.reference}` : ""}</li> : null}
          {typeof propositionOwner.candidateAlias === "string" ? <li>Proposition OWNER : {propositionOwner.candidateAlias}</li> : null}
          <li>Prochaine action : {typeof suivi.prochaineAction === "string" ? suivi.prochaineAction : presentations.length ? "Suivre la réponse de l’entreprise ; si ça ne convient pas, relancer un autre candidat." : "Valider un candidat dans les propositions, puis lancer l’envoi anonymisé."}</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">📨 Envois, réponses et levées d’anonymat →</Link>
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔁 Rematching →</Link>
          <Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📑 Contrats →</Link>
        </div>
      </section>
    </section>
  );
}

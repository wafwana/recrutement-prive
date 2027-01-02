import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listOwnerAlerts, ownerAlertActions, ownerAlertStep, OWNER_ALERT_CATEGORY_LABELS, pendingDecisionCounts } from "@/lib/owner/alertes-ines";
import { prisma } from "@/lib/prisma";
import MarkAlertReadButton from "./MarkAlertReadButton";
import TrouvailleDecisionButtons from "@/components/owner/TrouvailleDecisionButtons";
import { PENDING_OFFER_STATUSES, PENDING_PROFILE_STATUSES, QUALIFYING_OFFER_STATUSES, anonymizedProfileLabel } from "@/lib/owner/ines-trouvailles";
import { acceptQuarantinedDocument, refuseQuarantinedDocument } from "@/app/espace/owner/cv-en-attente/actions";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";

export const dynamic = "force-dynamic";

function DocumentDecisionButtons({ doc }: { doc: { id: string; name: string; docType: string; candidate: { user: { name: string | null } } } }) {
  return (
    <div className="mt-3">
      <p className="text-sm font-bold text-white">Document à décider : {doc.candidate.user.name || "Candidat"} — {doc.docType} · {doc.name}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <form action={acceptQuarantinedDocument}>
          <input type="hidden" name="documentId" value={doc.id} />
          <input type="hidden" name="force" value="1" />
          <button type="submit" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-white">✅ Accepter — valider ce document</button>
        </form>
        <form action={refuseQuarantinedDocument} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="documentId" value={doc.id} />
          <input name="reason" required minLength={3} placeholder="Motif du refus (obligatoire)" className="min-h-11 border border-white/20 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/40" />
          <button type="submit" className="inline-flex min-h-11 items-center border border-red-400/70 px-5 py-2.5 text-sm font-bold text-red-200 hover:bg-red-500/20 focus:outline-none focus:ring-2 focus:ring-white">Refuser</button>
        </form>
      </div>
    </div>
  );
}

// Centre d'alertes Ines : toute évolution, trouvaille et décision de la
// plateforme en ligne, lien direct vers l'action, marquer lu. OWNER seul.
export default async function AlertesInesPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const [alerts, pending, pendingOffers, pendingProfiles, pendingDocs] = await Promise.all([
    listOwnerAlerts(100),
    pendingDecisionCounts(),
    prisma.externalJobOpportunity.findMany({
      where: { status: { in: [...PENDING_OFFER_STATUSES, ...QUALIFYING_OFFER_STATUSES] } },
      orderBy: [{ updatedAt: "desc" }], take: 50,
      select: { id: true, title: true, companyName: true, city: true, country: true, source: true },
    }).catch(() => []),
    prisma.sourcedCandidate.findMany({
      where: { status: { in: [...PENDING_PROFILE_STATUSES] } },
      orderBy: [{ matchingScore: "desc" }, { createdAt: "desc" }], take: 50,
      select: { id: true, headline: true, location: true, source: true },
    }).catch(() => []),
    prisma.candidateDocument.findMany({
      where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
      orderBy: { createdAt: "asc" }, take: 50,
      select: { id: true, name: true, docType: true, candidate: { select: { user: { select: { name: true } } } } },
    }).catch(() => []),
  ]);
  const unread = alerts.filter((a) => a.status === "UNREAD").length;
  // Offre/entreprise nommées sur chaque alerte dossier : documentId = offre externe.
  const offerIds = [...new Set(alerts.map((a) => a.documentId).filter((id): id is string => Boolean(id)))];
  const linkedOffers = offerIds.length
    ? await prisma.externalJobOpportunity.findMany({
        where: { id: { in: offerIds } },
        select: { id: true, title: true, companyName: true, city: true, country: true, status: true, source: true },
      }).catch(() => [])
    : [];
  const offerById = new Map(linkedOffers.map((o) => [o.id, o]));
  const decisions = [
    pending.offers > 0
      ? { label: `${pending.offers} offre(s) trouvée(s) par Ines à accepter ou refuser`, href: "/espace/owner/ines/trouvailles#offres-a-decider", action: "✅ Décider les offres →" }
      : null,
    pending.profiles > 0
      ? { label: `${pending.profiles} profil(s) trouvé(s) par Ines à accepter ou refuser`, href: "/espace/owner/ines/trouvailles#profils-a-decider", action: "👥 Décider les profils →" }
      : null,
    pending.documents > 0
      ? { label: `${pending.documents} CV/pièce(s) en attente de contrôle à accepter ou refuser`, href: "/espace/owner/cv-en-attente", action: "Contrôler →" }
      : null,
  ].filter(Boolean) as { label: string; href: string; action: string }[];
  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#F97316]">Owner · Ines</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">🔔 Alertes Ines{unread + pending.total > 0 ? ` (${unread + pending.total})` : ""}</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">Toute évolution, trouvaille et décision de la plateforme en ligne : nouvelles offres et profils trouvés, dossiers créés, matching, propositions, inscriptions, documents et décisions à prendre. Un clic mène directement à l'action.</p>

      {decisions.length > 0 ? (
        <div className="mt-8 border-2 border-[#F97316] bg-[#F97316]/10 p-5">
          <h2 className="text-lg font-bold text-white">Décisions à prendre maintenant</h2>
          <div className="mt-4 space-y-3">
            {decisions.map((d) => (
              <div key={d.href} className="flex flex-wrap items-center gap-3">
                <p className="text-sm font-semibold text-white">{d.label}</p>
                <Link href={d.href} className="ml-auto inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">{d.action}</Link>
              </div>
            ))}
          </div>
          {pendingOffers.map((offer) => (
            <div key={offer.id} className="mt-4 border border-white/15 bg-black/30 p-4">
              <p className="text-sm font-bold text-white">Offre à décider : {offer.title} — {offer.companyName || "entreprise à vérifier"}{[offer.city, offer.country].filter(Boolean).length ? ` · ${[offer.city, offer.country].filter(Boolean).join(", ")}` : ""}{offer.source ? ` · source ${offer.source}` : ""}</p>
              <p className="mt-1 text-sm text-white/60">Accepter = dossier créé et processus lancé. Refuser = motif journalisé, aucun contact.</p>
              <TrouvailleDecisionButtons kind="OFFER" id={offer.id} label={offer.title} />
            </div>
          ))}
          {pendingProfiles.map((profile) => (
            <div key={profile.id} className="mt-4 border border-white/15 bg-black/30 p-4">
              <p className="text-sm font-bold text-white">Profil à décider : {anonymizedProfileLabel(profile.id)} — {profile.headline || "profil sourcé"}{profile.location ? ` · ${profile.location}` : ""}{profile.source ? ` · source ${profile.source}` : ""}</p>
              <p className="mt-1 text-sm text-white/60">Accepter = dossier créé et processus lancé. Refuser = motif journalisé, aucun contact.</p>
              <TrouvailleDecisionButtons kind="PROFILE" id={profile.id} label={anonymizedProfileLabel(profile.id)} />
            </div>
          ))}
          {pendingDocs.map((doc) => (
            <div key={doc.id} className="mt-4 border border-white/15 bg-black/30 p-4">
              <DocumentDecisionButtons doc={doc} />
            </div>
          ))}
        </div>
      ) : null}

      {unread > 0 ? <div className="mt-6"><MarkAlertReadButton label="Tout marquer comme lu" /></div> : null}
      <div className="mt-8 space-y-3">
        {alerts.map((alert) => {
          const isUnread = alert.status === "UNREAD";
          return (
            <article key={alert.id} className={isUnread ? "border-2 border-[#F97316] bg-[#F97316]/10 p-5" : "border border-white/10 bg-[#111] p-5"}>
              <div className="flex flex-wrap items-center gap-3">
                {isUnread ? <span className="bg-[#F97316] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">Nouveau</span> : null}
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">{OWNER_ALERT_CATEGORY_LABELS[alert.category]}</span>
                <span className="text-xs text-white/40">{alert.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-white">{alert.title}</h2>
              {(() => {
                const offer = alert.documentId ? offerById.get(alert.documentId) : undefined;
                const { step, next } = ownerAlertStep(alert.category, offer?.status ?? null);
                const actions = ownerAlertActions(alert.category, alert.documentId, offer?.status ?? null);
                return (
                  <>
                    {offer ? (
                      <p className="mt-2 text-base font-bold text-white">
                        {offer.title} — {offer.companyName || "entreprise à vérifier"}
                        {[offer.city, offer.country].filter(Boolean).length ? ` · ${[offer.city, offer.country].filter(Boolean).join(", ")}` : ""}
                        {offer.source ? ` · source ${offer.source}` : ""}
                      </p>
                    ) : null}
                    <p className="mt-1 text-sm text-white/55">{alert.message}</p>
                    <p className="mt-2 text-sm font-semibold text-[#f1ce8b]">{step}</p>
                    <p className="mt-1 text-sm text-white/70">{next}</p>
                    {alert.category === "DOCUMENT" ? (pendingDocs.filter((d) => d.id === alert.documentId).length ? pendingDocs.filter((d) => d.id === alert.documentId) : pendingDocs).map((doc) => <DocumentDecisionButtons key={doc.id} doc={doc} />) : null}
                    {offer && ["DETECTED", "A_QUALIFIER", "QUALIFYING", "QUALIFIED", "MATCHING"].includes(offer.status) ? (
                      <TrouvailleDecisionButtons kind="OFFER" id={offer.id} label={offer.title} />
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {actions.map((action) => (
                        <Link key={action.label} href={action.href} className={action.primary ? "inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white" : "inline-flex min-h-11 items-center border border-[#c7a15a]/60 px-4 py-2 text-sm font-semibold text-[#f1ce8b] hover:bg-[#c7a15a]/10 focus:outline-none focus:ring-2 focus:ring-white"}>{action.label}</Link>
                      ))}
                      {isUnread ? <MarkAlertReadButton id={alert.id} label="Marquer comme lu" /> : null}
                    </div>
                  </>
                );
              })()}
            </article>
          );
        })}
        {alerts.length === 0 && decisions.length === 0 ? (
          <p className="border border-white/10 p-5 text-sm text-white/50">Aucune alerte pour le moment. Dès qu'Ines trouve une offre ou un profil, qu'un dossier est créé, qu'un matching ou une proposition avance, qu'une inscription ou un document arrive, ou qu'une décision vous attend, la banderole orange apparaîtra en haut de votre espace OWNER et l'alerte s'affichera ici avec le lien direct.</p>
        ) : null}
      </div>
    </section>
  );
}

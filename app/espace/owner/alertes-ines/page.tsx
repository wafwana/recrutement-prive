import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listOwnerAlerts, OWNER_ALERT_CATEGORY_LABELS, pendingDecisionCounts } from "@/lib/owner/alertes-ines";
import MarkAlertReadButton from "./MarkAlertReadButton";

export const dynamic = "force-dynamic";

// Centre d'alertes Ines : toute évolution, trouvaille et décision de la
// plateforme en ligne, lien direct vers l'action, marquer lu. OWNER seul.
export default async function AlertesInesPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const [alerts, pending] = await Promise.all([listOwnerAlerts(100), pendingDecisionCounts()]);
  const unread = alerts.filter((a) => a.status === "UNREAD").length;
  const decisions = [
    pending.offers + pending.profiles > 0
      ? { label: `${pending.offers} offre(s) et ${pending.profiles} profil(s) trouvés par Ines à accepter ou refuser`, href: "/espace/owner/ines/trouvailles", action: "Décider →" }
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
              <p className="mt-1 text-sm text-white/55">{alert.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={alert.href} className="inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">Ouvrir l'action →</Link>
                {isUnread ? <MarkAlertReadButton id={alert.id} label="Marquer comme lu" /> : null}
              </div>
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

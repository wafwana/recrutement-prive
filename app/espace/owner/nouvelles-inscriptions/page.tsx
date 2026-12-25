import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listRegistrationAlerts, registrationHref, REGISTRATION_KIND_LABELS, type RegistrationKind } from "@/lib/owner/registration-alerts";
import MarkReadButton from "./MarkReadButton";

export const dynamic = "force-dynamic";

// Page OWNER « Nouvelles inscriptions » : chaque inscription (candidat,
// entreprise, partenaire, formateur, apporteur…) avec lien direct fiche.
export default async function NouvellesInscriptionsPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const alerts = await listRegistrationAlerts(100);
  const unread = alerts.filter((a) => a.status === "UNREAD").length;
  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#F97316]">Owner · Alertes</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Nouvelles inscriptions{unread > 0 ? ` (${unread} non lue${unread > 1 ? "s" : ""})` : ""}</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">Candidats, entreprises, partenaires, formateurs et apporteurs : cliquez « Ouvrir la fiche » pour arriver directement sur le dossier du nouvel inscrit.</p>
      {unread > 0 ? <div className="mt-6"><MarkReadButton label="Tout marquer comme lu" /></div> : null}
      <div className="mt-8 space-y-3">
        {alerts.map((alert) => {
          const kind = (alert.senderRole ?? "") as RegistrationKind;
          const isUnread = alert.status === "UNREAD";
          return (
            <article key={alert.id} className={isUnread ? "border-2 border-[#F97316] bg-[#F97316]/10 p-5" : "border border-white/10 bg-[#111] p-5"}>
              <div className="flex flex-wrap items-center gap-3">
                {isUnread ? <span className="bg-[#F97316] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">Nouveau</span> : null}
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">{REGISTRATION_KIND_LABELS[kind] ?? "Inscription"}</span>
                <span className="text-xs text-white/40">{alert.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-white">{alert.senderName ?? alert.title}</h2>
              <p className="mt-1 text-sm text-white/55">{alert.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={registrationHref(kind, alert.documentId)} className="inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">Ouvrir la fiche →</Link>
                {isUnread ? <MarkReadButton id={alert.id} label="Marquer comme lu" /> : null}
              </div>
            </article>
          );
        })}
        {alerts.length === 0 ? <p className="border border-white/10 p-5 text-sm text-white/50">Aucune nouvelle inscription pour le moment. Dès qu'un candidat, une entreprise ou un partenaire s'inscrit, une grande alerte orange apparaîtra en haut de votre espace OWNER avec le lien direct vers sa fiche.</p> : null}
      </div>
    </section>
  );
}

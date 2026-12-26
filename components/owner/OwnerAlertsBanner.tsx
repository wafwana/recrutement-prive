import Link from "next/link";
import { ALERTES_INES_HREF, ownerAlertsSummary } from "@/lib/owner/alertes-ines";

// Banderole bien visible en haut de l'espace OWNER : toute évolution,
// trouvaille et décision. Aucune alerte vide : rien ne s'affiche à zéro.
// Réservée OWNER par l'appelant (layout espace).
export default async function OwnerAlertsBanner() {
  let summary: Awaited<ReturnType<typeof ownerAlertsSummary>>;
  try { summary = await ownerAlertsSummary(); } catch { return null; }
  if (summary.total === 0) return null;
  const parts: string[] = [];
  if (summary.pending.offers + summary.pending.profiles > 0) {
    parts.push(`${summary.pending.offers + summary.pending.profiles} trouvaille(s) Ines à décider`);
  }
  if (summary.pending.documents > 0) parts.push(`${summary.pending.documents} CV/pièce(s) à contrôler`);
  if (summary.unread > 0) parts.push(`${summary.unread} alerte(s) non lue(s)`);
  return (
    <section aria-label="Alertes Ines — évolutions, trouvailles et décisions" className="border-b-4 border-[#F97316] bg-[#F97316]/20">
      <div className="mx-auto flex w-[min(1280px,calc(100%-32px))] flex-wrap items-center gap-3 py-4 sm:w-[min(1280px,calc(100%-48px))]">
        <span aria-hidden="true" className="inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-[#F97316] px-2 text-base font-bold text-white">{summary.total}</span>
        <p className="text-base font-bold text-white">
          🔔 Alertes Ines — {parts.join(" · ")}
        </p>
        <span className="ml-auto flex flex-wrap gap-2">
          <Link href={ALERTES_INES_HREF} className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2 text-sm font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">
            Voir et décider →
          </Link>
          <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center border border-emerald-400 px-4 py-2 text-sm font-bold uppercase tracking-[0.12em] text-emerald-300 hover:bg-emerald-400/10 focus:outline-none focus:ring-2 focus:ring-emerald-300">
            Trouvailles à valider
          </Link>
        </span>
      </div>
    </section>
  );
}

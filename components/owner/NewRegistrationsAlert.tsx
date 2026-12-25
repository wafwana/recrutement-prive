import Link from "next/link";
import { countUnreadRegistrationAlerts, listRegistrationAlerts, registrationHref, REGISTRATION_KIND_LABELS, type RegistrationKind } from "@/lib/owner/registration-alerts";

// Grande alerte OWNER visible sur toutes les pages de l'espace : badge avec
// le nombre de nouvelles inscriptions non lues + lien direct vers la fiche
// de la plus récente. Rendu serveur, réservé OWNER par l'appelant (layout).
export default async function NewRegistrationsAlert() {
  let count = 0;
  let latest: Awaited<ReturnType<typeof listRegistrationAlerts>>[number] | undefined;
  try {
    count = await countUnreadRegistrationAlerts();
    if (count > 0) latest = (await listRegistrationAlerts(1)).find((a) => a.status === "UNREAD");
  } catch { return null; }
  if (count === 0) return null;
  const kind = (latest?.senderRole ?? "") as RegistrationKind;
  return (
    <section aria-label="Nouvelles inscriptions" className="border-b-2 border-[#F97316] bg-[#F97316]/15">
      <div className="mx-auto flex w-[min(1280px,calc(100%-32px))] flex-wrap items-center gap-3 py-3 sm:w-[min(1280px,calc(100%-48px))]">
        <span aria-hidden="true" className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-[#F97316] px-2 text-sm font-bold text-white">{count}</span>
        <p className="text-sm font-semibold text-white">
          {count} nouvelle{count > 1 ? "s" : ""} inscription{count > 1 ? "s" : ""} à voir
          {latest ? <span className="font-normal text-white/70"> — dernière : {REGISTRATION_KIND_LABELS[kind] ?? "Inscription"} · {latest.senderName ?? ""}</span> : null}
        </p>
        <span className="ml-auto flex flex-wrap gap-2">
          {latest ? <Link href={registrationHref(kind, latest.documentId)} className="inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">Ouvrir la fiche →</Link> : null}
          <Link href="/espace/owner/nouvelles-inscriptions" className="inline-flex min-h-10 items-center border border-[#F97316] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F97316] hover:bg-[#F97316]/10 focus:outline-none focus:ring-2 focus:ring-[#F97316]">Toutes les nouvelles inscriptions</Link>
        </span>
      </div>
    </section>
  );
}

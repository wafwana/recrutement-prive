import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isFileScanConfigured, scanBufferWithClamAV } from "@/lib/security/file-scan";

export const dynamic = "force-dynamic";

// Page OWNER « État antivirus » : diagnostic visible, sans API brute,
// sans hôte ni secret. Fail-closed inchangé.
export default async function AntivirusPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const configured = isFileScanConfigured();
  const scan = configured ? await scanBufferWithClamAV(Buffer.from("recrutement-prive antivirus diagnostic")) : null;
  const ok = configured && scan?.status === "clean";
  return (
    <section className="mx-auto w-[min(900px,calc(100%-40px))] py-12">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Owner · Sécurité</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">État antivirus</h1>
      <div className={ok ? "mt-8 border-2 border-emerald-500 bg-emerald-500/10 p-6" : "mt-8 border-2 border-red-400 bg-red-400/10 p-6"}>
        <p className="text-xl font-bold text-white">{ok ? "✅ Antivirus en marche" : "⛔ Antivirus indisponible"}</p>
        <p className="mt-3 text-sm leading-7 text-white/70">
          {ok
            ? "Scan propre prouvé : les inscriptions candidates avec CV peuvent reprendre."
            : configured
              ? "Antivirus configuré mais scan non propre : le service ClamAV doit être démarré, à jour et joignable depuis la production. Les CV déposés sont en quarantaine, à accepter ou refuser dans « CV en attente de contrôle »."
              : "CLAMAV_HOST n'est pas posé en production : les CV déposés partent en quarantaine, à accepter ou refuser dans « CV en attente de contrôle ». Posez CLAMAV_HOST (+ CLAMAV_PORT si différent de 3310) dans les variables Production de Vercel, redéployez, puis revenez sur cette page."}
        </p>
        <p className="mt-3 text-xs text-white/50">Configuré : {configured ? "oui" : "non"} · Statut : {scan?.status ?? "unavailable"}</p>
      </div>
      <Link href="/espace/owner/cv-en-attente" className="mt-6 mr-3 inline-flex min-h-10 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">CV en attente de contrôle →</Link>
      <Link href="/espace/owner" className="mt-6 inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-sm text-white/80">← Retour espace OWNER</Link>
    </section>
  );
}

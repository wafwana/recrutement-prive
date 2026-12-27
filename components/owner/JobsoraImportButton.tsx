"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Bouton OWNER : met les offres Jobsora triées à traiter sur la banderole /
// Trouvailles à valider. Retour visible à chaque clic, jamais de silence.
export default function JobsoraImportButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function importJobsora() {
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/owner/ines/jobsora-import", { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!response.ok) {
        setResult({ ok: false, message: payload.error || "Import Jobsora impossible pour le moment." });
        return;
      }
      setResult({ ok: true, message: payload.message || "Offres Jobsora mises à traiter." });
      router.refresh();
    } catch {
      setResult({ ok: false, message: "Réseau indisponible : import non enregistré, réessayez." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={importJobsora}
        className="inline-flex min-h-11 items-center border border-[#F97316] bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#ea580c] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
      >
        {pending ? "⏳ Mise à traiter en cours…" : "🔔 Mettre les offres Jobsora à traiter"}
      </button>
      {result ? (
        <p
          className={`mt-3 border p-3 text-sm ${result.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-amber-500/40 bg-amber-500/10 text-amber-200"}`}
          role={result.ok ? "status" : "alert"}
        >
          {result.ok ? "✅ " : "⚠️ "}
          {result.message}
        </p>
      ) : null}
    </div>
  );
}

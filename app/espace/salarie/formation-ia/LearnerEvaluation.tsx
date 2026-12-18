"use client";
import { useState } from "react";
import type { FormEvent } from "react";

const field = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";

export default function LearnerEvaluation({ missionId }: { missionId: string }) {
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const res = await fetch("/api/formation/learner", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId, rating: data.rating ? Number(data.rating) : undefined, comment: data.comment || undefined,
        }),
      });
      const result = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) { setError(result?.error || "Évaluation refusée."); return; }
      setSent(true);
    } catch { setError("Connexion indisponible."); }
  }
  if (sent) return <p role="status" className="mt-4 text-sm text-emerald-400">Évaluation transmise, merci.</p>;
  return (
    <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={submit}>
      <label><span className={label}>Note (1 à 5)</span>
        <input name="rating" type="number" min={1} max={5} className={field} /></label>
      <label className="sm:col-span-2"><span className={label}>Votre retour sur la formation</span>
        <input name="comment" maxLength={3000} className={field} /></label>
      <div>
        <button className="border border-[#F97316] bg-[#F97316] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625]">
          Envoyer mon évaluation
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      </div>
    </form>
  );
}

"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { TRAINER_CATEGORIES, TRAINING_MODALITIES } from "@/lib/formation/training";
const field = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
export default function TrainerForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending"); setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const res = await fetch("/api/formation/requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "FORMATEUR", ...data }),
      });
      const result = await res.json() as { error?: string };
      if (!res.ok) { setError(result.error || "Candidature non envoyée."); setStatus("error"); return; }
      setStatus("sent"); window.location.reload();
    } catch { setError("Connexion indisponible."); setStatus("error"); }
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" aria-label="Candidature formateur">
      <label><span className={label}>Catégorie *</span>
        <select name="category" required className={field}>{TRAINER_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
      <label><span className={label}>Modalité d&apos;intervention *</span>
        <select name="modality" required className={field} defaultValue="HYBRIDE">{TRAINING_MODALITIES.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}</select></label>
      <label className="sm:col-span-2"><span className={label}>Présentation professionnelle *</span>
        <textarea name="presentation" required minLength={20} maxLength={3000} rows={5} className={field} placeholder="Parcours, expérience, références, sans pièce justificative à ce stade." /></label>
      <label className="sm:col-span-2"><span className={label}>Expertises et outils maîtrisés *</span>
        <textarea name="expertise" required minLength={5} maxLength={1500} rows={3} className={field} /></label>
      <label><span className={label}>Zones d&apos;intervention *</span>
        <input name="zones" required maxLength={500} className={field} placeholder="Ex. Hauts-de-France, Belgique, distanciel" /></label>
      <label><span className={label}>Langues</span>
        <input name="languages" maxLength={300} className={field} /></label>
      <div className="sm:col-span-2">
        <button disabled={status === "sending"} className="border border-[#F97316] bg-[#F97316] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625] disabled:opacity-60">
          {status === "sending" ? "Envoi…" : "Déposer ma candidature"}
        </button>
        <p className="mt-3 text-xs leading-5 text-white/40">
          Votre candidature passe en attente de vérification. Les justificatifs vous seront demandés séparément ;
          aucune validation ne vaut reconnaissance officielle d&apos;un diplôme ou d&apos;une certification.
        </p>
        {status === "sent" && <p role="status" className="mt-3 text-sm text-emerald-400">Candidature transmise.</p>}
        {status === "error" && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      </div>
    </form>
  );
}

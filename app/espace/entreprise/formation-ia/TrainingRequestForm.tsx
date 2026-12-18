"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { TRAINING_FAMILIES, TRAINING_FORMATS, TRAINING_LEVELS, TRAINING_MODALITIES } from "@/lib/formation/training";

const field = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
export default function TrainingRequestForm({ companyId }: { companyId: string }) {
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
        body: JSON.stringify({ kind: "ENTREPRISE", companyId, ...data, headcount: Number(data.headcount) }),
      });
      const result = await res.json() as { error?: string };
      if (!res.ok) { setError(result.error || "Demande non envoyée."); setStatus("error"); return; }
      setStatus("sent");
      window.location.reload();
    } catch { setError("Connexion indisponible."); setStatus("error"); }
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" aria-label="Demande de diagnostic formation IA">
      <label><span className={label}>Famille de formation *</span>
        <select name="family" required className={field}>{TRAINING_FAMILIES.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}</select></label>
      <label><span className={label}>Format souhaité *</span>
        <select name="format" required className={field}>{TRAINING_FORMATS.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}</select></label>
      <label><span className={label}>Modalité *</span>
        <select name="modality" required className={field} defaultValue="A_DEFINIR">{TRAINING_MODALITIES.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}</select></label>
      <label><span className={label}>Niveau des participants *</span>
        <select name="level" required className={field} defaultValue="A_EVALUER">{TRAINING_LEVELS.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}</select></label>
      <label><span className={label}>Effectif concerné *</span>
        <input name="headcount" type="number" min={1} max={100000} required className={field} /></label>
      <label><span className={label}>Services concernés *</span>
        <input name="services" required maxLength={300} className={field} placeholder="Ex. RH, commerce, production" /></label>
      <label className="sm:col-span-2"><span className={label}>Objectifs et difficultés actuelles *</span>
        <textarea name="objectives" required minLength={10} maxLength={3000} rows={5} className={field} placeholder="Décrivez vos processus, vos difficultés et le résultat attendu, sans données confidentielles." /></label>
      <label className="sm:col-span-2"><span className={label}>Contraintes éventuelles</span>
        <textarea name="constraints" maxLength={1500} rows={3} className={field} placeholder="Calendrier, lieux, outils imposés, contraintes de sécurité…" /></label>
      <div className="sm:col-span-2">
        <button disabled={status === "sending"} className="border border-[#F97316] bg-[#F97316] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625] disabled:opacity-60">
          {status === "sending" ? "Envoi…" : "Demander un diagnostic"}
        </button>
        {status === "sent" && <p role="status" className="mt-3 text-sm text-emerald-400">Demande transmise au cabinet.</p>}
        {status === "error" && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      </div>
    </form>
  );
}

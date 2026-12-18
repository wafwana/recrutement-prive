"use client";

import { useState } from "react";
import type { FormEvent } from "react";

// Panneau assistant Pôle 3 réutilisable dans chaque espace concerné.
// Le périmètre est décidé côté serveur selon le rôle revérifié en base ;
// l'interface ne transmet que le message (et l'entreprise si applicable).
const field = "w-full border border-white/15 bg-[#081625] px-3 py-2 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
const button = "border border-[#F97316] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F97316] disabled:opacity-60 hover:bg-[#F97316]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F97316]";

type AssistantResult = { answer: string; questions: string[]; refused: string | null };

export default function FormationAssistantPanel({ companyId }: { companyId?: string }) {
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/formation/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, ...(companyId ? { companyId } : {}) }),
      });
      const data = await res.json().catch(() => null) as (AssistantResult & { error?: string }) | null;
      if (!res.ok || !data) { setError(data?.error || "Assistant indisponible."); return; }
      setResult(data);
    } catch {
      setError("Connexion indisponible.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(message);
  }

  return (
    <section className="border border-white/10 bg-[#0b1725] p-5 sm:p-6" aria-labelledby="assistant-formation-title">
      <h2 id="assistant-formation-title" className="font-serif text-2xl">Assistant formation</h2>
      <p className="mt-2 text-sm leading-6 text-white/55">
        Réponses locales et déterministes, fondées sur vos données réelles dans votre périmètre.
        Aucune donnée n&apos;est envoyée à un fournisseur IA ; identité, calendrier privé,
        justificatifs, tarifs et certification officielle sont hors de son périmètre.
      </p>
      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className={label} htmlFor="assistant-formation-message">Votre question</label>
          <input id="assistant-formation-message" className={field} value={message} maxLength={1000}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ex. : comment le score de matching est-il calculé ?" />
        </div>
        <button type="submit" className={button} disabled={busy || !message.trim()}>
          {busy ? "Réponse…" : "Demander"}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 border border-red-400/40 p-4 text-sm text-red-300">{error}</p>}
      <div aria-live="polite">
        {result ? (
          <div className="mt-4 border border-white/10 p-4 text-sm leading-6 text-white/70">
            <p>{result.answer}</p>
            {result.questions.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {result.questions.map((question) => (
                  <li key={question}>
                    <button type="button" className={button} disabled={busy}
                      onClick={() => { setMessage(question); void ask(question); }}>
                      {question}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-white/45" role="status">
            Posez une question sur vos missions, vos formations ou le matching explicable.
          </p>
        )}
      </div>
    </section>
  );
}

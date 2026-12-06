"use client";

import { useState } from "react";

type Audience = "CANDIDATE" | "COMPANY";
type Draft = {
  id: string;
  audience: Audience;
  subject: string;
  recipientEmail: string;
  previewText: string;
  status: string;
};

type Props = {
  candidateId: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
};

export default function CandidateMatchOutreach({ candidateId, jobId, jobTitle, companyName }: Props) {
  const [drafts, setDrafts] = useState<Partial<Record<Audience, Draft>>>({});
  const [busy, setBusy] = useState<Audience | "SEND_CANDIDATE" | "SEND_COMPANY" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function prepare(audience: Audience) {
    setBusy(audience);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/owner/outreach/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience, candidateId, jobId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Le brouillon n’a pas pu être préparé.");
      setDrafts((current) => ({ ...current, [audience]: { id: data.id, audience, subject: data.subject, recipientEmail: data.recipientEmail, previewText: data.previewText, status: data.status } }));
      setMessage(data.message || "Brouillon préparé.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erreur pendant la préparation.");
    } finally {
      setBusy(null);
    }
  }

  async function send(audience: Audience) {
    const draft = drafts[audience];
    if (!draft || draft.status !== "QUEUED") return;
    if (!window.confirm(`Valider et envoyer cet e-mail à ${draft.recipientEmail} ?\n\nObjet : ${draft.subject}\n\nLe contenu affiché dans l’aperçu sera transmis. Aucune identité de candidat ne sera communiquée à l’entreprise.`)) return;
    setBusy(audience === "CANDIDATE" ? "SEND_CANDIDATE" : "SEND_COMPANY");
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/owner/outreach/${encodeURIComponent(draft.id)}/send`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "L’envoi n’a pas été confirmé.");
      setDrafts((current) => ({ ...current, [audience]: { ...draft, status: data.status } }));
      setMessage(data.message || "Message transmis.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erreur pendant l’envoi.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <p className="text-[10px] uppercase tracking-wider text-white/40">Actions de recrutement — {jobTitle} · {companyName}</p>
      <p className="mt-1 text-[10px] leading-5 text-white/35">Les actions sont disponibles après confirmation OWNER du matching. Chaque message est préparé et présenté avant l’envoi explicite.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy !== null} onClick={() => void prepare("CANDIDATE")} className="border border-[#c7a15a] px-3 py-2 text-[9px] uppercase tracking-wider text-[#c7a15a] disabled:opacity-40">{busy === "CANDIDATE" ? "Préparation…" : "Préparer un e-mail au candidat"}</button>
        <button type="button" disabled={busy !== null} onClick={() => void prepare("COMPANY")} className="border border-white/20 px-3 py-2 text-[9px] uppercase tracking-wider text-white/70 disabled:opacity-40">{busy === "COMPANY" ? "Préparation…" : "Préparer une proposition à l’entreprise"}</button>
      </div>
      {(Object.keys(drafts) as Audience[]).map((audience) => {
        const draft = drafts[audience];
        if (!draft) return null;
        return (
          <article key={audience} className="mt-3 border border-white/10 bg-black/20 p-3">
            <p className="text-[9px] uppercase tracking-wider text-white/40">{audience === "CANDIDATE" ? "Message candidat" : "Message entreprise"} · {draft.status}</p>
            <p className="mt-2 text-xs font-semibold text-white/85">À : {draft.recipientEmail}</p>
            <p className="mt-1 text-xs text-white/65">Objet : {draft.subject}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-[10px] text-[#c7a15a]">Afficher l’aperçu du message</summary>
              <pre className="mt-2 whitespace-pre-wrap border border-white/10 bg-[#0b0b0b] p-3 text-[11px] leading-5 text-white/65">{draft.previewText}</pre>
            </details>
            {draft.status === "QUEUED" ? <button type="button" disabled={busy !== null} onClick={() => void send(audience)} className="mt-3 border border-emerald-500/40 px-3 py-2 text-[9px] uppercase tracking-wider text-emerald-200 disabled:opacity-40">{busy === (audience === "CANDIDATE" ? "SEND_CANDIDATE" : "SEND_COMPANY") ? "Envoi…" : "Valider et envoyer"}</button> : <p className="mt-2 text-[10px] text-emerald-200/70">Ce message a déjà été pris en charge.</p>}
          </article>
        );
      })}
      {message ? <p role="status" className="mt-3 text-[10px] text-emerald-200/80">{message}</p> : null}
      {error ? <p role="alert" className="mt-3 text-[10px] text-rose-200">{error}</p> : null}
    </div>
  );
}

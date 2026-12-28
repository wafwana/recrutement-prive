"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type Proposal = { id: string; pole: number; title: string; detail: string; href: string };
type Message = { role: "ines" | "owner"; text: string; proposals?: Proposal[] };

// Ines, assistante personnelle de l'OWNER : rendue uniquement dans l'espace
// OWNER (le layout ne la monte que pour ce rôle, l'API revérifie en base).
export default function InesAssistant() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [decided, setDecided] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Message[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = value.trim();
    if (!message || busy) return;
    setError("");
    setBusy(true);
    setMessages((items) => [...items, { role: "owner", text: message }]);
    setValue("");
    try {
      const response = await fetch("/api/owner/ines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const result = (await response.json()) as { answer?: unknown; proposals?: unknown; error?: unknown };
      if (!response.ok || typeof result.answer !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : "Ines est momentanément indisponible.");
      }
      const proposals = Array.isArray(result.proposals)
        ? result.proposals.filter(
            (p): p is Proposal =>
              Boolean(p) && typeof p === "object" &&
              typeof (p as Proposal).id === "string" &&
              typeof (p as Proposal).title === "string" &&
              typeof (p as Proposal).href === "string" &&
              (p as Proposal).href.startsWith("/espace/owner"),
          )
        : [];
      setMessages((items) => [...items, { role: "ines", text: result.answer as string, proposals }]);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Ines est momentanément indisponible.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(proposal: Proposal, decision: "VALIDATED" | "REJECTED") {
    setError("");
    try {
      const response = await fetch("/api/owner/ines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id, decision }),
      });
      if (!response.ok) throw new Error("Décision non journalisée, réessayez.");
      setDecided((items) => ({ ...items, [proposal.id]: decision }));
    } catch (decideError) {
      setError(decideError instanceof Error ? decideError.message : "Décision non journalisée, réessayez.");
    }
  }

  return (
    <aside className="fixed bottom-4 end-4 z-50" aria-label="Ines, assistante personnelle OWNER">
      {open ? (
        <section role="dialog" aria-modal="false" aria-labelledby="ines-title" className="mb-3 flex max-h-[min(72vh,36rem)] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-[#f1ce8b]/40 bg-[#111419] shadow-2xl">
          <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <h2 id="ines-title" className="text-sm font-semibold text-[#f1ce8b]">Ines</h2>
              <p className="text-xs text-white/55">Votre assistante personnelle — Pôles 1 à 4</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer Ines" className="rounded px-2 py-1 text-white/70 hover:bg-white/10">×</button>
          </header>
          <p className="border-b border-white/10 px-4 py-2 text-xs text-white/55">
            Je propose et je prépare sur vos données réelles. Rien n&apos;est exécuté sans votre validation, chaque décision est journalisée.
          </p>
          <div className="min-h-28 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.length === 0 ? (
              <div>
                <p className="text-sm text-white/75">Bonjour Emery, je suis Ines. Dites-moi avec vos mots, je vous amène directement à l&apos;action :</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Les CV en attente de validation", "Les trouvailles à décider", "Voir les propositions", "Les alertes et décisions"].map((label) => (
                    <button key={label} type="button" onClick={() => setValue(label)} className="rounded-full border border-[#f1ce8b]/50 px-3 py-1.5 text-xs font-semibold text-[#f1ce8b] hover:bg-white/10">{label}</button>
                  ))}
                </div>
              </div>
            ) : null}
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`rounded-lg px-3 py-2 text-sm ${item.role === "owner" ? "ms-6 bg-white/10" : "me-6 bg-[#c7a15a]/10 text-white/90"}`}>
                <p className="whitespace-pre-line">{item.text}</p>
                {item.proposals?.length ? (
                  <ul className="mt-3 space-y-2">
                    {item.proposals.map((proposal) => (
                      <li key={proposal.id} className="rounded border border-white/10 p-2">
                        <p className="text-xs font-semibold text-[#f1ce8b]">Pôle {proposal.pole} — {proposal.title}</p>
                        <p className="mt-1 text-xs text-white/65">{proposal.detail}</p>
                        {decided[proposal.id] ? (
                          <p className="mt-2 text-xs text-white/70">
                            Décision journalisée : {decided[proposal.id] === "VALIDATED" ? "validée" : "refusée"}.
                          </p>
                        ) : (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button type="button" onClick={() => decide(proposal, "VALIDATED")} className="rounded bg-[#c7a15a] px-2 py-1 text-xs font-semibold text-black">Valider</button>
                            <button type="button" onClick={() => decide(proposal, "REJECTED")} className="rounded border border-white/20 px-2 py-1 text-xs text-white/80">Refuser</button>
                            <Link href={proposal.href} className="rounded border border-white/15 px-2 py-1 text-xs text-[#f1ce8b] hover:bg-white/10">Ouvrir</Link>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
            {busy ? <p className="text-sm text-white/50">Ines prépare…</p> : null}
            {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-3">
            <label className="sr-only" htmlFor="ines-message">Votre demande à Ines</label>
            <input
              id="ines-message"
              maxLength={1000}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Ex : les CV en attente, amène-moi au candidat…"
              className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40"
            />
            <button type="submit" disabled={busy || !value.trim()} className="rounded-md bg-[#c7a15a] px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">
              Envoyer
            </button>
          </form>
        </section>
      ) : null}
      <button type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)} className="ms-auto flex min-h-11 items-center gap-2 rounded-full border border-[#f1ce8b] bg-[#17191d] px-4 py-2 text-sm font-semibold text-[#f1ce8b] shadow-lg hover:bg-[#22252a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]">
        <span aria-hidden="true">✦</span>Ines
      </button>
    </aside>
  );
}

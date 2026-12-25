"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AssistantIaActions({ role, status }: { role: string; status: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function act(action: "ASSIGN" | "SUSPEND" | "REACTIVATE" | "REVOKE") {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/owner/assistant-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: reason.trim() || "Décision OWNER — rôle assistant IA technique" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.error || "Action refusée.");
        return;
      }
      setMessage("Action enregistrée et journalisée.");
      router.refresh();
    } catch {
      setMessage("Action impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  const btn = "rounded border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.18em] hover:border-[#c7a15a] disabled:opacity-40";
  return (
    <div className="mt-6 space-y-4">
      <label className="block text-xs uppercase tracking-[0.18em] text-white/50">
        Motif (journal d'audit)
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 w-full rounded border border-white/15 bg-black/40 px-3 py-2 text-sm normal-case tracking-normal text-white" placeholder="Décision OWNER" />
      </label>
      <div className="flex flex-wrap gap-3">
        {role !== "ASSISTANT_IA_TECHNIQUE" ? (
          <button type="button" disabled={busy} onClick={() => act("ASSIGN")} className={btn}>Attribuer le rôle ASSISTANT_IA_TECHNIQUE</button>
        ) : (
          <>
            {status === "ACTIVE" ? (
              <button type="button" disabled={busy} onClick={() => act("SUSPEND")} className="rounded border border-red-400/60 bg-red-500/10 px-4 py-2 text-xs uppercase tracking-[0.18em] text-red-200 disabled:opacity-40">⏹ Arrêt immédiat — suspendre</button>
            ) : (
              <button type="button" disabled={busy} onClick={() => act("REACTIVATE")} className={btn}>Réactiver</button>
            )}
            <button type="button" disabled={busy} onClick={() => act("REVOKE")} className={btn}>Révoquer le rôle</button>
          </>
        )}
      </div>
      {message ? <p role="status" className="text-sm text-white/70">{message}</p> : null}
    </div>
  );
}

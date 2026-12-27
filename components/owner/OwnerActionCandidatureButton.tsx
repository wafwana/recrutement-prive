"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OwnerActionCandidatureButton({ offerId }: { offerId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function enregistrer() {
    if (loading) return;
    setLoading(true); setMessage(""); setError(false);
    try {
      const response = await fetch("/api/owner/offres-vivier/" + encodeURIComponent(offerId) + "/integrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerCandidature: "ACTION_E112647" }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Enregistrement impossible.");
      setMessage("✅ Candidature anonymisée enregistrée dans le dossier suivi, en attente de réponse. Aucun mail renvoyé.");
      router.refresh();
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : "Erreur pendant l’enregistrement.");
    } finally { setLoading(false); }
  }

  return (
    <div className="mt-4 border border-emerald-500/40 bg-emerald-500/10 p-4">
      <p className="text-sm font-bold text-emerald-200">Votre candidature Emery Wafwana — Action, réf. e112647</p>
      <p className="mt-1 text-sm text-white/75">Mail anonymisé déjà envoyé le 26/12/2026 à 08h57 à info@action.fr. Ce bouton qualifie l’offre (RH / HRBP), crée le dossier suivi et y met votre proposition anonymisée, statut en attente de réponse. Il ne renvoie aucun mail.</p>
      <button type="button" onClick={enregistrer} disabled={loading} className="mt-3 inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">
        {loading ? "⏳ Enregistrement en cours…" : "✅ Enregistrer ma candidature envoyée dans le dossier"}
      </button>
      {message ? <p role="status" className={"mt-3 text-sm " + (error ? "text-rose-300" : "text-emerald-300")}>{message}</p> : null}
    </div>
  );
}

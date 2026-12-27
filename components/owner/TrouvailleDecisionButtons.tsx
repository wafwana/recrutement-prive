"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Props = { kind: "OFFER" | "PROFILE"; id: string; label: string };

export default function TrouvailleDecisionButtons({ kind, id, label }: Props) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [showRefuse, setShowRefuse] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; dossierHref?: string } | null>(null);

  async function decide(decision: "ACCEPT" | "REFUSE") {
    if (decision === "REFUSE" && reason.trim().length < 3) {
      setResult({ ok: false, message: "Indiquez le motif du refus (obligatoire, journalisé)." });
      return;
    }
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/owner/ines/trouvailles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, id, decision, reason: decision === "REFUSE" ? reason.trim() : undefined }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        dossierHref?: string;
      };
      if (!response.ok) {
        setResult({ ok: false, message: payload.error || "Décision impossible pour le moment." });
        return;
      }
      setResult({ ok: true, message: payload.message || "Décision enregistrée.", dossierHref: payload.dossierHref });
      // Navigation distincte et visible : accepter ouvre le dossier créé,
      // refuser reste sur la liste avec le résultat affiché.
      if (decision === "ACCEPT" && payload.dossierHref) router.push(payload.dossierHref);
      else router.refresh();
    } catch {
      setResult({ ok: false, message: "Réseau indisponible : décision non enregistrée, réessayez." });
    } finally {
      setPending(false);
    }
  }

  if (result?.ok) {
    return (
      <div className="mt-4 border border-emerald-500/40 bg-emerald-500/10 p-4" role="status">
        <p className="text-sm text-emerald-200">{result.message}</p>
        {result.dossierHref ? (
          <Link href={result.dossierHref} className="mt-3 inline-flex min-h-11 items-center border border-emerald-400/60 px-4 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/20">
            Ouvrir le dossier →
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => decide("ACCEPT")}
          aria-label={`Accepter ${label} : créer le dossier et lancer le processus`}
          className="inline-flex min-h-11 items-center border border-emerald-500 bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          {pending ? "En cours…" : "Accepter — créer le dossier"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setShowRefuse((value) => !value)}
          aria-expanded={showRefuse}
          aria-label={`Refuser ${label}`}
          className="inline-flex min-h-11 items-center border border-red-500/70 px-5 py-2.5 text-sm font-bold text-red-300 hover:bg-red-500/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
        >
          Refuser
        </button>
      </div>
      {showRefuse ? (
        <div className="mt-3 border border-red-500/30 bg-red-500/5 p-4">
          <label htmlFor={`refus-${kind}-${id}`} className="text-sm font-medium text-white/85">
            Motif du refus (obligatoire, journalisé, jamais envoyé)
          </label>
          <textarea
            id={`refus-${kind}-${id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            rows={3}
            className="mt-2 w-full border border-white/15 bg-black/40 p-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
            placeholder="Ex. hors périmètre, doublon, salaire non conforme…"
          />
          <button
            type="button"
            disabled={pending || reason.trim().length < 3}
            onClick={() => decide("REFUSE")}
            className="mt-3 inline-flex min-h-11 items-center border border-red-500 bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
          >
            Confirmer le refus motivé
          </button>
        </div>
      ) : null}
      {result && !result.ok ? (
        <p className="mt-3 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200" role="alert">
          {result.message}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-white/40">Aucun contact automatique, aucune identité exposée : votre décision seule lance la suite.</p>
    </div>
  );
}

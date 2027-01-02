"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Action par lot sur les cases cochées d'une liste (après « Tout
// sélectionner ») : accepte chaque fiche via la décision unitaire prouvée,
// progression visible, échecs listés. Aucun envoi automatique.
export default function SelectionLotActions({ name, kind, label }: { name: string; kind: "OFFER" | "PROFILE"; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function lancer() {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`));
    if (!boxes.length) { setResult("Sélectionnez d'abord des fiches, ou cliquez « Tout sélectionner »."); return; }
    if (pending) return;
    setPending(true);
    let ok = 0;
    const echecs: string[] = [];
    for (const b of boxes) {
      setResult(`Lot ${label} : ${ok + echecs.length + 1}/${boxes.length} — ${b.dataset.label || b.value}…`);
      try {
        const r = await fetch("/api/owner/ines/trouvailles", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, id: b.value, decision: "ACCEPT" }),
        });
        if (r.ok) ok += 1; else echecs.push(b.dataset.label || b.value);
      } catch { echecs.push(b.dataset.label || b.value); }
    }
    setPending(false);
    setResult(`✅ Lot terminé : ${ok} dossier(s) créé(s) / relancé(s), processus et propositions préparés.` +
      (echecs.length ? ` ${echecs.length} non traité(s) : ${echecs.join(" · ")}.` : "") +
      " Prochaine étape : ouvrez chaque dossier, validez l'aperçu, puis envoyez. Aucun envoi automatique.");
    router.refresh();
  }

  return (
    <div className="mt-3">
      <button type="button" disabled={pending} onClick={lancer} className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">
        ✅ Accepter / lancer la sélection — {label}
      </button>
      {result ? <p role="status" className="mt-3 border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-100">{result}</p> : null}
    </div>
  );
}

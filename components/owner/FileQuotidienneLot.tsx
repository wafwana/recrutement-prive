"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Item = { kind: "OFFER" | "PROFILE"; id: string; label: string };

// Acceptation par lot : réutilise la décision unitaire prouvée, une fiche à
// la fois côté serveur, progression visible, échecs listés sans bloquer le lot.
export default function FileQuotidienneLot({ offres, profils }: { offres: Item[]; profils: Item[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function accepterLot(items: Item[], nom: string) {
    if (!items.length || pending) return;
    setPending(true);
    let ok = 0;
    const echecs: string[] = [];
    for (const item of items) {
      setResult(`${nom} : ${ok + echecs.length + 1}/${items.length} — ${item.label}…`);
      try {
        const r = await fetch("/api/owner/ines/trouvailles", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: item.kind, id: item.id, decision: "ACCEPT" }),
        });
        if (r.ok) ok += 1;
        else echecs.push(item.label);
      } catch {
        echecs.push(item.label);
      }
    }
    setPending(false);
    setResult(
      `✅ Lot terminé : ${ok} dossier(s) créé(s), processus et propositions préparés.` +
        (echecs.length ? ` ${echecs.length} non traité(s) : ${echecs.join(" · ")} — réessayez ou décidez-les un par un ci-dessous.` : "") +
        " Prochaine étape : ouvrez chaque dossier, validez l'aperçu, puis envoyez. Aucun envoi automatique.",
    );
    router.refresh();
  }

  function selection(nom: string): Item[] {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${nom}"]:checked`));
    return boxes.map((b) => ({ kind: nom === "lot-offre" ? "OFFER" : "PROFILE", id: b.value, label: b.dataset.label || b.value }));
  }

  const btn = "inline-flex min-h-11 items-center px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300";
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={pending || !offres.length} onClick={() => accepterLot(offres.slice(0, 10), "Lot prioritaire offres")} className={`${btn} bg-emerald-600 hover:bg-emerald-500`}>
          ✅ Accepter le lot prioritaire — 10 offres
        </button>
        <button type="button" disabled={pending} onClick={() => accepterLot(selection("lot-offre"), "Sélection offres")} className={`${btn} border border-emerald-500 bg-emerald-600/20 hover:bg-emerald-600/40`}>
          ✅ Accepter les offres cochées
        </button>
        <button type="button" disabled={pending || !profils.length} onClick={() => accepterLot(profils.slice(0, 10), "Lot prioritaire profils")} className={`${btn} bg-[#F97316] hover:bg-[#ea580c]`}>
          👥 Accepter le lot prioritaire — 10 profils
        </button>
        <button type="button" disabled={pending} onClick={() => accepterLot(selection("lot-profil"), "Sélection profils")} className={`${btn} border border-[#F97316] bg-[#F97316]/20 hover:bg-[#F97316]/40`}>
          👥 Accepter les profils cochés
        </button>
      </div>
      <p className="mt-2 text-xs text-white/45">Utilisez « Tout sélectionner » au-dessus de chaque liste, cochez les fiches à traiter ensemble, puis acceptez la sélection. Ou lancez le lot prioritaire du jour. Chaque candidat, offre et entreprise reste aussi travaillable indépendamment ci-dessous.</p>
      {result ? <p role="status" className="mt-3 border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-100">{result}</p> : null}
    </div>
  );
}

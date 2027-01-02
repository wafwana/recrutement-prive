"use client";

import { useCallback, useEffect, useState } from "react";

// Onglet « Tout sélectionner » réutilisable sur toutes les listes OWNER à
// cases (offres, profils/candidats, entreprises, propositions) : sélection
// visible, compteur en direct, tout désélectionner. Les actions par lot de
// chaque liste lisent ensuite les cases cochées.
export default function ToutSelectionner({ name, label }: { name: string; label: string }) {
  const [total, setTotal] = useState(0);
  const [checked, setChecked] = useState(0);

  const recount = useCallback(() => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`));
    setTotal(boxes.length);
    setChecked(boxes.filter((b) => b.checked).length);
  }, [name]);

  useEffect(() => {
    const frame = requestAnimationFrame(recount);
    document.addEventListener("change", recount);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("change", recount); };
  }, [recount]);

  function setAll(value: boolean) {
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((b) => {
      if (b.checked !== value) {
        b.checked = value;
        b.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    recount();
  }

  const btn = "inline-flex min-h-11 items-center px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:opacity-50";
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border border-emerald-500/50 bg-emerald-500/10 p-3" role="group" aria-label={`Sélection ${label}`}>
      <button type="button" disabled={!total} onClick={() => setAll(true)} className={`${btn} bg-emerald-600 hover:bg-emerald-500`}>
        ☑️ Tout sélectionner — {label} ({total})
      </button>
      <button type="button" disabled={!checked} onClick={() => setAll(false)} className={`${btn} border border-white/30 bg-white/5 hover:bg-white/10`}>
        Tout désélectionner
      </button>
      <p role="status" className="text-sm font-semibold text-emerald-200">
        {checked} / {total} {label} sélectionné(s)
      </p>
    </div>
  );
}

"use client";

import { useState } from "react";

// Panneau matching formateur-mission réutilisable (OWNER et entreprise).
// L'endpoint décide du périmètre côté serveur : OWNER strict audité, ou
// entreprise isolée avec formateurs anonymisés. Ici, aucun droit n'est
// déduit de l'interface.
export type MatchingMissionOption = { id: string; label: string };

type Criterion = {
  code: string; label: string; points: number; maxPoints: number;
  reasons: string[]; gaps: string[];
};
type Match = {
  trainer: { displayCode: string; category: string; expertise: string; modality: string };
  eligible: boolean;
  ineligibilityReason: string | null;
  points: number;
  evaluatedMaxPoints: number;
  scorePercent: number | null;
  criteria: Criterion[];
  notEvaluated: { code: string; label: string; maxPoints: number; reason: string }[];
  reasons: string[];
  gaps: string[];
};

const field = "w-full border border-white/15 bg-[#081625] px-3 py-2 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
const button = "border border-[#F97316] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F97316] disabled:opacity-60 hover:bg-[#F97316]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F97316]";

export default function TrainerMatchingPanel({ endpoint, missions, companyId }: {
  endpoint: string;
  missions: MatchingMissionOption[];
  companyId?: string;
}) {
  const [missionId, setMissionId] = useState(missions[0]?.id ?? "");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!missionId || busy) return;
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ missionId });
      if (companyId) params.set("companyId", companyId);
      const res = await fetch(`${endpoint}?${params.toString()}`);
      const result = await res.json().catch(() => null) as { error?: string; matches?: Match[] } | null;
      if (!res.ok) { setError(result?.error || "Matching indisponible."); setMatches(null); return; }
      setMatches(result?.matches ?? []);
    } catch {
      setError("Connexion indisponible.");
    } finally {
      setBusy(false);
    }
  }

  const eligible = (matches ?? []).filter((m) => m.eligible);
  const excluded = (matches ?? []).filter((m) => !m.eligible);

  return (
    <section className="border border-white/10 bg-[#0b1725] p-5 sm:p-6" aria-labelledby="matching-title">
      <h2 id="matching-title" className="font-serif text-2xl">Matching formateur-mission explicable</h2>
      <p className="mt-2 text-sm leading-6 text-white/55">
        Seuls les formateurs vérifiés sont éligibles. Score décomposé sur 100 points documentés,
        critères absents listés non évalués, formateurs présentés sous code anonymisé.
        Aucun tarif ni engagement n&apos;est défini par ce classement.
      </p>
      {missions.length === 0 ? (
        <p className="mt-4 border border-white/10 p-4 text-sm text-white/45" role="status">
          Aucune mission pour le moment : le matching apparaîtra dès qu&apos;une mission sera créée.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className={label} htmlFor="matching-mission">Mission</label>
            <select id="matching-mission" className={field} value={missionId}
              onChange={(e) => setMissionId(e.target.value)}>
              {missions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <button type="button" className={button} onClick={load} disabled={busy}>
            {busy ? "Calcul…" : "Calculer le matching"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-4 border border-red-400/40 p-4 text-sm text-red-300">{error}</p>}
      <div aria-live="polite">
        {matches !== null && eligible.length === 0 && (
          <p className="mt-4 border border-white/10 p-4 text-sm text-white/45" role="status">
            Aucun formateur vérifié éligible pour cette mission à ce jour.
          </p>
        )}
        {eligible.length > 0 && (
          <ol className="mt-5 space-y-4">
            {eligible.map((match, index) => (
              <li key={match.trainer.displayCode} className="border border-white/10 p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-white">
                    {index + 1}. {match.trainer.displayCode}
                    <span className="ml-2 font-normal text-white/50">
                      {match.trainer.category.replaceAll("_", " ")} · {match.trainer.modality.replaceAll("_", " ")}
                    </span>
                  </span>
                  <span className="text-[#F97316]">
                    {match.scorePercent ?? "—"} % ({match.points}/{match.evaluatedMaxPoints} pts évalués)
                  </span>
                </div>
                <p className="mt-1 text-white/55">{match.trainer.expertise}</p>
                <ul className="mt-3 space-y-1 text-white/50">
                  {match.criteria.map((c) => (
                    <li key={c.code}>{c.label} : {c.points}/{c.maxPoints}</li>
                  ))}
                  {match.notEvaluated.map((c) => (
                    <li key={c.code}>{c.label} : non évalué ({c.reason})</li>
                  ))}
                </ul>
                {match.reasons.length > 0 && (
                  <p className="mt-2 text-white/55">Raisons : {match.reasons.join(" ")}</p>
                )}
                {match.gaps.length > 0 && (
                  <p className="mt-1 text-white/45">Écarts : {match.gaps.join(" ")}</p>
                )}
              </li>
            ))}
          </ol>
        )}
        {excluded.length > 0 && (
          <p className="mt-4 text-sm text-white/45">
            Profils non éligibles (non vérifiés) : {excluded.map((m) => m.trainer.displayCode).join(", ")}.
          </p>
        )}
      </div>
    </section>
  );
}

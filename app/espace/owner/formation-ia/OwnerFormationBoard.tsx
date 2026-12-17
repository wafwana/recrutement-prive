"use client";
import { useState } from "react";
import { canTransitionTraining, TRAINING_REQUEST_STATUSES, TRAINER_APPLICATION_STATUSES } from "@/lib/formation/training";
import type { TrainingRecord } from "@/lib/formation/request-store";

export default function OwnerFormationBoard({ initial }: { initial: TrainingRecord[] }) {
  const [records, setRecords] = useState(initial);
  const [error, setError] = useState("");
  async function change(id: string, status: string) {
    setError("");
    const res = await fetch("/api/owner/formation/requests", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }),
    });
    const result = await res.json() as { request?: TrainingRecord; error?: string };
    if (!res.ok || !result.request) { setError(result.error || "Transition refusée."); return; }
    setRecords((prev) => prev.map((r) => (r.id === id ? result.request! : r)));
  }
  if (records.length === 0) return <p className="border border-white/10 p-5 text-sm text-white/45">Aucune demande Pôle 3 pour le moment.</p>;
  return (
    <div>
      {error && <p role="alert" className="mb-4 text-sm text-red-300">{error}</p>}
      <ul className="space-y-3">
        {records.map((r) => {
          const statuses = r.kind === "ENTREPRISE" ? TRAINING_REQUEST_STATUSES : TRAINER_APPLICATION_STATUSES;
          const next = statuses.filter((s) => canTransitionTraining(r.status, s));
          return (
            <li key={r.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{r.kind === "ENTREPRISE" ? "Demande entreprise" : "Candidature formateur"}</span>
              {" · "}{new Date(r.createdAt).toLocaleDateString("fr-FR")}
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{r.status.replaceAll("_", " ")}</span>
              <pre className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-white/55">{JSON.stringify(r.payload, null, 2)}</pre>
              {next.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {next.map((s) => (
                    <button key={s} onClick={() => change(r.id, s)} className="border border-[#c7a15a]/60 px-4 py-2 text-[10px] uppercase tracking-[0.14em] text-[#f1ce8b]">
                      → {s.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

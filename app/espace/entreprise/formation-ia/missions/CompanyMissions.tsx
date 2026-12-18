"use client";
import { useState } from "react";
import type { FormEvent } from "react";

const field = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
const button = "border border-[#F97316] bg-[#F97316] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625] disabled:opacity-60";

export type CompanyMissionView = {
  id: string; family: string; format: string; modality: string; level: string; headcount: number;
  objectives: string; status: string;
  trainer: { displayCode: string; category: string; expertise: string; zones: string } | null;
  sessions: { id: string; title: string; startsAt: string; endsAt: string; modality: string; location: string | null; status: string }[];
  learners: { id: string; displayName: string; email: string | null }[];
  certificates: { id: string; learnerId: string; reference: string; status: string }[];
};

export default function CompanyMissions({ companyId, missions, possibilities }: {
  companyId: string; missions: CompanyMissionView[];
  possibilities: { date: string; trainersAvailable: number }[];
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function post(url: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, ...body }),
      });
      const result = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) { setError(result?.error || "Action refusée."); setBusy(false); return; }
      window.location.reload();
    } catch { setError("Connexion indisponible."); setBusy(false); }
  }

  return (
    <div className="space-y-10">
      {error && <p role="alert" className="border border-red-400/40 p-4 text-sm text-red-300">{error}</p>}
      <section className="border border-white/10 bg-[#0b1725] p-6" aria-label="Possibilités agrégées">
        <h2 className="font-serif text-2xl">Possibilités de formateurs vérifiés</h2>
        <p className="mt-2 text-sm leading-6 text-white/55">
          Nombre de formateurs vérifiés disponibles par jour, en agrégé uniquement :
          aucun calendrier, aucune identité, aucun justificatif n&apos;est exposé.
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
          {possibilities.slice(0, 15).map((p) => (
            <li key={p.date} className="border border-white/10 p-3">
              <span className="block text-white/45">{new Date(`${p.date}T00:00:00Z`).toLocaleDateString("fr-FR")}</span>
              <span className="text-[#F97316]">{p.trainersAvailable}</span> formateur(s)
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Vos missions de formation">
        <h2 className="font-serif text-2xl">Vos missions ({missions.length})</h2>
        {missions.length === 0
          ? <p className="mt-4 border border-white/10 p-5 text-sm text-white/45">
              Aucune mission pour le moment : elle suit la qualification de votre demande par le cabinet.
            </p>
          : <ul className="mt-4 space-y-4">{missions.map((m) => (
            <li key={m.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{m.family.replaceAll("_", " ")}</span>
              {" · "}{m.format.replaceAll("_", " ")}{" · "}{m.modality.replaceAll("_", " ")}
              {" · "}{m.headcount} participant(s) visé(s)
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{m.status.replaceAll("_", " ")}</span>
              <p className="mt-2 text-white/55">{m.objectives}</p>
              <p className="mt-2 text-white/55">
                {m.trainer
                  ? <>Formateur assigné : <span className="text-white/80">{m.trainer.displayCode}</span>
                    {" · "}{m.trainer.category.replaceAll("_", " ")}{" · "}{m.trainer.expertise}{" · "}{m.trainer.zones}</>
                  : "Formateur en cours d'assignation par le cabinet."}
              </p>
              <ul className="mt-3 space-y-1 text-white/45">
                {m.sessions.map((s) => (
                  <li key={s.id}>
                    {s.title} — {new Date(s.startsAt).toLocaleString("fr-FR")} → {new Date(s.endsAt).toLocaleString("fr-FR")}
                    {" "}({s.modality.replaceAll("_", " ")}{s.location ? `, ${s.location}` : ""}, {s.status.replaceAll("_", " ")})
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-white/55">
                Salariés inscrits ({m.learners.length})
                {m.learners.length > 0 ? ` : ${m.learners.map((l) => l.displayName).join(", ")}` : ""}
              </p>
              {m.certificates.length > 0 && (
                <p className="mt-2 text-white/45">
                  Attestations de participation : {m.certificates.map((c) => `${c.reference} (${c.status.replaceAll("_", " ")})`).join(", ")}.
                  Aucune certification officielle.
                </p>
              )}
              <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget).entries());
                void post("/api/formation/company/learners", { missionId: m.id, ...data });
              }}>
                <label><span className={label}>Nom du salarié *</span>
                  <input name="displayName" required minLength={2} maxLength={160} className={field} /></label>
                <label><span className={label}>E-mail du salarié</span>
                  <input name="email" type="email" maxLength={254} className={field} /></label>
                <div className="flex items-end"><button disabled={busy} className={button}>Inscrire le salarié</button></div>
              </form>
              <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget).entries());
                void post("/api/formation/company/evaluations", {
                  missionId: m.id, rating: data.rating ? Number(data.rating) : undefined, comment: data.comment || undefined,
                });
              }}>
                <label><span className={label}>Note (1 à 5)</span>
                  <input name="rating" type="number" min={1} max={5} className={field} /></label>
                <label className="sm:col-span-2"><span className={label}>Évaluation de la mission</span>
                  <input name="comment" maxLength={3000} className={field} /></label>
                <div><button disabled={busy} className={button}>Envoyer l&apos;évaluation</button></div>
              </form>
            </li>))}</ul>}
      </section>
    </div>
  );
}

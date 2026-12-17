"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSourcedCandidate, updateSourcedCandidateStatus } from "./sourcing-actions";
import {
  SOURCING_STATUS_LABELS_FR,
  sourcingStatusLabelFr,
} from "@/lib/consultant/pipeline";

type SourcedCandidate = {
  id: string;
  source: string;
  sourceProfileUrl: string | null;
  name: string | null;
  headline: string | null;
  location: string | null;
  skills: unknown;
  experienceYears: number | null;
  status: string;
  matchingScore: number | null;
  notes: string | null;
};

const statuses = Object.keys(SOURCING_STATUS_LABELS_FR);
const inputClass =
  "border border-white/10 bg-transparent px-3 py-3 text-sm outline-none focus:border-[#c7a15a]/60";
const labelClass = "block text-[10px] uppercase tracking-[0.16em] text-white/45";

export default function SourcingQueue({ candidates }: { candidates: SourcedCandidate[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const filtered = candidates.filter((candidate) => !filter || candidate.status === filter);

  const runStatus = (id: string, status: "REVIEWING" | "MATCHED" | "VALIDATED" | "CONTACTED" | "REJECTED") => {
    setFeedback(null);
    setPendingId(id);
    startTransition(async () => {
      try {
        await updateSourcedCandidateStatus(id, status);
        setFeedback(`Profil passé en « ${sourcingStatusLabelFr(status)} ».`);
        router.refresh();
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Action impossible pour le moment.");
      } finally {
        setPendingId(null);
      }
    });
  };

  return (
    <section className="mt-10 border border-white/10 p-5 sm:p-8" aria-labelledby="consultant-sourcing-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Sourcing autorisé</p>
          <h2 id="consultant-sourcing-title" className="mt-3 font-serif text-2xl">Du profil détecté au contact</h2>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-white/45">Sources autorisées → détection → extraction minimale → matching → fiche provisoire → validation consultant → contact. Aucun contact automatique n&apos;est déclenché, aucun profil sans consentement ne peut être validé ou contacté.</p>
        </div>
        <div>
          <label htmlFor="sourcing-status-filter" className={labelClass}>Filtrer par étape</label>
          <select id="sourcing-status-filter" value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-2 border border-white/10 bg-[#111] px-3 py-2.5 text-sm outline-none focus:border-[#c7a15a]/60">
            <option value="">Toutes les étapes</option>
            {statuses.map((status) => <option key={status} value={status}>{sourcingStatusLabelFr(status)}</option>)}
          </select>
        </div>
      </div>

      {feedback ? (
        <p className="mt-5 border border-[#c7a15a]/40 bg-[#c7a15a]/5 p-3 text-sm text-[#e8cf9a]" role="status" aria-live="polite">{feedback}</p>
      ) : null}

      <form action={createSourcedCandidate} className="mt-8 grid gap-4 border border-white/10 bg-[#111] p-5 md:grid-cols-2" aria-label="Ajouter un profil sourcé">
        <div>
          <label htmlFor="sourcing-source" className={labelClass}>Source autorisée (obligatoire)</label>
          <input id="sourcing-source" name="source" required maxLength={80} placeholder="Ex. CVthèque partenaire" className={`${inputClass} mt-2 w-full`} />
        </div>
        <div>
          <label htmlFor="sourcing-url" className={labelClass}>URL du profil source (facultatif)</label>
          <input id="sourcing-url" name="sourceProfileUrl" type="url" maxLength={500} placeholder="https://…" className={`${inputClass} mt-2 w-full`} />
        </div>
        <div>
          <label htmlFor="sourcing-name" className={labelClass}>Nom du profil</label>
          <input id="sourcing-name" name="name" maxLength={160} className={`${inputClass} mt-2 w-full`} />
        </div>
        <div>
          <label htmlFor="sourcing-headline" className={labelClass}>Métier / intitulé</label>
          <input id="sourcing-headline" name="headline" maxLength={200} className={`${inputClass} mt-2 w-full`} />
        </div>
        <div>
          <label htmlFor="sourcing-location" className={labelClass}>Localisation</label>
          <input id="sourcing-location" name="location" maxLength={160} className={`${inputClass} mt-2 w-full`} />
        </div>
        <div>
          <label htmlFor="sourcing-experience" className={labelClass}>Années d&apos;expérience</label>
          <input id="sourcing-experience" name="experienceYears" type="number" min="0" max="60" className={`${inputClass} mt-2 w-full`} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="sourcing-skills" className={labelClass}>Compétences séparées par des virgules</label>
          <input id="sourcing-skills" name="skills" maxLength={2000} className={`${inputClass} mt-2 w-full`} />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="sourcing-notes" className={labelClass}>Notes de sourcing</label>
          <textarea id="sourcing-notes" name="notes" maxLength={3000} className={`${inputClass} mt-2 min-h-20 w-full`} />
        </div>
        <button type="submit" className="border border-[#c7a15a]/50 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] md:col-span-2">Ajouter à la file de sourcing</button>
      </form>

      <div className="mt-8 space-y-3">
        {candidates.length === 0 ? (
          <div className="border border-white/10 p-6 text-sm leading-7 text-white/50">
            <p className="font-serif text-lg text-white/75">Aucun profil sourcé dans votre périmètre.</p>
            <p className="mt-2">Ajoutez un premier profil depuis une source autorisée avec le formulaire ci-dessus.</p>
          </div>
        ) : filtered.length === 0 ? (
          <p className="border border-white/10 p-5 text-sm text-white/50">Aucun profil dans cette étape. Choisissez « Toutes les étapes » pour revoir l&apos;ensemble de votre file.</p>
        ) : filtered.map((candidate) => {
          const skills = Array.isArray(candidate.skills) ? candidate.skills.filter((value): value is string => typeof value === "string") : [];
          const pending = pendingId === candidate.id;
          return (
            <article key={candidate.id} className="border border-white/10 p-5">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="font-serif text-xl">{candidate.name || "Profil sans nom"}</p>
                  <p className="mt-1 text-xs text-white/45">{candidate.headline || "Profil professionnel"} · {candidate.location || "Localisation inconnue"}</p>
                  <p className="mt-3 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a]">Source : {candidate.source} · {sourcingStatusLabelFr(candidate.status)}{candidate.matchingScore !== null ? ` · Score ${candidate.matchingScore}/100` : ""}</p>
                  <p className="mt-2 text-xs text-white/50">{skills.length ? `Compétences : ${skills.join(", ")}` : "Compétences à compléter"} · Expérience : {candidate.experienceYears ?? "—"} ans</p>
                </div>
                <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
                  {candidate.sourceProfileUrl ? <a href={candidate.sourceProfileUrl} target="_blank" rel="noreferrer" className="border border-white/10 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-white/55">Source ↗</a> : null}
                  {candidate.status === "DETECTED" ? <button type="button" disabled={pending} onClick={() => runStatus(candidate.id, "REVIEWING")} className="border border-white/10 px-3 py-2 text-[10px] uppercase tracking-[0.12em] disabled:opacity-40">Examiner</button> : null}
                  {candidate.status === "REVIEWING" ? <button type="button" disabled={pending} onClick={() => runStatus(candidate.id, "MATCHED")} className="border border-white/10 px-3 py-2 text-[10px] uppercase tracking-[0.12em] disabled:opacity-40">Lancer le matching</button> : null}
                  {candidate.status === "MATCHED" ? <button type="button" disabled={pending} onClick={() => runStatus(candidate.id, "VALIDATED")} className="border border-[#c7a15a]/50 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#c7a15a] disabled:opacity-40">Valider le profil</button> : null}
                  {candidate.status === "VALIDATED" ? <button type="button" disabled={pending} onClick={() => runStatus(candidate.id, "CONTACTED")} className="border border-[#c7a15a]/50 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#c7a15a] disabled:opacity-40">Marquer contacté</button> : null}
                  {candidate.status !== "REJECTED" && candidate.status !== "CONTACTED" ? <button type="button" disabled={pending} onClick={() => runStatus(candidate.id, "REJECTED")} className="border border-white/10 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-white/45 disabled:opacity-40">Écarter</button> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

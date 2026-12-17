"use client";

import { useState, useTransition } from "react";
import { dismissRecommendedJob, restoreDismissedJob } from "../actions";
import { FEEDBACK_COMMENT_MAX, FEEDBACK_REASONS } from "@/lib/candidate/job-search";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111]";

/**
 * Écarter une offre recommandée : motif en liste fermée + commentaire
 * optionnel borné. Le motif reste interne au cabinet, jamais transmis à
 * l'entreprise ; l'action est réversible depuis la section dédiée.
 */
export function DismissOfferControl({ jobId, jobTitle }: { jobId: string; jobTitle: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await dismissRecommendedJob(formData);
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible d'écarter cette offre.");
      }
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Écarter l'offre ${jobTitle} de mes recommandations`}
        className={`border border-white/15 px-4 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/55 hover:border-white/35 hover:text-white ${focusRing}`}
      >
        Écarter
      </button>
    );
  }

  return (
    <form action={submit} className="w-full border border-white/10 bg-black/20 p-4">
      <input type="hidden" name="jobId" value={jobId} />
      <label
        htmlFor={`dismiss-reason-${jobId}`}
        className="block text-[10px] uppercase tracking-[0.18em] text-white/50"
      >
        Pourquoi écarter « {jobTitle} » ?
      </label>
      <select
        id={`dismiss-reason-${jobId}`}
        name="reason"
        required
        defaultValue=""
        className={`mt-2 w-full border border-white/15 bg-[#111] p-2.5 text-sm text-white ${focusRing}`}
      >
        <option value="" disabled>
          Choisissez un motif…
        </option>
        {FEEDBACK_REASONS.map((reason) => (
          <option key={reason.code} value={reason.code}>
            {reason.label}
          </option>
        ))}
      </select>
      <label
        htmlFor={`dismiss-comment-${jobId}`}
        className="mt-4 block text-[10px] uppercase tracking-[0.18em] text-white/50"
      >
        Commentaire (facultatif, {FEEDBACK_COMMENT_MAX} caractères max)
      </label>
      <textarea
        id={`dismiss-comment-${jobId}`}
        name="comment"
        rows={3}
        maxLength={FEEDBACK_COMMENT_MAX}
        className={`mt-2 w-full border border-white/15 bg-black/20 p-2.5 text-sm text-white ${focusRing}`}
        placeholder="Précision utile pour le cabinet (optionnel)."
      />
      <p className="mt-3 text-xs leading-5 text-white/40">
        Votre motif reste interne au cabinet : il n&apos;est pas transmis à l&apos;entreprise et
        n&apos;entraîne aucune décision automatique. Vous pourrez réafficher cette offre à tout
        moment.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isPending}
          className={`border border-[#c7a15a]/50 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7a15a] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          {isPending ? "Enregistrement…" : "Écarter cette offre"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={isPending}
          className={`border border-white/15 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/55 disabled:opacity-50 ${focusRing}`}
        >
          Annuler
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-xs text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}

/** Réafficher une offre écartée dans les recommandations. */
export function RestoreOfferControl({ jobId, jobTitle }: { jobId: string; jobTitle: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await restoreDismissedJob(formData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible de réafficher cette offre.");
      }
    });
  }

  return (
    <form action={submit}>
      <input type="hidden" name="jobId" value={jobId} />
      <button
        type="submit"
        disabled={isPending}
        aria-label={`Réafficher l'offre ${jobTitle} dans mes recommandations`}
        className={`border border-[#c7a15a]/50 px-4 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7a15a] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
      >
        {isPending ? "Enregistrement…" : "Réafficher"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {error}
        </p>
      )}
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { updateApplicationStatus } from "./actions";
import {
  APPLICATION_STATUS_LABELS,
  REJECTION_REASONS,
  REJECTION_REASON_LABELS,
  allowedNextStatuses,
  isApplicationStatus,
} from "@/lib/company/application-pipeline";

/**
 * Décision entreprise sur une candidature présentée.
 * Seules les transitions autorisées sont proposées ; le refus exige un motif
 * de la liste fermée. Le serveur revérifie tout (fail-closed).
 */
export default function ApplicationStatusForm({
  applicationId,
  currentStatus,
  currentNotes,
}: {
  applicationId: string;
  currentStatus: string;
  currentNotes?: string | null;
}) {
  const router = useRouter();
  const current = isApplicationStatus(currentStatus) ? currentStatus : "SUBMITTED";
  const nextStatuses = allowedNextStatuses(current);
  const [status, setStatus] = useState<string>(current);
  const [notes, setNotes] = useState(currentNotes ?? "");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "REJECTED" && current !== "REJECTED" && !rejectionReason) {
      setIsError(true);
      setMessage("Choisissez un motif de refus dans la liste proposée.");
      return;
    }
    setIsUpdating(true);
    setMessage(null);
    setIsError(false);
    try {
      await updateApplicationStatus(
        applicationId,
        status,
        notes,
        status === "REJECTED" && current !== "REJECTED" ? rejectionReason : null,
      );
      setMessage(
        status === current
          ? "Notes enregistrées."
          : `Décision enregistrée : ${APPLICATION_STATUS_LABELS[status as keyof typeof APPLICATION_STATUS_LABELS]}. Le candidat est informé de l'évolution, sans vos coordonnées.`,
      );
      router.refresh();
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Erreur lors de la mise à jour.");
    } finally {
      setIsUpdating(false);
    }
  }

  const selectClass =
    "w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white outline-none focus:border-[#c7a15a] sm:w-auto";
  const labelClass = "block text-[10px] uppercase tracking-[0.16em] text-white/40";

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-white/10 pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div>
          <label htmlFor={`status-${applicationId}`} className={labelClass}>
            Décision pipeline
          </label>
          <select
            id={`status-${applicationId}`}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={`${selectClass} mt-1`}
          >
            <option value={current}>
              {APPLICATION_STATUS_LABELS[current]} (statut actuel)
            </option>
            {nextStatuses.map((value) => (
              <option key={value} value={value}>
                {APPLICATION_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        {status === "REJECTED" && current !== "REJECTED" && (
          <div>
            <label htmlFor={`reason-${applicationId}`} className={labelClass}>
              Motif de refus (interne, non transmis au candidat)
            </label>
            <select
              id={`reason-${applicationId}`}
              required
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              className={`${selectClass} mt-1`}
            >
              <option value="">Choisir un motif…</option>
              {REJECTION_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {REJECTION_REASON_LABELS[reason]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {nextStatuses.length === 0 && (
        <p className="text-xs text-white/45">
          Statut terminal : aucune autre décision n&apos;est possible sur cette candidature.
        </p>
      )}
      <div>
        <label htmlFor={`notes-${applicationId}`} className={labelClass}>
          Notes de suivi internes
        </label>
        <input
          id={`notes-${applicationId}`}
          type="text"
          value={notes}
          maxLength={5000}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Ex. : entretien à planifier via Recrutement Privé"
          className="mt-1 w-full border border-white/10 bg-transparent px-3 py-2 text-xs text-white outline-none focus:border-[#c7a15a]"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isUpdating}
          className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c7a15a] disabled:opacity-50"
        >
          {isUpdating ? "Enregistrement…" : "Enregistrer la décision"}
        </button>
        {message && (
          <span role={isError ? "alert" : "status"} className={`text-xs ${isError ? "text-red-300" : "text-[#c7a15a]"}`}>
            {message}
          </span>
        )}
      </div>
    </form>
  );
}

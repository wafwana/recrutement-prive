"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Meeting = {
  id: string;
  status: string;
  channel: string;
  createdAt: string;
  scheduledAt: string | null;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  priceTtc: number;
  currency: string;
  candidateAlias: string | null;
  companyAlias: string | null;
  missionTitle: string;
};

export default function AdminSecureContactQueue({
  meetings,
  canAuthorize,
  canConfirmPayment,
}: {
  meetings: Meeting[];
  canAuthorize: boolean;
  canConfirmPayment: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});

  async function sendAction(meetingId: string, payload: Record<string, unknown>) {
    setBusyId(meetingId);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/contacts/secure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, meetingId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Action refusée.");
      setSuccess("Action enregistrée et journalisée.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Action impossible.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-wrap gap-3 text-xs text-white/45">
        {canAuthorize ? <span className="border border-white/10 px-3 py-2">Autorisation de contact</span> : null}
        {canConfirmPayment ? <span className="border border-white/10 px-3 py-2">Confirmation de paiement</span> : null}
        <span className="border border-white/10 px-3 py-2">Identités masquées</span>
      </div>
      {error ? <p role="alert" className="border border-red-400/30 p-4 text-sm text-red-300">{error}</p> : null}
      {success ? <p role="status" className="border border-emerald-400/20 p-4 text-sm text-emerald-300">{success}</p> : null}
      {meetings.map((meeting) => (
        <article key={meeting.id} className="border border-white/10 bg-[#111] p-5 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#c7a15a]">{meeting.channel} · {meeting.status}</p>
              <h2 className="mt-2 font-serif text-xl">{meeting.missionTitle}</h2>
              <p className="mt-2 text-sm text-white/65">{meeting.candidateAlias || "Candidat"} ↔ {meeting.companyAlias || "Entreprise"}</p>
              <p className="mt-1 text-xs text-white/35">Demande du {new Date(meeting.createdAt).toLocaleString("fr-FR")}{meeting.scheduledAt ? ` · Prévu le ${new Date(meeting.scheduledAt).toLocaleString("fr-FR")}` : ""}</p>
            </div>
            <div className="text-left md:text-right">
              <p className="text-xs text-white/45">Paiement : {meeting.paymentStatus}</p>
              <p className="mt-1 text-sm text-white/75">{meeting.priceTtc.toLocaleString("fr-FR")} {meeting.currency} TTC</p>
              {meeting.paymentReference ? <p className="mt-1 text-[10px] text-white/35">Réf. {meeting.paymentReference}</p> : null}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-white/10 pt-4">
            {canAuthorize && meeting.status === "REQUESTED" ? (
              <>
                <button type="button" disabled={busyId === meeting.id} onClick={() => void sendAction(meeting.id, { action: "authorize", approve: true })} className="border border-[#c7a15a] px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a] disabled:opacity-40">
                  {busyId === meeting.id ? "Traitement…" : "Autoriser"}
                </button>
                <button type="button" disabled={busyId === meeting.id} onClick={() => void sendAction(meeting.id, { action: "authorize", approve: false })} className="border border-white/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] text-white/60 disabled:opacity-40">
                  Refuser
                </button>
              </>
            ) : null}
            {canConfirmPayment && meeting.paymentStatus === "PENDING" ? (
              <>
                <label className="min-w-[220px] flex-1 text-[10px] uppercase tracking-[0.12em] text-white/40">
                  Référence de virement (facultative)
                  <input value={references[meeting.id] || ""} onChange={(event) => setReferences((current) => ({ ...current, [meeting.id]: event.target.value }))} maxLength={120} className="mt-2 w-full border border-white/10 bg-black/30 px-3 py-2.5 text-sm normal-case tracking-normal text-white" />
                </label>
                <button type="button" disabled={busyId === meeting.id} onClick={() => void sendAction(meeting.id, { action: "confirm_transfer", reference: references[meeting.id] || undefined })} className="border border-[#c7a15a] px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a] disabled:opacity-40">
                  Confirmer le virement
                </button>
              </>
            ) : null}
          </div>
        </article>
      ))}
      {meetings.length === 0 ? <p className="border border-white/10 bg-[#111] p-10 text-center text-sm text-white/40">Aucune autorisation ni confirmation de paiement en attente.</p> : null}
    </section>
  );
}

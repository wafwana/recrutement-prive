"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ImportPanel() {
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [legalBasis, setLegalBasis] = useState(
    "Prospection B2B, intérêt légitime, objet lié à la fonction, identité claire, opposition simple dès le premier message.",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setCsv(await file.text());
  }

  async function importContacts() {
    setBusy("import");
    setMessage(null);
    try {
      const response = await fetch("/api/owner/outreach/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv, legalBasis }),
      });
      const data = (await response.json()) as {
        message?: string;
        error?: string;
        queued?: number;
        excluded?: number;
        skipped?: unknown[];
      };
      setMessage(
        response.ok
          ? `${data.message} Mis en file : ${data.queued ?? 0}. Exclus : ${data.excluded ?? 0}. Ignorés : ${data.skipped?.length ?? 0}.`
          : data.error || "Import refusé.",
      );
      if (response.ok) router.refresh();
    } catch {
      setMessage("Import impossible pour le moment, rien n'a été envoyé.");
    } finally {
      setBusy(null);
    }
  }

  async function approveLot(campaignKey: string) {
    setBusy(campaignKey);
    setMessage(null);
    try {
      const response = await fetch("/api/owner/outreach/lots/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignKey }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      setMessage(response.ok ? data.message || "Lot validé." : data.error || "Validation refusée.");
      if (response.ok) router.refresh();
    } catch {
      setMessage("Validation impossible pour le moment, rien n'a été envoyé.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
      <h2 className="text-2xl font-semibold">Importer mes contacts classés</h2>
      <p className="mt-2 text-slate-300">
        Fichier CSV avec colonnes nom, entreprise, fonction, email, destination
        (Pôle 1, 2, 3 ou 4). Mise en file par lots de 25 maximum, aperçu exact
        ci-dessous, <strong>aucun envoi sans ta validation</strong>. Les contacts
        Studio Event 59 sont refusés ici : plateforme séparée.
      </p>
      <label className="mt-4 block text-sm text-slate-300">
        Fichier contacts (CSV)
        <input
          type="file"
          accept=".csv,text/csv"
          className="mt-2 block w-full rounded-xl border border-white/15 bg-slate-900 p-3"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>
      {fileName ? <p className="mt-2 text-sm text-orange-300">{fileName} prêt à importer.</p> : null}
      <label className="mt-4 block text-sm text-slate-300">
        Base légale documentée
        <textarea
          value={legalBasis}
          onChange={(event) => setLegalBasis(event.target.value)}
          rows={2}
          className="mt-2 block w-full rounded-xl border border-white/15 bg-slate-900 p-3"
        />
      </label>
      <button
        type="button"
        disabled={!csv || busy !== null}
        onClick={() => void importContacts()}
        className="mt-4 rounded-full bg-orange-500 px-6 py-3 font-semibold text-slate-950 disabled:opacity-40"
      >
        {busy === "import" ? "Import en cours…" : "Importer en file (aucun envoi)"}
      </button>
      {message ? <p className="mt-4 rounded-xl bg-slate-900 p-4 text-slate-100">{message}</p> : null}
      <div id="approve-lot" data-approve={busy || ""} className="hidden" />
      <ApproveButtons onApprove={approveLot} busy={busy} />
    </section>
  );
}

function ApproveButtons({
  onApprove,
  busy,
}: {
  onApprove: (campaignKey: string) => Promise<void>;
  busy: string | null;
}) {
  const [campaignKey, setCampaignKey] = useState("");
  return (
    <div className="mt-6 border-t border-white/10 pt-4">
      <p className="text-sm text-slate-300">
        Après avoir lu l'aperçu exact d'un lot ci-dessous, colle sa référence
        puis valide. La validation n'envoie rien.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <input
          value={campaignKey}
          onChange={(event) => setCampaignKey(event.target.value)}
          placeholder="contacts-owner-…-lot-01"
          className="min-w-72 rounded-xl border border-white/15 bg-slate-900 p-3"
        />
        <button
          type="button"
          disabled={!campaignKey || busy !== null}
          onClick={() => void onApprove(campaignKey.trim())}
          className="rounded-full border border-orange-400 px-6 py-3 font-semibold text-orange-300 disabled:opacity-40"
        >
          Valider ce lot (aucun envoi)
        </button>
      </div>
    </div>
  );
}

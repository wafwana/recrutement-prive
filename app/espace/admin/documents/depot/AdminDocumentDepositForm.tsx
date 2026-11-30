"use client";

import { useState, type FormEvent } from "react";

const DOCUMENT_TYPES = [
  ["CV", "CV"],
  ["DIPLOME", "Diplôme"],
  ["ATTESTATION", "Attestation"],
  ["CONTRAT", "Contrat"],
  ["PIECE_IDENTITE", "Pièce d'identité"],
  ["AUTRE", "Autre document"],
] as const;

export default function AdminDocumentDepositForm({ allowSensitiveDocuments }: { allowSensitiveDocuments: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState("AUTRE");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!file) {
      setError("Sélectionnez un document avant de valider.");
      return;
    }

    setSending(true);
    setError("");
    setConfirmation("");
    try {
      const data = new FormData();
      data.set("file", file);
      data.set("docType", docType);
      const response = await fetch("/api/documents/deposit", { method: "POST", body: data });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Le dépôt du document a échoué.");
      setConfirmation(result.confirmation?.reference
        ? `Document transmis. Référence : ${result.confirmation.reference}`
        : "Document transmis avec succès.");
      setFile(null);
      setDocType("AUTRE");
      formElement.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Le dépôt du document a échoué.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-5 border border-white/10 bg-[#111] p-6 md:p-8">
      <div>
        <label htmlFor="admin-document-file" className="mb-2 block text-xs text-white/60">Fichier à déposer</label>
        <input
          id="admin-document-file"
          type="file"
          required
          accept=".pdf,.doc,.docx,.jpg,.jpeg"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="block w-full border border-white/10 bg-[#0b0b0b] px-4 py-3 text-sm text-white/75 file:mr-4 file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white/70"
        />
        <p className="mt-2 text-[11px] text-white/35">PDF, Word ou JPEG. Le serveur vérifie le format, la taille et les règles de dépôt.</p>
      </div>
      <div>
        <label htmlFor="admin-document-type" className="mb-2 block text-xs text-white/60">Type de document</label>
        <select
          id="admin-document-type"
          value={docType}
          onChange={(event) => setDocType(event.target.value)}
          className="w-full border border-white/10 bg-[#0b0b0b] px-4 py-3 text-sm text-white"
        >
          {DOCUMENT_TYPES.filter(([value]) => allowSensitiveDocuments || value !== "CONTRAT").map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={sending || !file} className="border border-[#c7a15a] px-5 py-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a] disabled:opacity-40">
          {sending ? "Dépôt en cours…" : "Déposer le document"}
        </button>
      </div>
      {error ? <p role="alert" className="border border-red-400/30 p-4 text-sm text-red-300">{error}</p> : null}
      {confirmation ? <p role="status" className="border border-emerald-400/20 bg-emerald-400/5 p-4 text-sm text-emerald-300">{confirmation}</p> : null}
    </form>
  );
}

"use client";

import { useActionState, useTransition } from "react";
import { uploadCandidateDocument, deleteCandidateDocument, validateCvProfileProposal, rejectCvProfileProposal } from "./actions";

type Proposal = {
  status: string;
  headline: string | null;
  summary: string | null;
  skills: string[];
  experienceYears: number | null;
  experiences: Array<{ title: string; company: string | null; start: string | null; end: string | null }>;
  education: string[];
  certifications: string[];
  languages: string[];
  location: string | null;
  country: string | null;
  confidenceLevel: string;
  analysisLimits: string | null;
};
type Doc = { id: string; name: string; createdAt: Date; docType?: string; analysis?: unknown };

function proposalOf(doc: Doc): Proposal | null {
  if (!doc.analysis || typeof doc.analysis !== "object") return null;
  const proposal = (doc.analysis as Record<string, unknown>).profileProposal;
  if (!proposal || typeof proposal !== "object") return null;
  return proposal as Proposal;
}
function extractionStatusOf(doc: Doc): string | null {
  if (!doc.analysis || typeof doc.analysis !== "object") return null;
  const status = (doc.analysis as Record<string, unknown>).extractionStatus;
  return typeof status === "string" ? status : null;
}

export default function DocumentManager({ documents }: { documents: Doc[] }) {
  const [isDeleting, startTransition] = useTransition();
  const [uploadState, uploadAction, uploadPending] = useActionState(async (_prev: string, formData: FormData) => {
    try {
      const result = await uploadCandidateDocument(formData);
      return result.message;
    } catch {
      return "Le document n'a pas pu être ajouté. Vérifiez le format (PDF, Word, texte ou photo/scan JPG/PNG/HEIC, 10 Mo maximum), puis réessayez plus tard si le contrôle de sécurité est indisponible.";
    }
  }, "");

  const handleDelete = (docId: string) => {
    if (!confirm("Voulez-vous vraiment supprimer ce document ?")) return;
    startTransition(async () => {
      try {
        await deleteCandidateDocument(docId);
      } catch {
        alert("Impossible de supprimer le document. Réessayez plus tard.");
      }
    });
  };

  return (
    <div className="border border-white/10 bg-[#111] p-8">
      <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Documents & CVs</p>
      <h3 className="mt-2 font-serif text-xl">Vos pièces justificatives</h3>

      <div className="mt-6 space-y-3">
        {documents.map((doc) => {
          const downloadUrl = `/api/candidats/documents/${doc.id}`;
          return (
            <div key={doc.id} className="flex items-center justify-between border-b border-white/10 pb-3 last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-white">{doc.name}</p>
                <a href={downloadUrl} target="_blank" rel="noreferrer" className="text-xs text-[#c7a15a] hover:underline">
                  Télécharger / Afficher ↗
                </a>
              </div>
              {extractionStatusOf(doc) === "DEFERRED_SCANNED" && (
                <p className="mt-2 max-w-xl text-xs leading-5 text-amber-300/80">
                  Analyse différée : le texte de ce CV scanné n'a pas pu être extrait automatiquement. Aucune information n'a été inventée ni ajoutée à votre profil. Déposez une version PDF natif ou Word, ou complétez votre profil manuellement.
                </p>
              )}
              {(() => {
                const proposal = proposalOf(doc);
                if (!proposal || proposal.status !== "PENDING_VALIDATION") return null;
                return (
                  <div className="mt-3 max-w-xl border border-[#c7a15a]/30 bg-black/30 p-4">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Proposition d'intégration à votre profil — à valider</p>
                    <p className="mt-2 text-xs leading-5 text-white/50">
                      Ces informations ont été extraites de votre CV (confiance {proposal.confidenceLevel}). Rien n'a encore été ajouté à votre profil : relisez, corrigez si besoin, puis validez ou rejetez.
                    </p>
                    {proposal.experiences.length > 0 && (
                      <p className="mt-2 text-xs text-white/45">Expériences détectées : {proposal.experiences.map((exp) => `${exp.title}${exp.company ? ` chez ${exp.company}` : ""}${exp.start ? ` (${exp.start}–${exp.end ?? ""})` : ""}`).join(" · ")}</p>
                    )}
                    {proposal.education.length > 0 && <p className="mt-1 text-xs text-white/45">Formation : {proposal.education.join(" · ")}</p>}
                    {proposal.languages.length > 0 && <p className="mt-1 text-xs text-white/45">Langues : {proposal.languages.join(", ")}</p>}
                    {proposal.analysisLimits && <p className="mt-1 text-xs text-amber-300/70">{proposal.analysisLimits}</p>}
                    <form action={validateCvProfileProposal} className="mt-3 grid gap-2">
                      <input type="hidden" name="documentId" value={doc.id} />
                      <label className="text-[10px] uppercase tracking-[0.14em] text-white/40">Intitulé professionnel
                        <input name="headline" defaultValue={proposal.headline ?? ""} maxLength={160} className="mt-1 w-full border border-white/10 bg-transparent px-3 py-2 text-xs normal-case tracking-normal text-white outline-none" />
                      </label>
                      <label className="text-[10px] uppercase tracking-[0.14em] text-white/40">Compétences (séparées par des virgules)
                        <textarea name="skills" defaultValue={proposal.skills.join(", ")} rows={3} maxLength={3000} className="mt-1 w-full border border-white/10 bg-transparent px-3 py-2 text-xs normal-case tracking-normal text-white outline-none" />
                      </label>
                      <label className="text-[10px] uppercase tracking-[0.14em] text-white/40">Années d'expérience
                        <input name="experienceYears" type="number" min={0} max={60} defaultValue={proposal.experienceYears ?? ""} className="mt-1 w-full border border-white/10 bg-transparent px-3 py-2 text-xs normal-case tracking-normal text-white outline-none" />
                      </label>
                      <button className="mt-1 border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black">
                        Valider et intégrer à mon profil
                      </button>
                    </form>
                    <form action={rejectCvProfileProposal} className="mt-2">
                      <input type="hidden" name="documentId" value={doc.id} />
                      <button className="text-xs text-white/40 underline hover:text-white/70">Rejeter cette proposition (profil inchangé)</button>
                    </form>
                  </div>
                );
              })()}
              <button
                onClick={() => handleDelete(doc.id)}
                disabled={isDeleting}
                className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
              >
                Supprimer
              </button>
            </div>
          );
        })}

        {documents.length === 0 ? (
          <p className="text-sm leading-6 text-white/45">Aucun document joint pour le moment.</p>
        ) : null}
      </div>

      <form action={uploadAction} className="mt-8 border-t border-white/10 pt-6">
        <p className="text-xs uppercase tracking-[0.18em] text-white/50">Ajouter un document (PDF, Word, texte ou photo/scan JPG/PNG/HEIC - 10 Mo max)</p>
        {uploadState ? <p aria-live="polite" className="mt-2 text-xs text-[#c7a15a]">{uploadState}</p> : null}

        <div className="mt-4 grid gap-3">
          <select
            name="docType"
            defaultValue="CV"
            aria-label="Type de document"
            className="w-full border border-white/10 bg-transparent px-4 py-2 text-xs text-white outline-none [&>option]:text-black"
          >
            <option value="CV">CV</option>
            <option value="DIPLOME">Diplôme</option>
            <option value="CERTIFICAT">Certificat</option>
            <option value="ATTESTATION">Attestation (formation/diplôme)</option>
            <option value="IDENTITE">Pièce d’identité</option>
            <option value="AUTRE">Autre document</option>
          </select>
          <input
            name="name"
            placeholder="Intitulé du document (ex: CV 2025, Lettre de motivation)"
            maxLength={180}
            className="w-full border border-white/10 bg-transparent px-4 py-2 text-xs text-white outline-none"
          />
          <input
            type="file"
            name="document"
            accept=".pdf,.doc,.docx,.odt,.rtf,.txt,.xls,.xlsx,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.bmp,.tif,.tiff,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,application/rtf,text/plain,image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,image/bmp,image/tiff"
            required
            className="w-full border border-white/10 bg-transparent px-4 py-2 text-xs text-white/70 file:mr-4 file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs file:text-white hover:file:bg-white/20"
          />
        </div>

        <button
          disabled={uploadPending}
          className="mt-4 border border-[#c7a15a] px-5 py-2 text-[10px] uppercase tracking-[0.2em] text-[#c7a15a] transition hover:bg-[#c7a15a] hover:text-black disabled:opacity-50"
        >
          {uploadPending ? "Envoi en cours…" : "Ajouter le document"}
        </button>
      </form>
    </div>
  );
}

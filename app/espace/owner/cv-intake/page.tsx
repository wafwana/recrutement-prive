"use client";

import BackButton from "@/components/navigation/BackButton";
import { useEffect, useMemo, useState } from "react";

type Analysis = {
  error?: string;
  headline?: string | null;
  summary?: string | null;
  improvedSummary?: string | null;
  skills?: string[];
  explicitSkills?: string[];
  experienceYears?: number | null;
  experiences?: Array<{ title: string; company?: string | null; start?: string | null; end?: string | null; durationYears?: number | null }>;
  education?: string[];
  certifications?: string[];
  languages?: string[];
  primaryCategoryCode?: string | null;
  subCategoryCodes?: string[];
  alternativeCategoryCodes?: string[];
  suggestedPositioning?: string[];
  suggestedMatches?: Array<{ jobId: string; title: string; score: number }>;
};

type Cv = {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  originalSha256: string;
  senderEmail: string;
  senderRole: string;
  candidateName: string | null;
  candidateEmail: string | null;
  candidateId: string | null;
  consentStatus: string;
  consentEvidence: string | null;
  consentVerifiedAt: string | null;
  invitationStatus: string | null;
  invitationSentAt: string | null;
  folderPath: string;
  analysis: Analysis | null;
  matching: {
    suggestedMatches?: Array<{ jobId: string; title: string; score: number }>;
    generatedAt?: string;
    internalJobMatches?: Array<{
      jobId: string;
      companyId: string;
      title: string;
      companyName: string;
      location: string;
      score: number;
      matchedSkills: string[];
      missingSkills: string[];
      reasons: string[];
      strengths: string[];
      risksAndReserves: string[];
      evaluatedAt: string;
    }>;
    internalMatchMeta?: { evaluatedCount: number; potentialCount: number; truncated: boolean; calculatedAt: string; method: string };
    provenance?: { sourceType?: string; sourceReference?: string; sourceCollectedAt?: string; recordedAt?: string };
  } | null;
  analyzedAt: string | null;
  status: string;
  createdAt: string;
};

type BulkStats = {
  total: number;
  processed: number;
  imported: number;
  duplicates: number;
  failures: number;
  skippedNonCv: number;
  preflightDuplicates: number;
};

async function computeSha256(file: File): Promise<string | null> {
  try {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

export default function RealCvRegistryPage() {
  const [items, setItems] = useState<Cv[]>([]);
  const [canManageConsent, setCanManageConsent] = useState(false);
  const [canInviteCandidates, setCanInviteCandidates] = useState(false);
  const [canReprocess, setCanReprocess] = useState(false);
  const [consentEvidenceById, setConsentEvidenceById] = useState<Record<string, string>>({});
  const [consentBusyId, setConsentBusyId] = useState<string | null>(null);
  const [folders, setFolders] = useState<string[]>([]);
  const [folder, setFolder] = useState("");
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const [bulkStats, setBulkStats] = useState<BulkStats | null>(null);
  const [failedDetails, setFailedDetails] = useState<string[]>([]);
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [showCompleted, setShowCompleted] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [processingAll, setProcessingAll] = useState(false);
  const [identityById, setIdentityById] = useState<Record<string, { name: string; email: string; sourceType: string; sourceReference: string; sourceCollectedAt: string }>>({});
  const [savingIdentityId, setSavingIdentityId] = useState<string | null>(null);
  const [matchingBusyId, setMatchingBusyId] = useState<string | null>(null);

  async function load() {
    const documents: Cv[] = [];
    let cursor: string | null = null;
    let pageCount = 0;
    let permissions: { canManageConsent?: boolean; canInviteCandidates?: boolean; canReprocess?: boolean } = {};
    do {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (cursor) params.set("cursor", cursor);
      const response = await fetch(`/api/owner/cv-intake?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Accès refusé.");
      documents.push(...(Array.isArray(data.documents) ? data.documents as Cv[] : []));
      permissions = data;
      setCanManageConsent(data.canManageConsent === true);
      setCanInviteCandidates(data.canInviteCandidates === true);
      setCanReprocess(data.canReprocess === true);
      cursor = typeof data.nextCursor === "string" && data.nextCursor ? data.nextCursor : null;
      pageCount += 1;
      if (pageCount > 100) throw new Error("Le registre contient un nombre anormal de pages. Recherche interrompue pour éviter une boucle.");
    } while (cursor);

    setItems(documents);
    setFolders([...new Set(documents.map((item) => item.folderPath))].sort());
    setCanManageConsent(permissions.canManageConsent === true);
    setCanInviteCandidates(permissions.canInviteCandidates === true);
    setCanReprocess(permissions.canReprocess === true);
  }

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, []);

  async function importCv() {
    if (!file) return setMessage("Sélectionnez un CV.");
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      if (candidateName.trim()) form.set("candidateName", candidateName.trim());
      if (candidateEmail.trim()) form.set("candidateEmail", candidateEmail.trim());
      const res = await fetch("/api/owner/cv-intake", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import impossible.");
      setMessage(`CV conservé : ${data.document.name}. Autorisation d’exploitation en attente de vérification par un utilisateur habilité. Aucun compte candidat ni invitation n’a été créé automatiquement.`);
      setFile(null);
      setCandidateName("");
      setCandidateEmail("");
      const input = document.getElementById("real-cv-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadSingleWithRetry(fileItem: File, maxRetries = 3): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
    let attempt = 0;
    while (attempt < maxRetries) {
      attempt += 1;
      try {
        const form = new FormData();
        form.set("file", fileItem);
        form.set("bulkImport", "true");
        const response = await fetch("/api/owner/cv-intake", { method: "POST", body: form });
        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          return { ok: true };
        }
        if (response.status === 409 && (data.duplicateId || data.error?.includes("déjà répertorié"))) {
          return { ok: false, duplicate: true };
        }
        if (response.status >= 400 && response.status < 500) {
          return { ok: false, error: data.error || `Erreur client (${response.status})` };
        }
        if (attempt >= maxRetries) {
          return { ok: false, error: data.error || `Échec serveur après ${maxRetries} tentatives (${response.status})` };
        }
      } catch (err) {
        if (attempt >= maxRetries) {
          return { ok: false, error: err instanceof Error ? err.message : "Erreur réseau persistante" };
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
    return { ok: false, error: "Dépassement du nombre de tentatives" };
  }

  async function processBatch(filesToProcess: File[]) {
    if (!filesToProcess.length) {
      setMessage("Sélectionne un dossier contenant les CV à intégrer.");
      return;
    }

    const supported = filesToProcess.filter((item) => /\.(pdf|doc|docx|jpe?g)$/i.test(item.name));
    const skippedCount = filesToProcess.length - supported.length;

    if (!supported.length) {
      setMessage("Aucun CV compatible trouvé. Formats acceptés : PDF, DOC, DOCX, JPG et JPEG.");
      return;
    }

    setBulkBusy(true);
    setFailedDetails([]);
    setFailedFiles([]);
    setMessage("");

    setBulkProgress(`Calcul des empreintes SHA-256 pour pré-détection des doublons (${supported.length} fichiers)…`);

    const hashesMap: Array<{ file: File; hash: string | null }> = [];
    for (const f of supported) {
      const h = await computeSha256(f);
      hashesMap.push({ file: f, hash: h });
    }

    const validHashes = hashesMap.map((hm) => hm.hash).filter((h): h is string => Boolean(h));
    let existingHashes: Record<string, { id: string; name: string }> = {};

    if (validHashes.length > 0) {
      try {
        const checkRes = await fetch("/api/owner/cv-intake/check-hashes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hashes: validHashes }),
        });
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          existingHashes = checkData.existing || {};
        }
      } catch {
        console.warn("[bulk-import] hash pre-check unreachable; falling back to direct POST");
      }
    }

    const filesToUpload: File[] = [];
    let preflightDuplicates = 0;

    for (const item of hashesMap) {
      if (item.hash && existingHashes[item.hash.toLowerCase()]) {
        preflightDuplicates += 1;
      } else {
        filesToUpload.push(item.file);
      }
    }

    const stats: BulkStats = {
      total: supported.length,
      processed: preflightDuplicates,
      imported: 0,
      duplicates: preflightDuplicates,
      failures: 0,
      skippedNonCv: skippedCount,
      preflightDuplicates,
    };
    setBulkStats({ ...stats });

    const newFailures: string[] = [];
    const newFailedFilesList: File[] = [];

    for (let index = 0; index < filesToUpload.length; index += 1) {
      const current = filesToUpload[index];
      stats.processed += 1;
      setBulkProgress(
        `Traitement du fichier ${stats.processed}/${stats.total} : ${current.name} (${stats.imported} intégrés, ${stats.duplicates} doublons, ${stats.failures} échecs)`
      );
      setBulkStats({ ...stats });

      const result = await uploadSingleWithRetry(current, 3);

      if (result.ok) {
        stats.imported += 1;
      } else if (result.duplicate) {
        stats.duplicates += 1;
      } else {
        stats.failures += 1;
        newFailures.push(`${current.name} : ${result.error || "Import impossible."}`);
        newFailedFilesList.push(current);
      }
      setBulkStats({ ...stats });
    }

    setFailedDetails(newFailures);
    setFailedFiles(newFailedFilesList);

    setMessage(
      `Import du dossier terminé : ${stats.imported} CV intégré(s), ${stats.duplicates} doublon(s) ignoré(s) (dont ${stats.preflightDuplicates} détectés par empreinte sans transfert), ${stats.failures} échec(s), ${stats.skippedNonCv} fichier(s) non-CV ignoré(s). Aucun compte ni e-mail d’invitation n’a été créé par l’import en lot.`
    );

    if (newFailures.length === 0) {
      setBulkFiles([]);
      const input = document.getElementById("real-cv-folder") as HTMLInputElement | null;
      if (input) input.value = "";
    }

    setBulkBusy(false);
    setBulkProgress("");
    await load();
  }

  async function retryFailedFiles() {
    if (!failedFiles.length) return;
    await processBatch(failedFiles);
  }

  async function saveCandidateIdentity(cv: Cv) {
    if (!canInviteCandidates) {
      setMessage("La correction des coordonnées d’un CV est réservée à l’OWNER.");
      return;
    }
    const values = identityById[cv.id] || {
      name: cv.candidateName || "",
      email: cv.candidateEmail || "",
      sourceType: cv.matching?.provenance?.sourceType || "",
      sourceReference: cv.matching?.provenance?.sourceReference || "",
      sourceCollectedAt: cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) || "",
    };
    setSavingIdentityId(cv.id);
    setMessage("");
    try {
      const response = await fetch(`/api/owner/cv-intake/${encodeURIComponent(cv.id)}/identity`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateName: values.name, candidateEmail: values.email, sourceType: values.sourceType, sourceReference: values.sourceReference, sourceCollectedAt: values.sourceCollectedAt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mise à jour des coordonnées impossible.");
      setItems((current) => current.map((item) => item.id === cv.id ? { ...item, candidateName: data.candidateName, candidateEmail: data.candidateEmail } : item));
      setIdentityById((current) => ({ ...current, [cv.id]: { name: data.candidateName || "", email: data.candidateEmail || "", sourceType: data.sourceType || "", sourceReference: data.sourceReference || "", sourceCollectedAt: data.sourceCollectedAt?.slice(0, 10) || "" } }));
      setItems((current) => current.map((item) => item.id === cv.id ? { ...item, matching: { ...(item.matching || {}), provenance: { sourceType: data.sourceType, sourceReference: data.sourceReference, sourceCollectedAt: data.sourceCollectedAt } } } : item));
      setMessage(data.message || "Coordonnées enregistrées. Aucun e-mail n’a été envoyé.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Mise à jour des coordonnées impossible.");
    } finally {
      setSavingIdentityId(null);
    }
  }

  async function calculateInternalMatches(cv: Cv) {
    if (!canReprocess || cv.consentStatus !== "AUTHORIZED" || cv.status !== "ANALYSE_OK" || cv.candidateId) {
      setMessage("Le matching interne exige un CV analysé, non rattaché à un compte et une autorisation d’exploitation vérifiée.");
      return;
    }
    setMatchingBusyId(cv.id);
    setMessage("");
    try {
      const response = await fetch(`/api/owner/cv-intake/${encodeURIComponent(cv.id)}/matching`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Calcul du matching impossible.");
      setItems((current) => current.map((item) => item.id === cv.id ? {
        ...item,
        matching: {
          ...(item.matching || {}),
          internalJobMatches: data.matches || [],
          internalMatchMeta: {
            evaluatedCount: data.evaluatedCount || 0,
            potentialCount: data.potentialCount || 0,
            truncated: data.truncated === true,
            calculatedAt: data.calculatedAt,
            method: "DETERMINISTIC_INTERNAL_JOB_MATCHING",
          },
        },
      } : item));
      setMessage(data.message || `Matching terminé : ${data.potentialCount || 0} correspondance(s) potentielle(s).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Calcul du matching impossible.");
    } finally {
      setMatchingBusyId(null);
    }
  }

  async function inviteCandidate(cv: Cv, jobId: string) {
    if (!canInviteCandidates) {
      setMessage("La création de compte et l’invitation sont réservées à l’OWNER.");
      return;
    }
    if (cv.consentStatus !== "AUTHORIZED") {
      setMessage("L’autorisation d’exploitation doit être validée avant toute invitation.");
      return;
    }
    if (!cv.matching?.internalJobMatches?.some((match) => match.jobId === jobId)) {
      setMessage("Le matching sélectionné n’est plus présent dans le dossier. Recalcule-le avant l’invitation.");
      return;
    }
    if (!cv.candidateEmail?.trim()) {
      setMessage("Aucune adresse e-mail n’est associée à ce CV. Renseigne ou corrige l’adresse avant d’inviter le candidat.");
      return;
    }
    if (!window.confirm(`Envoyer une invitation personnalisée à ${cv.candidateEmail} après le matching de cette recherche ?`)) return;
    setInvitingId(cv.id);
    setMessage("");
    try {
      const res = await fetch("/api/owner/cv-intake/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intakeId: cv.id, jobId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invitation impossible.");
      setMessage(`Invitation envoyée à ${cv.candidateEmail}. Le lien est valable 7 jours.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Échec de l’envoi de l’invitation.");
    } finally {
      setInvitingId(null);
    }
  }

  async function updateConsent(cv: Cv, status: "AUTHORIZED" | "REVOKED") {
    const evidence = (consentEvidenceById[cv.id] || "").trim();
    if (evidence.length < 10) {
      setMessage("Indique une référence vérifiable de l’autorisation ou de la révocation (10 caractères minimum).");
      return;
    }
    setConsentBusyId(cv.id);
    setMessage("");
    try {
      const response = await fetch("/api/owner/cv-intake/" + encodeURIComponent(cv.id) + "/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, evidence }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Mise à jour de l’autorisation impossible.");
      setMessage(data.message || "Autorisation mise à jour.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Mise à jour de l’autorisation impossible.");
    } finally {
      setConsentBusyId(null);
    }
  }

  async function retryLocalAnalysis(cv: Cv) {
    if (!canReprocess) {
      setMessage("La réanalyse des CV est réservée à l’OWNER.");
      return;
    }
    setRetryingId(cv.id);
    setMessage("");
    try {
      const res = await fetch("/api/owner/cv-intake/reprocess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [cv.id] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Relance impossible.");
      const result = data.results?.[0];
      setMessage(
        result?.status === "ANALYSE_OK"
          ? "Analyse locale terminée. Le fichier original n'a pas été modifié."
          : result?.reason || "L'extraction locale n'a pas pu analyser ce document."
      );
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Relance impossible.");
    } finally {
      setRetryingId(null);
    }
  }

  const isCompleted = (cv: Cv) => cv.status === "ANALYSE_OK" && Boolean(cv.analyzedAt) && Boolean(cv.matching?.generatedAt) && !cv.analysis?.error;
  const activeItems = useMemo(() => items.filter((item) => !isCompleted(item)), [items]);
  const displayedItems = showCompleted ? items : activeItems;
  const visible = useMemo(() => (folder ? displayedItems.filter((item) => item.folderPath === folder) : displayedItems), [displayedItems, folder]);

  async function processSelected() {
    if (!canReprocess) {
      setMessage("La réanalyse des CV est réservée à l’OWNER.");
      return;
    }
    const ids = selectedIds.filter((id) => activeItems.some((item) => item.id === id));
    if (!ids.length) {
      setMessage("Aucun CV en attente n’est sélectionné.");
      return;
    }
    setProcessingAll(true);
    setMessage("");
    let processed = 0;
    let skippedConsent = 0;
    let failed = 0;
    try {
      for (let offset = 0; offset < ids.length; offset += 20) {
        const batch = ids.slice(offset, offset + 20);
        setBulkProgress(`Traitement automatique des CV : ${Math.min(offset + batch.length, ids.length)}/${ids.length}…`);
        const response = await fetch("/api/owner/cv-intake/reprocess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: batch }),
        });
        const data = await response.json();
        if (!response.ok) {
          failed += batch.length;
          continue;
        }
        for (const result of data.results || []) {
          if (result.status === "ANALYSE_OK" || result.status === "SKIPPED_ALREADY_ANALYZED") processed += 1;
          else if (result.status === "SKIPPED_CONSENT_PENDING") skippedConsent += 1;
          else failed += 1;
        }
      }
      setSelectedIds([]);
      setMessage(`Traitement terminé : ${processed} CV traité(s) ou déjà à jour, ${skippedConsent} en attente d’autorisation OWNER (non analysé(s)), ${failed} échec(s). Les originaux sont conservés.`);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Le traitement collectif a échoué.");
    } finally {
      setProcessingAll(false);
      setBulkProgress("");
    }
  }

  const completedCount = items.filter(isCompleted).length;
  const authorizedCount = items.filter((item) => item.consentStatus === "AUTHORIZED").length;
  const linkedCount = items.filter((item) => Boolean(item.candidateId)).length;
  const matchingCount = items.filter((item) => (item.matching?.internalJobMatches?.length || 0) > 0).length;

  return (
    <section className="mx-auto w-[min(1280px,calc(100%-40px))] py-12 md:py-20">
      <BackButton />
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">OWNER · CV réels</p>
      <h1 className="mt-3 font-serif text-4xl text-white">Registre des CV intégrés</h1>
      <p className="mt-4 max-w-4xl text-sm leading-7 text-white/50">
        L'original est conservé intégralement, identifié par empreinte SHA-256 et jamais réécrit. L'analyse enrichie, le classement et le matching sont des données dérivées et révisables.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-white/10 bg-[#111] p-4"><p className="text-[9px] uppercase tracking-wider text-white/35">CV conservés dans le registre</p><p className="mt-2 font-serif text-3xl text-white">{items.length.toLocaleString("fr-FR")}</p></div>
        <div className="border border-white/10 bg-[#111] p-4"><p className="text-[9px] uppercase tracking-wider text-white/35">Analyses terminées</p><p className="mt-2 font-serif text-3xl text-[#c7a15a]">{completedCount.toLocaleString("fr-FR")}</p></div>
        <div className="border border-white/10 bg-[#111] p-4"><p className="text-[9px] uppercase tracking-wider text-white/35">Autorisations vérifiées</p><p className="mt-2 font-serif text-3xl text-emerald-200">{authorizedCount.toLocaleString("fr-FR")}</p></div>
        <div className="border border-white/10 bg-[#111] p-4"><p className="text-[9px] uppercase tracking-wider text-white/35">Profils / matchings provisoires</p><p className="mt-2 font-serif text-3xl text-white">{linkedCount.toLocaleString("fr-FR")} / {matchingCount.toLocaleString("fr-FR")}</p></div>
      </div>
      <p className="mt-3 text-[10px] leading-5 text-white/35">Les CV finalisés sont affichés par défaut. Une analyse terminée ne vaut ni autorisation d’exploitation, ni création de compte, ni accord de contact.</p>

      <div className="mt-8 border border-white/10 bg-[#111] p-6">
        <h2 className="font-serif text-2xl text-white">Intégrer un CV réel</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="md:col-span-3">
            <label htmlFor="real-cv-file" className="mb-2 block text-[9px] uppercase tracking-[0.16em] text-white/35">Sélectionner un CV</label>
            <input
              id="real-cv-file"
              type="file"
              accept=".pdf,.doc,.docx,.jpeg,.jpg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full cursor-pointer border border-white/10 bg-[#0b0b0b] px-3 py-3 text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#c7a15a] file:px-4 file:py-2 file:text-[10px] file:uppercase file:tracking-[0.14em] file:text-[#111] hover:border-[#c7a15a] focus:outline-none"
            />
            <p className="mt-2 text-[10px] text-white/30">PDF, DOC, DOCX, JPEG/JPG · fichier réel sélectionné : {file ? file.name : "aucun"}</p>
          </div>
          <input value={candidateName} onChange={(e) => setCandidateName(e.target.value)} placeholder="Nom du candidat (facultatif)" className="border border-white/10 bg-[#0b0b0b] px-3 py-3 text-sm text-white" />
          <input value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} placeholder="Email du candidat (facultatif)" className="border border-white/10 bg-[#0b0b0b] px-3 py-3 text-sm text-white" />
          <button disabled={busy} onClick={importCv} className="border border-[#c7a15a] px-5 py-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a] disabled:opacity-40">
            {busy ? "Analyse…" : "Intégrer et analyser"}
          </button>
        </div>
        {message ? <p className="mt-4 border border-white/10 px-4 py-3 text-xs text-white/60">{message}</p> : null}
      </div>

      <div className="mt-8 border border-[#c7a15a]/40 bg-[#111] p-6">
        <h2 className="font-serif text-2xl text-white">Intégrer un dossier complet du vivier</h2>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-white/50">
          Sélectionne un dossier contenant plusieurs CV. Chaque fichier est validé par empreinte SHA-256, analysé et classé. Les doublons sont détectés sans transfert inutile et le lot continue en cas d'erreur individuelle.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
          <div>
            <label htmlFor="real-cv-folder" className="mb-2 block text-[9px] uppercase tracking-[0.16em] text-white/35">Choisir le dossier de CV</label>
            <input
              id="real-cv-folder"
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.jpg,.jpeg,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg"
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
              onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
              className="block w-full cursor-pointer border border-white/10 bg-[#0b0b0b] px-3 py-3 text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#c7a15a] file:px-4 file:py-2 file:text-[10px] file:uppercase file:tracking-[0.14em] file:text-[#111]"
            />
            <p className="mt-2 text-[10px] text-white/30">
              {bulkFiles.length ? `${bulkFiles.length} fichier(s) repéré(s) dans le dossier sélectionné.` : "PDF, DOC, DOCX, JPG/JPEG. Les autres fichiers seront ignorés."}
            </p>
          </div>
          <button
            disabled={bulkBusy || !bulkFiles.length}
            onClick={() => processBatch(bulkFiles)}
            className="border border-[#c7a15a] px-5 py-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a] disabled:opacity-40"
          >
            {bulkBusy ? "Traitement en cours…" : "Intégrer le dossier"}
          </button>
          {failedFiles.length > 0 && !bulkBusy ? (
            <button
              onClick={retryFailedFiles}
              className="border border-amber-500 bg-amber-500/10 px-5 py-3 text-[10px] uppercase tracking-[0.16em] text-amber-300 hover:bg-amber-500/20"
            >
              Relancer les {failedFiles.length} échec(s)
            </button>
          ) : null}
        </div>

        {bulkStats ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs md:grid-cols-5">
            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-center">
              <span className="block text-[9px] uppercase text-white/40">Total CV</span>
              <span className="text-base font-bold text-white">{bulkStats.total}</span>
            </div>
            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-center">
              <span className="block text-[9px] uppercase text-emerald-400">Intégrés</span>
              <span className="text-base font-bold text-emerald-400">{bulkStats.imported}</span>
            </div>
            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-center">
              <span className="block text-[9px] uppercase text-amber-400">Doublons ignorés</span>
              <span className="text-base font-bold text-amber-400">{bulkStats.duplicates}</span>
            </div>
            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-center">
              <span className="block text-[9px] uppercase text-rose-400">Échecs</span>
              <span className="text-base font-bold text-rose-400">{bulkStats.failures}</span>
            </div>
            <div className="border border-white/10 bg-[#0a0a0a] p-3 text-center">
              <span className="block text-[9px] uppercase text-white/40">Non-CV ignorés</span>
              <span className="text-base font-bold text-white/60">{bulkStats.skippedNonCv}</span>
            </div>
          </div>
        ) : null}

        {bulkProgress ? <p role="status" className="mt-4 border border-white/10 px-4 py-3 text-xs text-[#c7a15a]">{bulkProgress}</p> : null}

        {failedDetails.length > 0 ? (
          <div className="mt-4 border border-rose-500/30 bg-rose-500/5 p-4">
            <p className="text-xs font-semibold text-rose-300">Détails des échecs ({failedDetails.length}) :</p>
            <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-[11px] text-rose-200/80">
              {failedDetails.map((detail, idx) => (
                <li key={idx} className="font-mono">{detail}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {canReprocess ? (
          <>
            <button disabled={processingAll || !activeItems.length} onClick={() => setSelectedIds(activeItems.map((item) => item.id))} className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.12em] text-white/70 disabled:opacity-40">
              Sélectionner les CV en attente ({activeItems.length})
            </button>
            <button disabled={processingAll || !selectedIds.length} onClick={processSelected} className="border border-[#c7a15a] px-4 py-3 text-[10px] uppercase tracking-[0.12em] text-[#c7a15a] disabled:opacity-40">
              {processingAll ? "Traitement…" : `Traiter les CV sélectionnés (${selectedIds.length})`}
            </button>
          </>
        ) : null}
        <button disabled={processingAll} onClick={() => setShowCompleted((value) => !value)} className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.12em] text-white/70">
          {showCompleted ? "Masquer les CV finalisés" : "Afficher l’historique des CV finalisés"}
        </button>
      </div>

      <div className="mt-8 grid gap-3 md:grid-cols-[1fr_320px_auto]">
        <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} placeholder="Rechercher un CV, candidat ou dossier…" className="border border-white/10 bg-[#111] px-4 py-3 text-sm text-white outline-none" />
        <select value={folder} onChange={(e) => setFolder(e.target.value)} className="border border-white/10 bg-[#111] px-4 py-3 text-sm text-white outline-none">
          <option value="">Tous les dossiers ({displayedItems.length})</option>
          {folders.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button onClick={() => load().catch((e) => setMessage(e.message))} className="border border-white/15 px-5 py-3 text-[10px] uppercase tracking-[0.16em] text-white/60">Rechercher</button>
      </div>

      <div className="mt-8 space-y-4">
        {visible.map((cv) => (
          <article key={cv.id} className="border border-white/10 bg-[#111] p-6">
            {!isCompleted(cv) ? (
              <label className="mb-4 flex items-center gap-2 text-xs text-white/55">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(cv.id)}
                  onChange={(event) =>
                    setSelectedIds((current) =>
                      event.target.checked ? [...new Set([...current, cv.id])] : current.filter((id) => id !== cv.id)
                    )
                  }
                />{" "}
                Sélectionner pour traitement collectif
              </label>
            ) : (
              <p className="mb-4 text-[10px] uppercase tracking-[0.12em] text-emerald-300">Traitement finalisé · conservé dans l’historique</p>
            )}
            {canInviteCandidates ? (
              <div className="mt-4 border border-white/10 bg-[#0b0f14] p-4">
                <p className="text-[9px] uppercase tracking-[0.14em] text-white/40">Vérification OWNER · identité et provenance du CV</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <label className="text-[9px] uppercase tracking-[0.14em] text-white/40">Nom candidat
                    <input value={identityById[cv.id]?.name ?? cv.candidateName ?? ""} onChange={(event) => setIdentityById((current) => ({ ...current, [cv.id]: { name: event.target.value, email: current[cv.id]?.email ?? cv.candidateEmail ?? "", sourceType: current[cv.id]?.sourceType ?? cv.matching?.provenance?.sourceType ?? "", sourceReference: current[cv.id]?.sourceReference ?? cv.matching?.provenance?.sourceReference ?? "", sourceCollectedAt: current[cv.id]?.sourceCollectedAt ?? cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) ?? "" } }))} maxLength={120} className="mt-2 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white" placeholder="Nom identifié et vérifié dans le CV" />
                  </label>
                  <label className="text-[9px] uppercase tracking-[0.14em] text-white/40">Adresse e-mail candidat
                    <input type="email" value={identityById[cv.id]?.email ?? cv.candidateEmail ?? ""} onChange={(event) => setIdentityById((current) => ({ ...current, [cv.id]: { name: current[cv.id]?.name ?? cv.candidateName ?? "", email: event.target.value, sourceType: current[cv.id]?.sourceType ?? cv.matching?.provenance?.sourceType ?? "", sourceReference: current[cv.id]?.sourceReference ?? cv.matching?.provenance?.sourceReference ?? "", sourceCollectedAt: current[cv.id]?.sourceCollectedAt ?? cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) ?? "" } }))} maxLength={254} className="mt-2 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white" placeholder="Adresse e-mail vérifiée manuellement" />
                  </label>
                  <label className="text-[9px] uppercase tracking-[0.14em] text-white/40">Origine réelle du CV
                    <select value={identityById[cv.id]?.sourceType ?? cv.matching?.provenance?.sourceType ?? ""} onChange={(event) => setIdentityById((current) => ({ ...current, [cv.id]: { name: current[cv.id]?.name ?? cv.candidateName ?? "", email: current[cv.id]?.email ?? cv.candidateEmail ?? "", sourceType: event.target.value, sourceReference: current[cv.id]?.sourceReference ?? cv.matching?.provenance?.sourceReference ?? "", sourceCollectedAt: current[cv.id]?.sourceCollectedAt ?? cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) ?? "" } }))} className="mt-2 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white">
                      <option value="">Sélectionner la source</option>
                      <option value="DIRECT_CANDIDATE">Transmis directement par le candidat</option>
                      <option value="PUBLIC_PROFILE">Profil public / réseau professionnel</option>
                      <option value="REFERRAL">Recommandation</option>
                      <option value="PARTNER">Partenaire ou cabinet</option>
                      <option value="OTHER">Autre source documentée</option>
                    </select>
                  </label>
                  <label className="text-[9px] uppercase tracking-[0.14em] text-white/40">Date de collecte du CV
                    <input type="date" value={identityById[cv.id]?.sourceCollectedAt ?? cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) ?? ""} onChange={(event) => setIdentityById((current) => ({ ...current, [cv.id]: { name: current[cv.id]?.name ?? cv.candidateName ?? "", email: current[cv.id]?.email ?? cv.candidateEmail ?? "", sourceType: current[cv.id]?.sourceType ?? cv.matching?.provenance?.sourceType ?? "", sourceReference: current[cv.id]?.sourceReference ?? cv.matching?.provenance?.sourceReference ?? "", sourceCollectedAt: event.target.value } }))} className="mt-2 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white" />
                  </label>
                  <label className="md:col-span-2 text-[9px] uppercase tracking-[0.14em] text-white/40">Référence précise / URL / preuve de provenance
                    <textarea value={identityById[cv.id]?.sourceReference ?? cv.matching?.provenance?.sourceReference ?? ""} onChange={(event) => setIdentityById((current) => ({ ...current, [cv.id]: { name: current[cv.id]?.name ?? cv.candidateName ?? "", email: current[cv.id]?.email ?? cv.candidateEmail ?? "", sourceType: current[cv.id]?.sourceType ?? cv.matching?.provenance?.sourceType ?? "", sourceReference: event.target.value, sourceCollectedAt: current[cv.id]?.sourceCollectedAt ?? cv.matching?.provenance?.sourceCollectedAt?.slice(0, 10) ?? "" } }))} rows={2} maxLength={500} className="mt-2 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white" placeholder="URL publique exacte, preuve de transmission directe, référence du partenaire, etc." />
                  </label>
                </div>
                <button type="button" disabled={savingIdentityId === cv.id} onClick={() => void saveCandidateIdentity(cv)} className="mt-3 border border-[#c7a15a] px-4 py-2 text-[9px] uppercase tracking-wider text-[#c7a15a] disabled:opacity-40">{savingIdentityId === cv.id ? "Enregistrement…" : "Enregistrer l’identité et la provenance"}</button>
                <p className="mt-2 text-[10px] text-white/30">Cette saisie ne vaut pas consentement à la conservation dans le vivier et ne déclenche aucun contact.</p>
              </div>
            ) : null}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-medium text-white">{cv.name}</h2>
                  <span className="bg-emerald-500/10 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-emerald-300">Original verrouillé</span>
                  <span className="bg-white/5 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-white/50">{cv.status}</span>
                  <span className={"px-2 py-1 text-[9px] uppercase tracking-[0.12em] " + (cv.consentStatus === "AUTHORIZED" ? "bg-emerald-500/10 text-emerald-300" : cv.consentStatus === "REVOKED" ? "bg-rose-500/10 text-rose-300" : "bg-amber-500/10 text-amber-300")}>Autorisation : {cv.consentStatus || "PENDING"}</span>
                </div>
                <p className="mt-2 text-xs font-mono text-[#c7a15a]">{cv.folderPath}</p>
                <p className="mt-2 text-xs text-white/35">
                  Introduit par {cv.senderEmail} ({cv.senderRole}) · {new Date(cv.createdAt).toLocaleString("fr-FR")}
                </p>
                <p className="mt-1 text-[10px] text-white/25">SHA-256 : {cv.originalSha256}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canInviteCandidates && cv.candidateEmail && cv.consentStatus === "AUTHORIZED" && !["SENT", "ACCOUNT_ALREADY_ACTIVE"].includes(cv.invitationStatus || "") && !cv.matching?.internalJobMatches?.length ? (
                  <span className="text-[10px] text-white/35">Calcule d’abord le matching interne avant d’inviter ce candidat.</span>
                ) : null}
                {cv.invitationStatus === "SENT" ? <span className="text-xs text-emerald-300">Invitation envoyée {cv.invitationSentAt ? "le " + new Date(cv.invitationSentAt).toLocaleString("fr-FR") : ""}</span> : null}
                {cv.invitationStatus === "ACCOUNT_ALREADY_ACTIVE" ? <span className="text-xs text-white/45">Compte candidat déjà actif</span> : null}
                {canReprocess && (cv.status !== "ANALYSE_OK" || cv.analysis?.error) ? (
                  <button disabled={retryingId === cv.id} onClick={() => retryLocalAnalysis(cv)} className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.15em] text-[#c7a15a] disabled:opacity-40">
                    {retryingId === cv.id ? "Analyse locale…" : "Relancer analyse locale"}
                  </button>
                ) : null}
                <a href={`/api/owner/cv-intake/${cv.id}/original`} target="_blank" rel="noreferrer" className="border border-white/15 px-4 py-2 text-[10px] uppercase tracking-[0.15em] text-white/65">
                  Original ↗
                </a>
              </div>
            </div>

            {canManageConsent ? (
              <div className="mt-5 border border-white/10 bg-[#0b0f14] p-4">
                <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">Preuve d’autorisation / révocation</p>
                <input
                  value={consentEvidenceById[cv.id] ?? cv.consentEvidence ?? ""}
                  onChange={(event) => setConsentEvidenceById((current) => ({ ...current, [cv.id]: event.target.value }))}
                  placeholder="Référence : consentement écrit, formulaire, mandat…"
                  maxLength={500}
                  className="mt-3 w-full border border-white/10 bg-[#111] px-3 py-2 text-xs text-white outline-none"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {cv.consentStatus !== "AUTHORIZED" ? (
                    <button disabled={consentBusyId === cv.id} onClick={() => updateConsent(cv, "AUTHORIZED")} className="border border-emerald-500/50 px-3 py-2 text-[9px] uppercase tracking-[0.12em] text-emerald-300 disabled:opacity-40">
                      {consentBusyId === cv.id ? "Enregistrement…" : "Valider l’autorisation"}
                    </button>
                  ) : (
                    <button disabled={consentBusyId === cv.id} onClick={() => updateConsent(cv, "REVOKED")} className="border border-rose-500/50 px-3 py-2 text-[9px] uppercase tracking-[0.12em] text-rose-300 disabled:opacity-40">
                      {consentBusyId === cv.id ? "Enregistrement…" : "Révoquer l’autorisation"}
                    </button>
                  )}
                </div>
                {cv.consentVerifiedAt ? <p className="mt-2 text-[10px] text-white/30">Dernière vérification : {new Date(cv.consentVerifiedAt).toLocaleString("fr-FR")}</p> : null}
              </div>
            ) : null}

            {cv.analysis ? (
              <div className="mt-6 grid gap-5 lg:grid-cols-2">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Métier principal</p>
                  <p className="mt-2 text-sm text-white/80">{cv.analysis.headline || cv.analysis.primaryCategoryCode || "À préciser"}</p>
                  <p className="mt-3 text-xs leading-6 text-white/50">{cv.analysis.improvedSummary || cv.analysis.summary || "Analyse disponible sans résumé enrichi."}</p>
                  <p className="mt-3 text-xs text-white/45">Compétences : {(cv.analysis.explicitSkills || cv.analysis.skills || []).join(" · ") || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Formations / certifications</p>
                  <p className="mt-2 text-xs leading-6 text-white/60">{(cv.analysis.education || []).join(" · ") || "—"}</p>
                  <p className="mt-1 text-xs leading-6 text-white/60">{(cv.analysis.certifications || []).join(" · ") || "—"}</p>
                  <p className="mt-3 text-xs text-white/45">Langues : {(cv.analysis.languages || []).join(" · ") || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Secteurs complémentaires</p>
                  <p className="mt-2 text-xs text-white/65">{(cv.analysis.alternativeCategoryCodes || []).join(" · ") || "Aucune suggestion suffisamment étayée."}</p>
                  <p className="mt-2 text-xs text-white/40">Positionnement proposé : {(cv.analysis.suggestedPositioning || []).join(" · ") || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Matching transversal</p>
                  <p className="mt-2 text-xs text-white/65">
                    {(cv.matching?.suggestedMatches || cv.analysis.suggestedMatches || []).slice(0, 5).map((m) => `${m.title} (${m.score}/100)`).join(" · ") ||
                      "Aucune offre ouverte correspondante actuellement."}
                  </p>
                </div>
                <div className="lg:col-span-2 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-white/35">Matching des recherches internes</p>
                      <p className="mt-1 text-[10px] text-white/40">Comparaison déterministe avec les offres ouvertes de Recrutement Privé. Aucun compte n’est créé à cette étape.</p>
                    </div>
                    {canReprocess && cv.consentStatus === "AUTHORIZED" && !cv.candidateId ? (
                      <button type="button" disabled={matchingBusyId === cv.id} onClick={() => void calculateInternalMatches(cv)} className="border border-[#c7a15a] px-3 py-2 text-[9px] uppercase tracking-wider text-[#c7a15a] disabled:opacity-40">
                        {matchingBusyId === cv.id ? "Calcul…" : "Calculer les correspondances"}
                      </button>
                    ) : null}
                  </div>
                  {cv.matching?.internalMatchMeta ? <p className="mt-2 text-[10px] text-white/35">{cv.matching.internalMatchMeta.potentialCount} correspondance(s) potentielle(s) · {cv.matching.internalMatchMeta.evaluatedCount} offre(s) évaluée(s) · {new Date(cv.matching.internalMatchMeta.calculatedAt).toLocaleString("fr-FR")}{cv.matching.internalMatchMeta.truncated ? " · évaluation limitée à 500 offres" : ""}</p> : null}
                  {cv.matching?.internalJobMatches?.length ? (
                    <div className="mt-3 space-y-3">
                      {cv.matching.internalJobMatches.map((match) => (
                        <article key={match.jobId} className="border border-white/10 bg-[#0b0f14] p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="text-sm font-medium text-white">{match.title}</h3>
                              <p className="mt-1 text-xs text-white/55">{match.companyName} · {match.location}</p>
                            </div>
                            <p className="text-xl text-[#c7a15a]">{match.score}% <span className="text-[9px] text-white/35">indicatif</span></p>
                          </div>
                          <p className="mt-2 text-[10px] text-white/45">Compétences : {match.matchedSkills.join(" · ") || "Aucune confirmée"}{match.missingSkills.length ? ` · À vérifier : ${match.missingSkills.join(" · ")}` : ""}</p>
                          <ul className="mt-2 space-y-1">{match.reasons.slice(0, 4).map((reason) => <li key={reason} className="text-[10px] text-white/40">• {reason}</li>)}</ul>
                          {canInviteCandidates && cv.candidateEmail && cv.consentStatus === "AUTHORIZED" && !["SENT", "ACCOUNT_ALREADY_ACTIVE"].includes(cv.invitationStatus || "") ? (
                            <button type="button" disabled={invitingId === cv.id} onClick={() => void inviteCandidate(cv, match.jobId)} className="mt-3 border border-emerald-500/40 px-3 py-2 text-[9px] uppercase tracking-wider text-emerald-200 disabled:opacity-40">
                              {invitingId === cv.id ? "Préparation de l’invitation…" : "Créer l’accès et proposer cette recherche"}
                            </button>
                          ) : !cv.candidateEmail ? <p className="mt-3 text-[10px] text-amber-200/60">Adresse e-mail manquante : vérifie-la avant de contacter le candidat.</p> : null}
                        </article>
                      ))}
                    </div>
                  ) : <p className="mt-3 text-[10px] text-white/35">Aucune correspondance interne enregistrée. Vérifie l’autorisation puis calcule le matching.</p>}
                </div>
              </div>
            ) : (
              <p className="mt-5 text-sm text-white/40">Analyse non disponible : le CV reste conservé et classé en attente.</p>
            )}
          </article>
        ))}
        {!visible.length ? <p className="border border-white/10 p-6 text-sm text-white/40">Aucun CV dans cette vue.</p> : null}
      </div>
    </section>
  );
}

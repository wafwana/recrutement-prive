// Quarantaine antivirus (règle OWNER 26/12/2026) : rien ne doit empêcher
// le dépôt d'un CV ou d'une pièce. Si le scan est indisponible, le document
// est accepté mais mis en quarantaine : jamais téléchargeable, partagé,
// analysé ni présenté tant qu'un scan propre n'est pas prouvé. Le cron
// cv-rematch rescane automatiquement dès que le service répond.
// Aucune migration : marqueur dans les champs existants analysis/folderPath.
export const QUARANTINE_FOLDER = "CANDIDATS/QUARANTAINE_ANTIVIRUS";
export const QUARANTINE_MESSAGE =
  "CV bien reçu, contrôle de sécurité en cours. Votre compte est créé ; votre document sera activé dès la fin du contrôle antivirus.";

export function quarantineAnalysis() {
  return {
    antivirus: {
      status: "PENDING",
      label: "en attente de contrôle antivirus",
      queuedAt: new Date().toISOString(),
    },
  };
}

export function isDocumentQuarantined(doc: {
  analysis?: unknown;
  folderPath?: string | null;
}): boolean {
  if (doc.folderPath?.startsWith(QUARANTINE_FOLDER)) return true;
  const analysis = doc.analysis as { antivirus?: { status?: string } } | null;
  return analysis?.antivirus?.status === "PENDING";
}

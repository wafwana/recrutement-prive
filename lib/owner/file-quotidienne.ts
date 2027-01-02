// File prioritaire quotidienne OWNER : objectif 10 contrats par jour.
// Ines prépare automatiquement les propositions des dossiers en attente ;
// aucun envoi sans aperçu exact validé par l'OWNER.
export const OBJECTIF_CONTRATS_JOUR = 10;
export const LOT_MAX = 25;

export type FileItem = {
  id: string;
  matchCount: number;
  updatedAt: Date | string;
  salary?: string | null;
};

export function joursAttente(updatedAt: Date | string, now = new Date()): number {
  const t = new Date(updatedAt).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

/** Priorité : candidats déjà matchés d'abord, puis attente la plus longue. */
export function trierFilePrioritaire<T extends FileItem>(items: T[], now = new Date()): T[] {
  return [...items].sort((a, b) => {
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    return joursAttente(b.updatedAt, now) - joursAttente(a.updatedAt, now);
  });
}

export function lotPrioritaire<T extends FileItem>(items: T[], taille = OBJECTIF_CONTRATS_JOUR): T[] {
  return trierFilePrioritaire(items).slice(0, Math.min(taille, LOT_MAX));
}

/** Proposition Ines préparée automatiquement si le dossier attend sans traitement. */
export function propositionAutoPrete(item: FileItem, now = new Date()): boolean {
  return item.matchCount > 0 && joursAttente(item.updatedAt, now) >= 1;
}

export function resumeObjectif(dossiersAujourdhui: number, propositionsPretes: number) {
  const restant = Math.max(0, OBJECTIF_CONTRATS_JOUR - dossiersAujourdhui);
  return {
    objectif: OBJECTIF_CONTRATS_JOUR,
    dossiersAujourdhui,
    propositionsPretes,
    restant,
    message:
      restant === 0
        ? `Objectif du jour atteint : ${dossiersAujourdhui} dossier(s) lancé(s). Suivez les réponses et les contrats.`
        : `Objectif : ${OBJECTIF_CONTRATS_JOUR} contrats/jour — encore ${restant} dossier(s) à lancer aujourd'hui. Acceptez le lot prioritaire, Ines prépare les propositions, vous validez l'aperçu avant tout envoi.`,
  };
}

// Anti-stagnation : rien ne reste dans un coin à ne rien faire.
// Chaque attente a un rebond rentable nommé ; aucun envoi sans aperçu
// exact validé par l'OWNER, aucune donnée inventée.
export type StagnationCounts = {
  offresEnAttente: number; // trouvailles non décidées depuis +24 h
  dossiersSansProposition: number; // dossiers acceptés sans proposition préparée
  propositionsPretesNonEnvoyees: number; // préparées, en attente de validation OWNER
  propositionsSansReponse: number; // envoyées depuis +3 jours sans réponse
  profilsEnAttente: number; // profils sourcés non décidés depuis +24 h
  entreprisesSansProspection: number; // offres entreprise sans prospection préparée
};

export const SEUIL_ATTENTE_MS = 24 * 3600_000;
export const SEUIL_SANS_REPONSE_MS = 3 * 24 * 3600_000;

export function stagnationTotal(c: StagnationCounts): number {
  return Object.values(c).reduce((a, b) => a + b, 0);
}

/** Rebond rentable pour chaque type d'attente, avec le geste exact. */
export function rebondsStagnation(c: StagnationCounts): string[] {
  const rebonds: string[] = [];
  if (c.offresEnAttente > 0)
    rebonds.push(`${c.offresEnAttente} offre(s) en attente de décision → Ines · Trouvailles : Accepter le lot prioritaire (dossier + processus lancés) ou Refuser.`);
  if (c.dossiersSansProposition > 0)
    rebonds.push(`${c.dossiersSansProposition} dossier(s) sans proposition → ouvrir le dossier : rematching + sourcing élargi, Ines prépare la proposition anonymisée.`);
  if (c.propositionsPretesNonEnvoyees > 0)
    rebonds.push(`${c.propositionsPretesNonEnvoyees} proposition(s) prête(s) non envoyée(s) → voir l'aperçu exact et valider l'envoi, un candidat à la fois.`);
  if (c.propositionsSansReponse > 0)
    rebonds.push(`${c.propositionsSansReponse} proposition(s) sans réponse depuis 3 jours → relancer l'entreprise ou proposer le candidat suivant, puis contrat et prix si oui.`);
  if (c.profilsEnAttente > 0)
    rebonds.push(`${c.profilsEnAttente} profil(s) en attente de décision → Ines · Trouvailles : accepter par lot, matching automatique sur les offres ouvertes.`);
  if (c.entreprisesSansProspection > 0)
    rebonds.push(`${c.entreprisesSansProspection} entreprise(s) sans prospection préparée → préparer l'activité, les besoins et la prospection, aperçu validé avant tout envoi.`);
  return rebonds;
}

export function stagnationDedupeTitle(day: string): string {
  return `Anti-stagnation Ines — ${day}`;
}

export function stagnationMessage(c: StagnationCounts): string {
  return `Rien ne stagne : ${stagnationTotal(c)} attente(s) relancée(s). ${rebondsStagnation(c).join(" ")}`;
}

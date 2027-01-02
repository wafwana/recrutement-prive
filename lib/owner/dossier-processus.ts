// Dossier offre complet : statuts français, propositions préparées
// anonymisées et prochaine action toujours actionnable (aucun cul-de-sac).
export function statutOffreFr(status: string): string {
  const labels: Record<string, string> = {
    DETECTED: "trouvée par Ines, à décider",
    A_QUALIFIER: "à qualifier dans le dossier",
    QUALIFYING: "qualification en cours",
    QUALIFIED: "qualifiée, matching à lancer",
    MATCHING: "matching en cours",
    INTEGRATING: "création du dossier en cours",
    INTEGRATED_DRAFT: "dossier créé, offre en brouillon interne (non publiée)",
    CONTACTED: "entreprise contactée, en attente de réponse",
    FILLED: "poste pourvu",
    ARCHIVED: "archivée",
    REJECTED: "refusée",
  };
  return labels[status] || "en cours de traitement";
}

export type PropositionPreparee = {
  candidateId: string;
  candidateType: string;
  alias: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  etat: "A_VALIDER_OWNER";
};

export function propositionsPrepareesFromMatches(topMatches: Record<string, unknown>[]): PropositionPreparee[] {
  return topMatches.slice(0, 3).flatMap((m, i) => {
    const candidateId = typeof m.candidateId === "string" ? m.candidateId : "";
    if (!candidateId) return [];
    const score = typeof m.score === "number" ? m.score : 0;
    const skills = Array.isArray(m.matchedSkills) ? m.matchedSkills.filter((s): s is string => typeof s === "string") : [];
    const missing = Array.isArray(m.missingSkills) ? m.missingSkills.filter((s): s is string => typeof s === "string") : [];
    return [{
      candidateId,
      candidateType: typeof m.candidateType === "string" ? m.candidateType : "PLATFORM_CANDIDATE",
      alias: `Candidat anonymisé ${i + 1}${skills.length ? ` — ${skills.slice(0, 3).join(", ")}` : ""}`,
      score, matchedSkills: skills, missingSkills: missing, etat: "A_VALIDER_OWNER" as const,
    }];
  });
}

export function prochaineActionDossier(input: {
  presentations: number;
  propositionsPreparees: number;
  candidatsRapproches: number;
  suiviStatut?: string | null;
}): string {
  if (input.suiviStatut === "MAIL_ENVOYE_ATTENTE_REPONSE") return "Mail déjà envoyé : attendre la réponse, ne pas renvoyer. Si ça ne convient pas, relancer le candidat suivant.";
  if (input.presentations > 0) return "Suivre la réponse de l’entreprise ; si ça ne convient pas, proposer le candidat suivant (garantie remplacement).";
  if (input.propositionsPreparees > 0) return `Valider une des ${input.propositionsPreparees} proposition(s) anonymisée(s) préparée(s) ci-dessous, puis lancer l’envoi après aperçu. Un seul candidat à la fois, garantie remplacement.`;
  if (input.candidatsRapproches > 0) return "Choisir un candidat rapproché ci-dessous pour préparer sa proposition anonymisée.";
  return "Aucun candidat rapproché pour l’instant : relancer la recherche (rematching élargi, CVthèque et sourcing) avec les boutons ci-dessous, Ines continue de chercher et vous alerte dès qu’un profil arrive.";
}

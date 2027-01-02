// Envoi candidat anonymisé : aperçu exact, statut honnête, jamais de faux envoi.
export const PAUSE_MAIL_JUSQU_AU = "2027-01-04T00:00:00+01:00";

export type StatutEnvoi =
  | "MAIL_ENVOYE_ATTENTE_REPONSE"
  | "PRET_PAUSE_MAIL"
  | "PRET_SANS_CONTACT"
  | "PRET_CONSENTEMENT_A_VERIFIER"
  | "ECHEC_ENVOI_A_REESSAYER";

export function statutEnvoiFr(s: string): string {
  const labels: Record<string, string> = {
    MAIL_ENVOYE_ATTENTE_REPONSE: "envoyé, en attente de réponse — ne pas renvoyer",
    PRET_PAUSE_MAIL: "prêt à envoyer, pause mail jusqu'au 04/01/2027",
    PRET_SANS_CONTACT: "prêt, contact officiel de l'entreprise manquant",
    PRET_CONSENTEMENT_A_VERIFIER: "prêt, consentement du profil sourcé à vérifier avant envoi",
    ECHEC_ENVOI_A_REESSAYER: "envoi échoué, prêt à réessayer",
    A_VALIDER_OWNER: "à valider avant envoi",
  };
  return labels[s] || "en cours";
}

export function apercuEnvoiAnonymise(input: {
  offerTitle: string; companyName: string | null; alias: string; score: number;
  matchedSkills: string[]; missingSkills: string[]; destinataire: string | null;
}) {
  const objet = `Proposition candidat anonymisé — ${input.offerTitle}${input.companyName ? ` · ${input.companyName}` : ""}`;
  const corps = [
    "Bonjour,",
    "",
    `Recrutement Privé vous propose un candidat anonymisé pour le poste « ${input.offerTitle} ».`,
    `Profil : ${input.alias}. Score de rapprochement : ${input.score}/100.`,
    input.matchedSkills.length ? `Points forts : ${input.matchedSkills.slice(0, 6).join(", ")}.` : "Points forts : à détailler ensemble.",
    input.missingSkills.length ? `Points à vérifier ensemble : ${input.missingSkills.slice(0, 4).join(", ")}.` : "Aucun écart majeur relevé.",
    "",
    "L'identité du candidat reste protégée. Trois candidats anonymisés maximum, un seul choisi à la fois, garantie remplacement.",
    "Présélection : 99 € + 80 € + 70 €, plafond 249 € TTC, imputé sur les honoraires si embauche.",
    "",
    "Souhaitez-vous recevoir le dossier complet anonymisé et échanger ? Répondez simplement à ce mail.",
    "",
    "Emery — Recrutement Privé, chasseur de tête",
  ].join("\n");
  return { objet, corps, destinataire: input.destinataire };
}

export function deciderStatutEnvoi(input: {
  destinataire: string | null; candidateType: string; now?: Date;
}): { statut: StatutEnvoi; peutEnvoyerMail: boolean; geste: string } {
  if (input.candidateType === "SOURCED_CANDIDATE") {
    return { statut: "PRET_CONSENTEMENT_A_VERIFIER", peutEnvoyerMail: false, geste: "Vérifier le consentement de ce profil sourcé, puis recliquer Envoyer." };
  }
  if (!input.destinataire) {
    return { statut: "PRET_SANS_CONTACT", peutEnvoyerMail: false, geste: "Ajouter le contact officiel de l'entreprise dans sa fiche, puis recliquer Envoyer. Rien n'est inventé." };
  }
  const now = input.now ?? new Date();
  if (now.getTime() < new Date(PAUSE_MAIL_JUSQU_AU).getTime()) {
    return { statut: "PRET_PAUSE_MAIL", peutEnvoyerMail: false, geste: "Pause mail jusqu'au 04/01/2027 : le mail est prêt, recliquer Envoyer après la pause ou lever la pause pour ce dossier." };
  }
  return { statut: "MAIL_ENVOYE_ATTENTE_REPONSE", peutEnvoyerMail: true, geste: "Attendre la réponse dans Suivi des réponses." };
}

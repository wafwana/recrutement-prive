// Dossier prospect signalé par l'OWNER le 02/01/2027 : Domaine des
// Cigognes, Ennevelin 59710, RD917 — hôtel, restaurant, réceptions,
// traiteur. Contact public fourni par l'OWNER. Ancienne offre Chef de
// Partie / Second de cuisine urgente (juin 2026, à revérifier), besoin
// signalé : aide chef de cuisine. Matching candidats cuisine, proposition
// anonymisée, aperçu exact validé avant tout envoi, pause mail jusqu'au
// 04/01/2027 sauf levée explicite de l'OWNER. Rien promis.
export const CIGOGNES = {
  externalId: "owner-domaine-des-cigognes-ennevelin-aide-chef-cuisine",
  title: "Aide chef de cuisine / Chef de Partie H/F",
  companyName: "Domaine des Cigognes",
  city: "Ennevelin",
  postalCode: "59710",
  address: "RD917, Ennevelin",
  country: "France",
  activity: "Hôtel, restaurant, réceptions et traiteur",
  contactEmail: "contact@domainedescigognes.fr",
  contactPhone: "03 20 34 37 44",
  skills: ["cuisine", "chef de partie", "second de cuisine", "aide chef", "traiteur", "réceptions", "hôtellerie-restauration"],
  need: "Recherche aide chef de cuisine signalée par l'OWNER le 02/01/2027 ; ancienne offre Chef de Partie / Second de cuisine urgente de juin 2026 à revérifier avant envoi.",
  araignee: "Entreprises similaires à prospecter ensuite : hôtels-restaurants et traiteurs réceptions du Nord (Lille, Seclin, Templeuve, Orchies), même préparation activité/besoins, aucun contact inventé.",
};

export function apercuProspectionCigognes(now = new Date()) {
  const pauseMail = now < new Date("2027-01-04T00:00:00+01:00");
  return {
    destinataire: CIGOGNES.contactEmail,
    objet: "Recrutement Privé — aide chef de cuisine pour le Domaine des Cigognes (Ennevelin)",
    corps: [
      "Bonjour,",
      "",
      "Recrutement Privé, chasseur de tête, vous propose de vous présenter des candidats cuisine en profil anonymisé pour votre besoin d'aide chef de cuisine / Chef de Partie, en hôtellerie-restauration, réceptions et traiteur.",
      "Trois candidats anonymisés à la fois, un seul choisi à la fois, garantie remplacement 3 mois. Honoraires seulement en cas d'embauche, selon la formule validée ensemble.",
      "Souhaitez-vous recevoir les profils anonymisés ?",
      "",
      "Emery — Recrutement Privé, chasseur de tête",
    ].join("\n"),
    peutEnvoyer: false,
    raison: pauseMail
      ? "pause mail jusqu'au 04/01/2027 sauf levée explicite, et aperçu à valider par l'OWNER avant tout envoi"
      : "aperçu à valider par l'OWNER avant tout envoi",
  };
}

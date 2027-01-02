// Processus araignée (demande OWNER 02/01/2027) : pour chaque offre et son
// entreprise, entreprises similaires du même secteur et du même bassin,
// même intégration activité/besoins/prospection préparée. Cibles nommées
// uniquement quand sourcées (recherche du 02/01/2027 ci-dessous), aucun
// contact inventé, aucun envoi sans aperçu validé par l'OWNER, pause mail
// jusqu'au 04/01/2027. Les agences d'intérim/cabinets restent à éviter ou
// en angle partenariat selon la note de chaque offre.

export type AraigneeCible = { entreprise: string; activite: string; besoinProbable: string; source: string };

const RESTAURATION: AraigneeCible[] = [
  { entreprise: "Big Mamma (Lille)", activite: "Groupe de restauration franco-italien, établissement à Lille", besoinProbable: "Équipes salle/bar, encadrement restaurant", source: "Offre publique Big Mamma Lille publiée le 31/12/2026 (jobs.bigmammagroup.com), recherche du 02/01/2027" },
  { entreprise: "Basilic & Co (Lille)", activite: "Enseigne restauration pizzas de terroirs, restaurant centre de Lille", besoinProbable: "Responsable adjoint, encadrement salle", source: "Offre France Travail responsable adjoint Lille publiée le 30/12/2026, recherche du 02/01/2027" },
  { entreprise: "Burger King (Lille, Villeneuve-d'Ascq, Marcq-en-Barœul, Englos)", activite: "Restauration rapide, plusieurs restaurants du bassin lillois", besoinProbable: "Managers restauration rapide", source: "Recrutement France Travail Burger King Lille, managers plusieurs restaurants, recherche du 02/01/2027" },
  { entreprise: "Quick Lomme (LYAMO)", activite: "Restauration rapide burger, Lomme/Lille", besoinProbable: "Manager et assistant manager", source: "Offres France Travail Quick Lomme manager/assistant manager, recherche du 02/01/2027" },
];

const MAINTENANCE_INDUSTRIE: AraigneeCible[] = [
  { entreprise: "Groupe ADF (Dunkerque)", activite: "Maintenance et services industriels, site de Dunkerque", besoinProbable: "Techniciens maintenance industrielle, préparateurs", source: "Offres publiques technicien maintenance Dunkerque, recherche du 02/01/2027" },
  { entreprise: "Fleury Michon Innovation Culinaire (Tilloy-lez-Cambrai)", activite: "Fabrication jambon de porc, site de Cambrai", besoinProbable: "Techniciens de maintenance industrielle", source: "Offre publique technicien maintenance site Fleury Michon Cambrai, recherche du 02/01/2027" },
  { entreprise: "Airflux (Lille)", activite: "Utilités industrielles : air comprimé, vide, azote, eau glacée ; siège Lille, 250 collaborateurs dont 80 techniciens", besoinProbable: "Techniciens SAV itinérants Nord-Pas-de-Calais", source: "Offre Hellowork technicien SAV Airflux publiée le 28/12/2026, recherche du 02/01/2027" },
  { entreprise: "Aluminium Dunkerque (Loon-Plage)", activite: "Aluminium, maintenance services généraux", besoinProbable: "Préparateurs et techniciens maintenance", source: "Offres publiques préparateur maintenance Aluminium Dunkerque, recherche du 02/01/2027" },
];

const IMMOBILIER: AraigneeCible[] = [
  { entreprise: "SAFTI", activite: "Réseau de mandataires immobiliers indépendants, plus de 6 000 conseillers annoncés", besoinProbable: "Conseillers indépendants, angle partenariat/apporteur", source: "Comparatifs réseaux mandataires consultés le 02/01/2027" },
  { entreprise: "Capifrance", activite: "Réseau national de conseillers immobiliers indépendants depuis 2002", besoinProbable: "Conseillers indépendants, angle partenariat/apporteur", source: "Comparatifs réseaux mandataires consultés le 02/01/2027" },
  { entreprise: "BSK Immobilier", activite: "Réseau de mandataires immobiliers, parmi les trois plus grands avec iad et SAFTI", besoinProbable: "Conseillers indépendants, angle partenariat/apporteur", source: "Comparatifs réseaux mandataires consultés le 02/01/2027" },
  { entreprise: "megAgence", activite: "Réseau national de consultants immobiliers indépendants", besoinProbable: "Consultants indépendants, angle partenariat/apporteur", source: "Comparatifs réseaux mandataires consultés le 02/01/2027" },
];

const SANTE: AraigneeCible[] = [
  { entreprise: "Clinique privée du Valenciennois, service SMR polyvalent (non nommée)", activite: "Soins médicaux et de réadaptation, Valenciennes", besoinProbable: "Médecins généralistes remplaçants SMR", source: "Offre Hellowork publiée le 28/12/2026, recherche du 02/01/2027" },
  { entreprise: "Centre Hélène Borel (Raimbeaucourt)", activite: "Foyer d'accueil médicalisé", besoinProbable: "Médecin généraliste CDI temps partiel", source: "Offre France Travail médecin généraliste Raimbeaucourt, recherche du 02/01/2027" },
];

export function araigneePourOffre(input: { title: string; companyName: string; skills: string[]; description: string }) {
  const hay = `${input.title} ${input.companyName} ${input.skills.join(" ")} ${input.description}`.toLowerCase();
  let cibles: AraigneeCible[] = [];
  if (/restaurant|restauration|brasserie|fast-food|salle|cuisine/.test(hay)) cibles = RESTAURATION;
  else if (/immobilier|conseiller immobilier|gestion locative/.test(hay)) cibles = IMMOBILIER;
  else if (/médecin|gynécologue|santé|had|médical/.test(hay)) cibles = SANTE;
  else if (/maintenance|soud|soudeur|cvc|industri|fabrication|production|technicien/.test(hay)) cibles = MAINTENANCE_INDUSTRIE;
  return {
    principe: "Même secteur, même bassin : filiales, enseignes sœurs, sous-traitants, fournisseurs et PME du bassin, chacune avec dossier activité/besoins/prospection préparée comme l'entreprise de l'offre.",
    ciblesSourcees: cibles.filter((c) => !input.companyName.toLowerCase().includes(c.entreprise.split(" (")[0].toLowerCase())),
    regles: "Aucun contact inventé, sourcing vérifié avant tout contact, aucun envoi sans aperçu validé par l'OWNER, pause mail jusqu'au 04/01/2027, agences d'intérim France à éviter en prospection directe.",
  };
}

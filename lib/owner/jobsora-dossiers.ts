// Dossiers Jobsora transmis par l'OWNER le 27/12/2026 (alertes des 26 et
// 27 décembre 2026, fichier Dossiers_Jobsora_PDF.pdf) : offres triées à
// traiter sur la banderole Alertes Ines / Trouvailles à valider.
// Provenance Jobsora conservée, rien inventé : dates limites inconnues =
// null, contacts non vérifiés jamais repris, pause mail jusqu'au
// 04/01/2027 et validation OWNER avant tout envoi, rien promis.
// Déduplication : source + externalId stable (unique en base), réimport
// idempotent, une offre déjà décidée n'est jamais rouverte.

export const JOBSORA_SOURCE = "JOBSORA";
export const JOBSORA_MAIL_PAUSE_UNTIL = "2027-01-04";

export type JobsoraOffer = {
  externalId: string;
  title: string;
  companyName: string;
  city: string;
  country: string;
  categoryCode: string | null;
  subCategoryCode: string | null;
  skills: string[];
  publishedAt: string;
  description: string;
  dossier: string;
  note: string;
};

export const JOBSORA_OFFERS: JobsoraOffer[] = [
  {
    externalId: "jobsora-20261225-heineken-anzin-stage-ingenieur-qualite",
    title: "Stage Ingénieur Qualité H/F",
    companyName: "HEINEKEN ENTREPRISE",
    city: "Anzin",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["qualité agroalimentaire", "qualité brassicole", "process de production"],
    publishedAt: "2026-12-21",
    description:
      "Stage ingénieur qualité sur le site brassicole d'Anzin (59410), Hauts-de-France. Publiée il y a 4 jours au 25/12/2026 selon l'alerte Jobsora du 25/12/2026 à 22:20 ; canal officiel careers.theheinekencompany.com. Date limite à vérifier. Prospect entreprise nouveau, jamais contacté ; service RH à identifier, aucun e-mail vérifié, aucune adresse inventée.",
    dossier: "Heineken Entreprise, Anzin — agroalimentaire / boissons, brassicole",
    note: "Pôle 1 en avant, pôles 2, 3 et 4 mentionnés ; mail après le 04/01/2027, liste validée par l'OWNER.",
  },
  {
    externalId: "jobsora-20261225-heineken-anzin-stage-ingenieur-process-cave-cdf",
    title: "Stage Ingénieur Process Cave/CDF H/F",
    companyName: "HEINEKEN ENTREPRISE",
    city: "Anzin",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["process cave", "conditionnement", "process de production brassicole"],
    publishedAt: "2026-12-25",
    description:
      "Stage ingénieur process cave/conditionnement sur le site brassicole d'Anzin (59410), Hauts-de-France. Alerte Jobsora du 25/12/2026 à 22:20 ; canal officiel careers.theheinekencompany.com. Date limite à vérifier. Même prospect que le stage qualité : un seul dossier entreprise, aucun envoi séparé.",
    dossier: "Heineken Entreprise, Anzin — agroalimentaire / boissons, brassicole",
    note: "Regroupé avec le stage qualité Heineken ; mail après le 04/01/2027, liste validée par l'OWNER.",
  },
  {
    externalId: "jobsora-20261225-sncf-lille-operateur-energie-electrique",
    title: "Opérateur ou Opératrice Énergie Électrique",
    companyName: "SNCF",
    city: "Lille",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["énergie électrique", "exploitation ferroviaire", "sécurité ferroviaire"],
    publishedAt: "2026-12-25",
    description:
      "Opérateur énergie électrique, périmètre Lille, Hauts-de-France. Alerte Jobsora du 25/12/2026, répétée le 26/12/2026 (déjà traitée, pas de doublon) ; canal officiel emploi.sncf.com. Type de contrat et date limite à vérifier ; entité exacte du périmètre lillois à identifier, aucun e-mail vérifié pour ce périmètre.",
    dossier: "SNCF, Lille — transport / ferroviaire, énergie électrique",
    note: "Pôle 1 en avant, pôles 2, 3 et 4 mentionnés ; mail après le 04/01/2027, liste validée par l'OWNER.",
  },
  {
    externalId: "jobsora-20261226-rubix-avelin-ingenieur-affaires-robinetterie",
    title: "Ingénieur d'Affaires Robinetterie Industrielle H/F — CDI",
    companyName: "Rubix France",
    city: "Avelin",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["robinetterie industrielle", "ingénierie d'affaires", "accompagnement technique des industriels"],
    publishedAt: "2026-12-13",
    description:
      "Ingénieur d'affaires robinetterie industrielle, CDI, Avelin (59), itinérance 80, 02, 60. Publiée il y a 13 jours au 26/12/2026 ; alerte Jobsora du 26/12/2026 à 22:20 ; canal officiel site emploi Rubix. Site Delta P, centre d'expertise robinetterie industrielle ; siège Lyon à traiter séparément. Date limite à vérifier, aucun e-mail vérifié.",
    dossier: "Rubix France, Avelin — distribution industrielle, robinetterie",
    note: "Pôle 1 en avant, pôles 2, 3 et 4 mentionnés ; mail après le 04/01/2027, liste validée par l'OWNER.",
  },
  {
    externalId: "jobsora-20261226-apei-valenciennois-saint-amand-infirmier",
    title: "Infirmier.ière H/F",
    companyName: "APEI du Valenciennois",
    city: "Saint-Amand-les-Eaux",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["soins infirmiers", "établissement médico-social", "handicap"],
    publishedAt: "2026-12-26",
    description:
      "Infirmier/infirmière, Saint-Amand-les-Eaux, Valenciennois, Hauts-de-France. Publiée à l'instant au 26/12/2026 ; alerte Jobsora du 26/12/2026 à 22:20. Besoin infirmier EAM Ferme Thérapeutique déjà fiché le 24/12/2026 : regroupement obligatoire, un seul prospect groupe mentionnant les deux besoins, aucun envoi séparé. Type de contrat et date limite à vérifier. Canal RH relevé le 24/12/2026, conservé dans le dossier source, jamais affiché ici.",
    dossier: "APEI du Valenciennois, Saint-Amand-les-Eaux — santé / médico-social",
    note: "Pôle 1 uniquement ; mail unique après le 04/01/2027, liste validée par l'OWNER.",
  },
  {
    externalId: "jobsora-20261226-armee-air-espace-lille-operateur-reseau",
    title: "Opérateur Réseau H/F",
    companyName: "Armée de l'Air et de l'Espace",
    city: "Lille",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["réseaux", "systèmes d'information et de communication"],
    publishedAt: "2026-12-26",
    description:
      "Opérateur réseau, Lille, Hauts-de-France. Publiée à l'instant au 26/12/2026 ; alerte Jobsora du 26/12/2026 à 22:20 ; canal officiel devenir-aviateur.gouv.fr, recrutement institutionnel via CIRFA. Institution publique : prospection à valider par l'OWNER sur le principe avant tout contact, aucun brouillon préparé. Type de contrat et date limite à vérifier.",
    dossier: "Armée de l'Air et de l'Espace, Lille — défense / institution publique, à valider",
    note: "Décision OWNER sur le principe de prospecter une institution militaire ; aucun contact sans son accord.",
  },
];

/** Validité : offres récentes des alertes 25-26/12/2026, aucune date limite
 *  connue dépassée ; une offre dont la publication serait antérieure de plus
 *  de 90 jours à l'import est écartée (fail-closed dates). */
export function jobsoraOfferStillValid(offer: JobsoraOffer, now = new Date()): boolean {
  const published = new Date(`${offer.publishedAt}T00:00:00.000Z`);
  if (Number.isNaN(published.getTime())) return false;
  const ageMs = now.getTime() - published.getTime();
  return ageMs >= -86_400_000 && ageMs <= 90 * 86_400_000;
}

export function jobsoraRawData(offer: JobsoraOffer) {
  return {
    provenance: "Jobsora — alertes des 26 et 27 décembre 2026, fichier Dossiers_Jobsora_PDF.pdf transmis par l'OWNER",
    dossier: offer.dossier,
    note: offer.note,
    mailPauseUntil: JOBSORA_MAIL_PAUSE_UNTIL,
    ownerValidationBeforeAnySend: true,
    nothingPromised: true,
    automaticContact: false,
    responsableOwner: { label: "Emery — OWNER" },
  };
}

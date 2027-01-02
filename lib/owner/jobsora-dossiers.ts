// Dossiers Jobsora transmis par l'OWNER (alertes des 26 et 27/12/2026,
// puis fiches 34-47 du fichier du 02/01/2027 ; chaque offre porte son
// dossier prospect entreprise, activité/besoins sourcés, aucun contact
// inventé, aucun envoi sans aperçu validé). Alertes des 26 et
// 27 décembre 2026, fichier Dossiers_Jobsora_PDF.pdf) : offres triées à
// traiter sur la banderole Alertes Ines / Trouvailles à valider.
// Provenance Jobsora conservée, rien inventé : dates limites inconnues =
// null, contacts non vérifiés jamais repris, pause mail jusqu'au
// 04/01/2027 et validation OWNER avant tout envoi, rien promis.
// Déduplication : source + externalId stable (unique en base), réimport
// idempotent, une offre déjà décidée n'est jamais rouverte.

import { araigneePourOffre } from "./araignee-secteurs";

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
  {
    externalId: "jobsora-20261229-manpower-caudry-soudeur-semi-automatique",
    title: "Soudeur semi-automatique (H/F)",
    companyName: "Manpower (client industriel non nommé)",
    city: "Caudry",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["soudure semi-automatique", "métallurgie"],
    publishedAt: "2026-12-25",
    description:
      "Alerte Jobsora du 28/12/2026, publiée il y a 3 jours à cette date. Agence Manpower Caudry, client industriel non nommé. Aucun contact automatique.",
    dossier: "Manpower — Caudry",
    note: "Agence intérim France : prospection à éviter (règle OWNER 29/12), fiche conservée, aucun envoi sans décision contraire.",
  },
  {
    externalId: "jobsora-20261229-appel-medical-denain-medecin-generaliste",
    title: "Médecin généraliste temps partiel ou temps plein (H/F)",
    companyName: "Appel Médical (établissement non nommé)",
    city: "Denain",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["médecine générale", "gériatrie"],
    publishedAt: "2026-12-21",
    description:
      "Alerte Jobsora du 28/12/2026, publiée il y a 7 jours, dès 48 €/heure. Établissement médical de Denain non nommé. Aucun contact automatique.",
    dossier: "Appel Médical — Denain",
    note: "Agence santé/intérim France : prospection à éviter (règle OWNER 29/12), aucun envoi sans décision contraire.",
  },
  {
    externalId: "jobsora-20261229-appel-medical-denain-medecin-service-medecine",
    title: "Médecin généraliste service Médecine, CDI temps plein (H/F)",
    companyName: "Appel Médical (établissement non nommé)",
    city: "Denain",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["médecine générale", "médecine polyvalente"],
    publishedAt: "2026-12-21",
    description:
      "Alerte Jobsora du 28/12/2026, publiée il y a 7 jours, CDI temps plein. Établissement médical de Denain non nommé. Aucun contact automatique.",
    dossier: "Appel Médical — Denain (CDI)",
    note: "Agence santé/intérim France : prospection à éviter (règle OWNER 29/12), aucun envoi sans décision contraire.",
  },
  {
    externalId: "jobsora-20261229-1pact-wasquehal-operateur-production-textile",
    title: "Opérateur de production textile H/F",
    companyName: "1PACT Hauts-de-France",
    city: "Wasquehal",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["production textile", "opérateur production"],
    publishedAt: "2026-12-01",
    description:
      "Alerte Jobsora du 28/12/2026, publiée il y a 27 jours : revérifier toujours ouverte avant tout contact. Nature exacte de la structure à confirmer. Aucun contact automatique.",
    dossier: "1PACT Hauts-de-France — Wasquehal",
    note: "Prospect entreprise : production textile, besoin opérateur ; structure à confirmer, aucun contact publié, aperçu à valider, mail après le 04/01/2027, rien promis.",
  },
  {
    externalId: "jobsora-20261230-iad-saint-amand-conseiller-immobilier",
    title: "Conseiller Immobilier Indépendant H/F",
    companyName: "IAD",
    city: "Saint-Amand-les-Eaux",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["prospection immobilière", "accompagnement vendeurs acquéreurs"],
    publishedAt: "2026-12-29",
    description:
      "Alerte Jobsora du 29/12/2026, publiée à l'instant. Réseau de conseillers indépendants, pas un poste salarié classique. Aucun contact automatique.",
    dossier: "IAD — Saint-Amand-les-Eaux",
    note: "Réseau indépendants : angle partenariat/apporteur à valider par l'OWNER, pas de prospection directe sans accord, aucun contact inventé.",
  },
  {
    externalId: "jobsora-20261230-iad-anzin-conseiller-immobilier",
    title: "Conseiller Immobilier Indépendant H/F",
    companyName: "IAD",
    city: "Anzin",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["prospection immobilière", "accompagnement vendeurs acquéreurs"],
    publishedAt: "2026-12-29",
    description:
      "Alerte Jobsora du 29/12/2026, même poste qu'à Saint-Amand-les-Eaux. Conseiller indépendant, pas un poste salarié classique. Aucun contact automatique.",
    dossier: "IAD — Anzin",
    note: "Réseau indépendants : angle partenariat/apporteur à valider par l'OWNER, pas de prospection directe sans accord, aucun contact inventé.",
  },
  {
    externalId: "jobsora-20261230-talent-commun-aniche-responsable-technique-projets",
    title: "Responsable Technique & Projets Industriels",
    companyName: "Talent Commun (client non nommé)",
    city: "Aniche",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["technique industrielle", "projets industriels", "cadre"],
    publishedAt: "2026-12-26",
    description:
      "Alerte Jobsora du 29/12/2026, publiée il y a 3 jours, 70 000 à 80 000 €/an. Cabinet cadres/managers, client industriel non nommé, secteur Douai/Valenciennes/Cambrai. Aucun contact automatique.",
    dossier: "Talent Commun — Aniche",
    note: "Cabinet de recrutement : angle partenariat/apporteur à valider par l'OWNER, aucune adresse inventée, aucun envoi sans aperçu validé.",
  },
  {
    externalId: "jobsora-56444413872-cvlibrary-valenciennes-soudeur",
    title: "Soudeur (H/F)",
    companyName: "Employeur non nommé (diffuseur CV-Library)",
    city: "Valenciennes",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["soudure"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56444413872. Diffuseur, employeur non nommé. Aucun contact automatique.",
    dossier: "Employeur non nommé — Valenciennes",
    note: "Classée sans prospect : employeur inconnu, aucune prospection à partir de cette alerte.",
  },
  {
    externalId: "jobsora-56444412657-cvlibrary-caudry-soudeur-semi-automatique",
    title: "Soudeur semi-automatique (H/F)",
    companyName: "Employeur non nommé (diffuseur CV-Library)",
    city: "Caudry",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["soudure semi-automatique"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56444412657. Diffuseur, employeur non nommé. Aucun contact automatique.",
    dossier: "Employeur non nommé — Caudry",
    note: "Classée sans prospect : employeur inconnu, aucune prospection à partir de cette alerte.",
  },
  {
    externalId: "jobsora-56444413864-cvlibrary-saint-amand-soudeur-tig",
    title: "Soudeur TIG inox (H/F)",
    companyName: "Employeur non nommé (diffuseur CV-Library)",
    city: "Saint-Amand-les-Eaux",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["soudure TIG", "inox"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56444413864. Diffuseur, employeur non nommé. Aucun contact automatique.",
    dossier: "Employeur non nommé — Saint-Amand-les-Eaux",
    note: "Classée sans prospect : employeur inconnu, aucune prospection à partir de cette alerte.",
  },
  {
    externalId: "jobsora-56432839210-partnaire-marly-stage-maintenance",
    title: "Stage Technicien de Maintenance",
    companyName: "Partnaire",
    city: "Marly",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["maintenance", "stage technicien"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56432839210. Aucun contact automatique.",
    dossier: "Partnaire — Marly",
    note: "Agence intérim France : prospection à éviter (règle OWNER 29/12), fiche conservée sans contact.",
  },
  {
    externalId: "jobsora-56432836089-partnaire-raismes-stage-maintenance",
    title: "Stage Technicien de Maintenance",
    companyName: "Partnaire",
    city: "Raismes",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["maintenance", "stage technicien"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56432836089, même stage qu'à Marly. Aucun contact automatique.",
    dossier: "Partnaire — Raismes",
    note: "Agence intérim France : prospection à éviter (règle OWNER 29/12), fiche conservée sans contact.",
  },
  {
    externalId: "jobsora-56444207006-randstad-inhouse-saint-amand-agent-fabrication",
    title: "Agent de Fabrication (F/H)",
    companyName: "Client non nommé (Randstad Inhouse)",
    city: "Saint-Amand-les-Eaux",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["fabrication", "production"],
    publishedAt: "2026-12-30",
    description:
      "Alerte Jobsora du 30/12/2026, référence offre-56444207006. Étiquette Randstad Inhouse, entreprise cliente non nommée. Aucun contact automatique.",
    dossier: "Client non nommé — Saint-Amand-les-Eaux",
    note: "Agence intérim France : prospection à éviter (règle OWNER 29/12), classée sans contact, aucun doublon.",
  },
  {
    externalId: "jobsora-20270101-migen-raismes-technicien-maintenance-industrielle",
    title: "Technicien de maintenance industrielle F/H",
    companyName: "Migen Service",
    city: "Raismes",
    country: "France",
    categoryCode: null,
    subCategoryCode: null,
    skills: ["maintenance industrielle", "électromécanique", "automatisme"],
    publishedAt: "2026-12-02",
    description:
      "Flux Jobsora du 31/12/2026, offre Teamtailor publiée le 02/12/2026, 2 500 à 3 250 € brut/mois. Prestation maintenance industrielle créée en 2021, siège Écully, recrutement continu, interventions clients industriels partout en France. Aucun contact automatique.",
    dossier: "Migen Service — Raismes",
    note: "Prospect entreprise : maintenance industrielle, recrutement continu techniciens ; contact public vérifié dans le fichier OWNER, non repris ici ; brouillon à valider, envoi après le 04/01/2027, rien promis.",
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
    provenance: "Jobsora — Dossiers_Jobsora_PDF.pdf et offres-emploi-conservees-2-janvier-2027.pdf transmis par l'OWNER",
    entrepriseProspect: { companyName: offer.companyName, dossier: offer.dossier, activiteEtBesoins: offer.description, noteProspection: offer.note, contactPolicy: "Aucun contact inventé, aucun envoi sans aperçu validé par l'OWNER, pause mail jusqu'au 04/01/2027", araignee: araigneePourOffre(offer) },
    dossier: offer.dossier,
    note: offer.note,
    mailPauseUntil: JOBSORA_MAIL_PAUSE_UNTIL,
    ownerValidationBeforeAnySend: true,
    nothingPromised: true,
    automaticContact: false,
    responsableOwner: { label: "Emery — OWNER" },
  };
}

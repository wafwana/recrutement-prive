/**
 * Cross-cutting specialty for experienced and retired-active talent.
 *
 * This is deliberately NOT a new age-based candidate category or a duplicate
 * JobCategory tree. It layers on top of RP_TAXONOMY and existing sourcing.
 * A track is only selected from an explicit candidate/OWNER declaration;
 * age is never inferred from a CV, name, photo, date of birth or career length.
 */
export type SeniorTalentTrack = "EXPERIENCED_ACTIVE" | "RETIRED_ACTIVE";
export type SeniorTalentTrackFilter = SeniorTalentTrack | "BOTH";

export type SeniorTalentSpecialty = {
  code: string;
  label: string;
  description: string;
  sectorCodes: readonly string[];
  professionCodes: readonly string[];
  searchTerms: readonly string[];
};

export const SENIOR_TALENT_TRACKS: readonly {
  code: SeniorTalentTrack;
  label: string;
  description: string;
}[] = [
  {
    code: "EXPERIENCED_ACTIVE",
    label: "Professionnels expérimentés en activité ou en transition",
    description: "Professionnels souhaitant poursuivre ou faire évoluer leur activité, en emploi ou en recherche.",
  },
  {
    code: "RETIRED_ACTIVE",
    label: "Retraités actifs",
    description: "Professionnels retraités qui déclarent souhaiter exercer une mission, conseiller ou transmettre.",
  },
];

export const SENIOR_TALENT_SPECIALTIES: readonly SeniorTalentSpecialty[] = [
  {
    code: "EXECUTIVE_LEADERSHIP",
    label: "Direction et gouvernance",
    description: "Direction générale, direction fonctionnelle, gouvernance et pilotage stratégique.",
    sectorCodes: ["DIRECTION_EXECUTIVE", "COMMERCE", "FINANCE", "RH", "IT", "INDUSTRIE"],
    professionCodes: ["DIRECTION_GENERALE", "DIRECTION_FINANCIERE", "DIRECTION_RH", "DIRECTION_COMMERCIALE_EXEC", "DIRECTION_OPERATIONS", "DIRECTION_TECH"],
    searchTerms: ["dirigeant", "directeur général", "directrice générale", "directeur de filiale", "membre comité de direction", "executive leadership"],
  },
  {
    code: "INTERIM_MANAGEMENT",
    label: "Management de transition",
    description: "Direction de transition, redressement, transformation et conduite de projets stratégiques.",
    sectorCodes: ["DIRECTION_EXECUTIVE", "SERVICES", "INDUSTRIE", "FINANCE", "RH", "IT"],
    professionCodes: ["DIRECTION_GENERALE", "DIRECTION_OPERATIONS", "TRANSFORMATION", "DIRECTION_FINANCIERE", "DIRECTION_RH", "DIRECTION_TECH"],
    searchTerms: ["manager de transition", "management de transition", "directeur de transition", "transformation", "restructuration", "interim executive"],
  },
  {
    code: "RARE_EXPERTISE",
    label: "Expertises et savoir-faire rares",
    description: "Expertise technique, réglementaire, industrielle, financière ou sectorielle difficile à remplacer.",
    sectorCodes: ["INDUSTRIE", "INGENIERIE", "IT", "FINANCE", "JURIDIQUE", "SANTE", "ENERGIE_ENVIRONNEMENT"],
    professionCodes: ["MAINTENANCE", "QUALITE", "METHODES_INDUSTRIELLES", "INGENIERIE_PROCESS", "CYBERSECURITE", "AUDIT", "RISQUE_CONFORMITE", "CONFORMITE"],
    searchTerms: ["expert senior", "expert métier", "expert technique", "expert réglementaire", "référent technique", "subject matter expert"],
  },
  {
    code: "MENTORING_TRANSMISSION",
    label: "Mentorat, tutorat et transmission",
    description: "Transmission des compétences, accompagnement de relève, tutorat et formation professionnelle.",
    sectorCodes: ["EDUCATION", "RH", "INDUSTRIE", "INGENIERIE", "SERVICES"],
    professionCodes: ["FORMATION", "FORMATION_PRO", "FORMATEUR_TECHNIQUE", "FORMATEUR_APPRENTISSAGE", "PEDAGOGIE", "ENSEIGNANT_ADULTES"],
    searchTerms: ["mentor", "mentorat", "tuteur", "tutrice", "transmission des savoir-faire", "formateur senior", "accompagnement de relève"],
  },
  {
    code: "INDEPENDENT_ADVISORY",
    label: "Conseil et expertise indépendante",
    description: "Conseil indépendant, expertise ponctuelle, audit, accompagnement et missions spécialisées.",
    sectorCodes: ["SERVICES", "FINANCE", "JURIDIQUE", "IT", "INDUSTRIE", "COMMERCE"],
    professionCodes: ["CONSEIL", "AUDIT", "DROIT_AFFAIRES", "CONTROLE_DE_GESTION", "TRANSFORMATION", "BUSINESS_DEV"],
    searchTerms: ["consultant indépendant", "conseil stratégique", "expert indépendant", "consultant senior", "audit", "mission de conseil"],
  },
  {
    code: "EXPERIENCED_OPERATIONS",
    label: "Métiers opérationnels expérimentés",
    description: "Métiers opérationnels où la maîtrise du terrain, la sécurité, la qualité et l'expérience sont déterminantes.",
    sectorCodes: ["INDUSTRIE", "LOGISTIQUE", "BTP", "TRANSPORT_MOBILITE", "AGROALIMENTAIRE", "HOTELLERIE_TOURISME"],
    professionCodes: ["PRODUCTION", "MAINTENANCE", "QUALITE", "LOGISTIQUE_TRANSPORT", "CONDUITE_TRAVAUX", "FERROVIAIRE"],
    searchTerms: ["expert terrain", "référent opérationnel", "chef d'équipe expérimenté", "responsable exploitation", "technicien expert"],
  },
] as const;

export function getSeniorTalentSpecialtiesForProfession(professionCode: string) {
  return SENIOR_TALENT_SPECIALTIES.filter((specialty) =>
    specialty.professionCodes.includes(professionCode),
  );
}

export function buildSeniorTalentSearchTerms(input: {
  specialtyCodes: readonly string[];
  track: SeniorTalentTrackFilter;
}) {
  const selected = SENIOR_TALENT_SPECIALTIES.filter((item) =>
    input.specialtyCodes.includes(item.code),
  );
  const trackTerms = input.track === "BOTH"
    ? ["professionnel expérimenté", "retraité actif", "mission ponctuelle", "temps partiel", "conseil", "transmission"]
    : input.track === "RETIRED_ACTIVE"
      ? ["retraité actif", "mission ponctuelle", "temps partiel", "conseil", "transmission"]
      : ["professionnel expérimenté", "cadre expérimenté", "expert métier", "management de transition"];
  return [...new Set([...selected.flatMap((item) => item.searchTerms), ...trackTerms])];
}

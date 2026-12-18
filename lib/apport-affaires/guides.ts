// Guides utilisateur Pôle 4 (OWNER, apporteur, entreprise) et critères de
// validation du cahier des charges v2.0. Contenu statique, aucune donnée
// personnelle, aucun tarif ni taux : les conditions sont contractualisées
// avant chaque opération.

export type GuideAudience = "OWNER" | "APPORTEUR" | "ENTREPRISE";

export type GuideStep = { title: string; detail: string };
export type Pole4Guide = {
  audience: GuideAudience;
  title: string;
  intro: string;
  steps: GuideStep[];
  guardrails: string[];
};

export const POLE4_GUIDES: Record<GuideAudience, Pole4Guide> = {
  OWNER: {
    audience: "OWNER",
    title: "Guide OWNER — piloter le Pôle 4 au quotidien",
    intro:
      "Vous êtes l'apporteur principal et le pilote central : vos affaires personnelles sont distinguées de celles des apporteurs externes, et aucune mise en relation ne part sans votre validation.",
    steps: [
      { title: "1. Commencer par les actions du jour", detail: "Relances en retard, dossiers à qualifier, commissions à arbitrer et apporteurs à valider sont regroupés en tête du cockpit." },
      { title: "2. Créer et qualifier vos opportunités", detail: "Besoin ou offre, domaine A à G, provenance, potentiel avec sa base (constaté, déclaré, estimé, objectif). Le cycle avance étape par étape, sans saut." },
      { title: "3. Alimenter le réseau sans doublons", detail: "Sourcing gouverné et passerelle registre Pôle 1 : provenance obligatoire, statut non vérifié par défaut, aucune coordonnée inventée ni importée." },
      { title: "4. Valider le matching expliqué", detail: "Chaque rapprochement affiche score, raisons et écarts. Vous validez ou refusez avant tout contact ; la contrepartie reste anonymisée jusqu'à votre décision." },
      { title: "5. Suivre négociations, contrats et finance", detail: "Commissions sans taux par défaut, facturation adaptée apporteur par passerelle Pôle 1, paiements carte, SEPA ou virement, comptabilité distinguée par domaine." },
      { title: "6. Lire la rentabilité", detail: "Prévisionnel, contractuel, facturé, encaissé et reversé restent séparés, par domaine et par pays, avec la carte mondiale d'implantation." },
    ],
    guardrails: [
      "Cockpit strictement OWNER : un ADMIN n'y accède pas et ne peut pas modifier vos droits.",
      "Opérations réglementées (investissement, cession) confiées aux professionnels habilités.",
      "Chaque transition, arbitrage et lecture sensible est journalisé.",
    ],
  },
  APPORTEUR: {
    audience: "APPORTEUR",
    title: "Guide apporteur — déclarer et suivre vos affaires",
    intro:
      "Votre espace est cloisonné : vous ne voyez que vos dossiers, vos commissions et vos paiements, jamais les affaires personnelles de l'OWNER ni celles des autres apporteurs.",
    steps: [
      { title: "1. Demander votre profil apporteur", detail: "Présentez votre activité, vos secteurs et vos zones. Le profil est un complément de votre compte existant, sans nouveau rôle." },
      { title: "2. Attendre la validation OWNER", detail: "La déclaration d'opportunités s'ouvre après validation. En cas de suspension, vos dossiers restent consultables selon la décision de l'OWNER." },
      { title: "3. Déclarer une opportunité", detail: "Besoin ou offre, domaine A à G, entreprise concernée, provenance. N'indiquez que des informations que vous êtes autorisé à transmettre." },
      { title: "4. Suivre l'avancement", detail: "Qualification, matching, proposition, négociation, contrat, réalisation, facturation, paiement : chaque étape est visible sur vos seuls dossiers." },
      { title: "5. Suivre vos rémunérations", detail: "Commissions prévisionnelles puis validées, conditions contractualisées avant l'opération, paiements et échéances. Aucun taux n'est appliqué par défaut." },
    ],
    guardrails: [
      "Aucun contact direct avec les contreparties sans validation OWNER.",
      "Aucune coordonnée d'entreprise ou de contact n'est affichée dans votre espace.",
      "L'OWNER arbitre les conflits d'attribution entre apporteurs.",
    ],
  },
  ENTREPRISE: {
    audience: "ENTREPRISE",
    title: "Guide entreprise — présenter un besoin ou une offre",
    intro:
      "Entreprise, fournisseur, investisseur ou partenaire : présentez une demande qualifiée dans les sept domaines, du développement commercial B2B à la transformation numérique et IA.",
    steps: [
      { title: "1. Choisir votre profil et le domaine", detail: "Prospection B2B, produits et fournisseurs, partenariats, investissement, rentabilité, optimisation des coûts et stocks, ou numérique et IA." },
      { title: "2. Répondre aux questions guidées", detail: "Les questions s'adaptent au domaine pour qualifier le besoin ou l'offre sans engagement ni tarif annoncé." },
      { title: "3. Recevoir des propositions anonymisées", detail: "Seuls les rapprochements validés par l'OWNER vous sont présentés, avec score, raisons et écarts, sans identité ni coordonnée de la contrepartie." },
      { title: "4. Accepter ou refuser", detail: "Votre décision est tracée. La mise en relation n'a lieu qu'après validation des deux côtés par l'OWNER." },
      { title: "5. Suivre contrats et factures", detail: "Vos seuls dossiers, contrats et factures sont visibles, avec les moyens de paiement du Pôle 1 : carte, SEPA ou virement." },
    ],
    guardrails: [
      "Aucune promesse de résultat, de financement ou de certification n'est faite dans ce parcours.",
      "Les opérations réglementées sont orientées vers les professionnels habilités.",
      "Vos informations ne sont transmises à une contrepartie qu'après validation OWNER.",
    ],
  },
};

// Critères de validation du cahier des charges (§16) et preuve dans le code.
// La vérification production réelle reste une étape OWNER après migration.
export const POLE4_VALIDATION_CRITERIA: { criterion: string; proof: string }[] = [
  { criterion: "Cockpit commercial personnel OWNER", proof: "/espace/owner/apport-affaires, strictement OWNER" },
  { criterion: "Opportunités propres gérées, distinguées des externes", proof: "ownerKind OWNER/EXTERNE, cycle fermé 13 étapes" },
  { criterion: "Réseau entreprises et partenaires anti-doublons", proof: "normalisation nom/SIREN, avertissement 409" },
  { criterion: "Recherche et qualification d'opportunités", proof: "sourcing gouverné, provenance et vérification tracées" },
  { criterion: "Matching pertinent et expliqué", proof: "score, raisons, écarts, taxonomie commune Pôle 1" },
  { criterion: "Mises en relation traçables, validation humaine", proof: "décision OWNER tracée avant tout contact" },
  { criterion: "Négociations et contrats suivis", proof: "transitions fermées contrats/factures/paiements" },
  { criterion: "Commissions et honoraires gérés sans taux par défaut", proof: "montant inconnu sans assiette ni taux contractualisés" },
  { criterion: "Espaces apporteurs autonomes et cloisonnés", proof: "/espace/apporteur, ses seuls dossiers" },
  { criterion: "Affaires OWNER protégées, permissions cloisonnées", proof: "fail-closed revérifié en base, ADMIN exclu du cockpit" },
  { criterion: "Indicateurs commerciaux fiables et séparés", proof: "prévisionnel/contractuel/facturé/encaissé/reversé" },
  { criterion: "Tests sécurité et non-régression", proof: "suites test:pole-4-* raccordées à la gouvernance CI" },
  { criterion: "Fonctionnement réel vérifié en production", proof: "À FAIRE par l'OWNER après fusion, migration puis déploiement" },
];

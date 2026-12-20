import { SITE_URL } from "@/lib/seo/metadata";

export type Audience = "entreprises" | "candidats" | "prestataires";
export type Pole = 1 | 2 | 3 | 4;

// Catalogue mondial des canaux : communication et prospection consenties uniquement.
// Aucun envoi automatique, aucun spam, aucune coordonnée inventée : chaque campagne
// reste préparée et non envoyée tant que l'OWNER n'a pas validé canal, audience et texte.
export const NETWORKS = [
  { id: "linkedin", label: "LinkedIn", audiences: ["entreprises", "candidats", "prestataires"], usage: "Page entreprise, publications sectorielles, InMail consenti" },
  { id: "x", label: "X", audiences: ["entreprises", "candidats"], usage: "Annonces courtes, offres, veille sectorielle" },
  { id: "facebook", label: "Facebook", audiences: ["entreprises", "candidats", "prestataires"], usage: "Page, groupes professionnels consentis, événements" },
  { id: "instagram", label: "Instagram", audiences: ["candidats", "prestataires"], usage: "Marque employeur, coulisses, formats courts" },
  { id: "youtube", label: "YouTube", audiences: ["entreprises", "candidats", "prestataires"], usage: "Présentation des pôles, témoignages autorisés, tutoriels" },
  { id: "tiktok", label: "TikTok", audiences: ["candidats"], usage: "Formats courts métiers, sans promesse d'embauche" },
  { id: "whatsapp", label: "WhatsApp", audiences: ["entreprises", "candidats", "prestataires"], usage: "Partage volontaire uniquement, jamais de diffusion non consentie" },
  { id: "telegram", label: "Telegram", audiences: ["candidats", "prestataires"], usage: "Canal public d'annonces, abonnement volontaire" },
  { id: "threads", label: "Threads", audiences: ["entreprises", "candidats"], usage: "Publications courtes reliées à Instagram" },
  { id: "pinterest", label: "Pinterest", audiences: ["entreprises"], usage: "Visuels HERO officiels, pages sectorielles" },
  { id: "google", label: "Google (SEO/SEA)", audiences: ["entreprises", "candidats", "prestataires"], usage: "Référencement, fiche d'établissement, annonces ciblées consenties" },
  { id: "email", label: "E-mail consenti", audiences: ["entreprises", "candidats", "prestataires"], usage: "Opt-in explicite, désinscription en un clic, identité par pôle" },
  { id: "partenaires", label: "Partenaires prescripteurs", audiences: ["entreprises", "prestataires"], usage: "Chambres, fédérations, écoles, réseaux d'affaires mesurés" },
] as const;

export const POLE_PATHS: Record<Pole, string> = {
  1: "/offres",
  2: "/solutions-technologiques",
  3: "/formation-ia",
  4: "/apport-affaires",
};

export function campaignUrl(pole: Pole, network: string, campaign: string): string {
  const url = new URL(POLE_PATHS[pole], SITE_URL);
  url.searchParams.set("utm_source", network);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

// Partage volontaire par le visiteur : aucun contact n'est collecté ni envoyé par la plateforme.
export function shareLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: "x", label: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { id: "pinterest", label: "Pinterest", href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}` },
    { id: "email", label: "E-mail", href: `mailto:?subject=${encodeURIComponent("Recrutement Privé")}&body=${t}%20${u}` },
  ] as const;
}

// Campagnes prêtes, non envoyées : validation OWNER canal + audience + texte avant tout envoi.
export const CAMPAIGNS = [
  { id: "entreprises-p1", pole: 1 as Pole, audience: "entreprises" as Audience, angle: "Profils rares anonymisés, matching expliqué, validation humaine", cta: "Déposer un besoin" },
  { id: "candidats-p1", pole: 1 as Pole, audience: "candidats" as Audience, angle: "Confidentialité, aucune exposition sans accord, réponse systématique", cta: "Créer mon profil" },
  { id: "entreprises-p2", pole: 2 as Pole, audience: "entreprises" as Audience, angle: "Solutions technologiques qualifiées, proposition sans engagement", cta: "Demande qualifiée" },
  { id: "entreprises-p3", pole: 3 as Pole, audience: "entreprises" as Audience, angle: "Formation IA par diagnostic, formateurs vérifiés anonymisés", cta: "Diagnostic formation" },
  { id: "prestataires-p3", pole: 3 as Pole, audience: "prestataires" as Audience, angle: "Formateurs : candidature vérifiée, calendrier privé jamais exposé", cta: "Candidature formateur" },
  { id: "entreprises-p4", pole: 4 as Pole, audience: "entreprises" as Audience, angle: "Apport d'affaires en toute discrétion, commissions contractualisées", cta: "Demande discrète" },
  { id: "prestataires-p4", pole: 4 as Pole, audience: "prestataires" as Audience, angle: "Apporteurs cloisonnés, affaires personnelles OWNER protégées", cta: "Devenir apporteur" },
] as const;

export const CONSENT_RULES = [
  "Aucun spam, aucune prospection non consentie, aucune coordonnée inventée ou achetée.",
  "E-mail uniquement en opt-in explicite, désinscription en un clic, identité de l'expéditeur par pôle.",
  "Partage réseaux = action volontaire du visiteur ; la plateforme ne collecte aucun contact de tiers.",
  "Chaque campagne est préparée et non envoyée jusqu'à validation OWNER du canal, de l'audience et du texte.",
  "Toute demande reçue reçoit une réponse humaine ; Ines suit la file côté OWNER.",
] as const;

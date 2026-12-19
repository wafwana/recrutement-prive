import { isPoleMailActive, poleMailIdentity } from "../email/pole-identities";

// Pôle 4 — discrétion des demandes entreprise et mail commercial.
//
// La demande entreprise est authentifiée et cloisonnée : visible par le
// seul compte qui l'a déposée et par le cabinet (OWNER). Aucune autre
// entreprise, aucun apporteur ne la voit ; les propositions ne sont
// présentées qu'après validation OWNER, contrepartie anonymisée.
//
// Le mail commercial Pôle 4 n'existe que si l'OWNER le configure via
// POLE4_COMMERCIAL_EMAIL : aucune adresse n'est inventée ni affichée par
// défaut. Configuré, il sert de canal discret alternatif et reçoit une
// notification sobre (référence et domaine uniquement, jamais le contenu
// de la demande ni les coordonnées de l'entreprise).

export const POLE4_CONFIDENTIALITY_NOTICE =
  "Demande en toute discrétion : votre dossier n'est visible que par votre compte et par le cabinet. Il n'est publié nulle part, transmis à aucune autre entreprise ni à aucun apporteur, et aucune mise en relation n'a lieu sans validation du cabinet et votre accord. Les propositions vous sont présentées de façon anonymisée.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function getPole4CommercialEmail(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const value = env.POLE4_COMMERCIAL_EMAIL?.trim().toLowerCase();
  if (value && value.length <= 254 && EMAIL_RE.test(value)) return value;
  // Identité mail Pôle 4, seulement après branchement prouvé (fail-closed).
  return isPoleMailActive(4, env) ? poleMailIdentity(4).address : null;
}

export function pole4CommercialMailto(email: string): string {
  const subject = encodeURIComponent("Pôle 4 — demande commerciale confidentielle");
  const body = encodeURIComponent(
    "Bonjour,\n\nJe souhaite présenter une demande au Pôle 4 (apport d'affaires) en toute discrétion.\nDomaine concerné :\nBesoin ou offre :\n\nMerci de me recontacter de façon confidentielle.",
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}

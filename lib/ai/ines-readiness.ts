// Supervision rentabilité par Ines (OWNER uniquement).
// Présence de configuration seulement : aucune valeur de secret n'est lue
// au-delà du test d'existence, ni journalisée, ni renvoyée. Un branchement
// absent reste fail-closed et devient une proposition à valider par l'OWNER.

export type InesReadinessItem = {
  id: string;
  label: string;
  ready: boolean;
  ownerAction: string;
  href: string;
};

type Env = Record<string, string | undefined>;
const present = (env: Env, ...names: string[]) =>
  names.every((name) => Boolean(env[name]?.trim()));
const flag = (env: Env, name: string) => env[name]?.trim().toLowerCase() === "true";

export function buildInesReadiness(env: Env = process.env): InesReadinessItem[] {
  return [
    {
      id: "mail-poles-dns",
      label: "Mails contact@ Pôles 2-4 (DNS MX/SPF/DKIM/DMARC prouvés)",
      ready: flag(env, "POLE_MAIL_2_ACTIVE") && flag(env, "POLE_MAIL_3_ACTIVE") && flag(env, "POLE_MAIL_4_ACTIVE"),
      ownerAction: "Brancher le DNS chez le fournisseur, tester réception et réponse par pôle, puis poser POLE_MAIL_2_ACTIVE, POLE_MAIL_3_ACTIVE et POLE_MAIL_4_ACTIVE à true en production.",
      href: "/espace/owner",
    },
    {
      id: "france-travail",
      label: "Sourcing France Travail (API officielle)",
      ready: present(env, "FRANCE_TRAVAIL_CLIENT_ID", "FRANCE_TRAVAIL_CLIENT_SECRET"),
      ownerAction: "Créer l'accès API France Travail et poser FRANCE_TRAVAIL_CLIENT_ID et FRANCE_TRAVAIL_CLIENT_SECRET en production, jamais dans le chat.",
      href: "/espace/owner/sourcing",
    },
    {
      id: "stripe",
      label: "Encaissement Stripe (clé + webhook signé)",
      ready: present(env, "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"),
      ownerAction: "Poser STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET en production et vérifier un paiement test puis un remboursement test.",
      href: "/espace/owner/facturation",
    },
    {
      id: "resend",
      label: "Envoi e-mail Resend (clé + webhook)",
      ready: present(env, "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"),
      ownerAction: "Poser RESEND_API_KEY et RESEND_WEBHOOK_SECRET en production, vérifier le domaine d'envoi et un e-mail réel reçu.",
      href: "/espace/owner",
    },
    {
      id: "clamav-478",
      label: "Antivirus ClamAV joignable (preuve avant fusion #478)",
      ready: present(env, "CLAMAV_HOST"),
      ownerAction: "Provisionner ClamAV, poser CLAMAV_HOST en production, prouver scan propre et fichier de test détecté ; seulement ensuite fusionner #478 réalignée. Fail-closed jamais contourné.",
      href: "/espace/owner/cv-intake",
    },
    {
      id: "consentement-476",
      label: "Consentement + vérification e-mail (#476, migration avant code)",
      ready: false,
      ownerAction: "Appliquer la migration additive de #476 en production via le workflow OWNER, puis fusionner #476 réalignée et tester inscription candidat et entreprise.",
      href: "/espace/owner",
    },
    {
      id: "legal",
      label: "Mentions légales, confidentialité, CGU/CGV validées",
      ready: false,
      ownerAction: "Valider directeur de publication, hébergeur, contact officiel, durées RGPD et conditions commerciales ; aucun texte non validé n'est présenté comme définitif.",
      href: "/mentions-legales",
    },
    {
      id: "parcours-authentifies",
      label: "Parcours authentifiés testés en session réelle OWNER/Ines",
      ready: false,
      ownerAction: "Tester connecté OWNER : matching et propositions Pôle 1, demande et proposition Pôle 2, mission Pôle 3, opportunité, commission, facture et paiement Pôle 4, admins par pôle, Ines. Aucune session OWNER n'est accessible à l'assistant hors de votre compte.",
      href: "/espace/owner",
    },
  ];
}

export function inesReadinessSummary(items: InesReadinessItem[]): string {
  const ready = items.filter((i) => i.ready);
  const pending = items.filter((i) => !i.ready);
  const lines = [
    `Rentabilité bout en bout : ${ready.length}/${items.length} branchements prouvés par configuration présente.`,
  ];
  for (const item of pending) lines.push(`À finir — ${item.label} : ${item.ownerAction}`);
  if (!pending.length) lines.push("Tous les branchements suivis sont présents ; reste la preuve par parcours réel connecté.");
  return lines.join("\n");
}

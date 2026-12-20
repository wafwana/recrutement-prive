# Communication mondiale et prospection consentie — campagnes prêtes

Objectif OWNER : cibler tous les réseaux possibles pour toucher entreprises, candidats et prestataires dans le monde, sans spam.

## Canaux ciblés
LinkedIn, X, Facebook, Instagram, YouTube, TikTok, WhatsApp (partage volontaire), Telegram, Threads, Pinterest, Google (SEO/SEA), e-mail consenti, partenaires prescripteurs. Catalogue code : `lib/communication/networks.ts` (audiences, usage, URL de campagne UTM par pôle).

## Partage HERO
Image officielle HERO/marque inchangée sur tous les canaux (Open Graph + carte X, `lib/seo/metadata.ts`). Partage volontaire depuis le pied de page : LinkedIn, X, Facebook, WhatsApp, Telegram, Pinterest, e-mail. Certains canaux (Instagram, TikTok, WhatsApp) ne garantissent pas d'aperçu de lien : publier le visuel officiel directement sur ces réseaux.

## Campagnes prêtes, non envoyées
Entreprises P1/P2/P3/P4, candidats P1, prestataires formateurs P3, apporteurs P4 : angles et CTA dans `CAMPAIGNS`. Chaque campagne reste préparée et non envoyée jusqu'à validation OWNER du canal, de l'audience et du texte.

## Règles anti-spam et consentement
- Aucun spam, aucune prospection non consentie, aucune coordonnée inventée ou achetée.
- E-mail uniquement en opt-in explicite, désinscription en un clic, identité d'expéditeur par pôle (alias à vérifier avant envoi).
- Aucun contact de tiers collecté par le partage ; anonymisation et cloisonnement inchangés.
- Toute demande reçue reçoit une réponse humaine ; Ines suit la file côté OWNER.
- Mesure par UTM par pôle/canal ; rebond rentable : chaque campagne mène à un parcours plateforme, aucun cul-de-sac.

## Gestes OWNER restants
Créer/valider les comptes réseaux officiels, valider chaque campagne avant envoi, brancher l'envoi e-mail (Resend + SPF/DKIM/DMARC) avant toute campagne e-mail.

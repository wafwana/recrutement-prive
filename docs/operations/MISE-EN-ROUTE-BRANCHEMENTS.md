# Mise en route — branchements OWNER, dans l'ordre

État code : tout est construit et fail-closed. Aucun secret dans le chat,
aucun achat sans accord OWNER, aucune fusion qui affaiblit la sécurité.
Variables à poser en production (Vercel, projet Recrutement Privé) par
l'OWNER uniquement ; redéployer après chaque lot de variables.

## 1. Mails par pôle (réception déjà créée)
Redirections Namecheap créées le 19/12/2026 vers
`recrutement.prive@hotmail.com` : `contact.solutions-technologiques@`,
`contact.formation-ia@`, `contact.apporteur-affaires@recrutement-prive.com`.
Geste OWNER : envoyer un mail test à chacune depuis une autre adresse,
confirmer l'arrivée Hotmail. Réponse sous identité pôle : alias Microsoft
en attente de vérification (code jamais reçu le 19/12) ou envoi Resend
(étape 3). Après réception prouvée par pôle : poser
`POLE_MAIL_2_ACTIVE=true`, `POLE_MAIL_3_ACTIVE=true`,
`POLE_MAIL_4_ACTIVE=true` (uniquement les pôles prouvés).

## 2. France Travail
Dossier prêt, aucune soumission sans validation OWNER. Geste OWNER :
valider contact officiel, présentation d'activité et mentions légales,
créer le compte francetravail.io, soumettre, puis poser
`FRANCE_TRAVAIL_CLIENT_ID` et `FRANCE_TRAVAIL_CLIENT_SECRET`.

## 3. Resend (envoi e-mail)
Geste OWNER : créer le compte, vérifier le domaine
`recrutement-prive.com` (SPF/DKIM/DMARC chez Namecheap), poser
`RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM`, recevoir un
e-mail réel de test.

## 4. Stripe (encaissement)
Geste OWNER : poser `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`,
paiement test puis remboursement test avant ouverture commerciale.

## 5. ClamAV — inscriptions candidates bloquées tant qu'il n'est pas branché
Constat 26/12/2026 : une candidate a reçu « Le contrôle antivirus est
temporairement indisponible. Votre CV n'a pas été enregistré. » Cause :
aucun service ClamAV joignable prouvé en production (`CLAMAV_HOST`
absent ou service injoignable) et parseur de réponse corrigé dans la PR
de réalignement #478. Fail-closed jamais contourné : sans antivirus,
aucun CV n'entre.
Geste OWNER unique, dans l'ordre :
1. Héberger ClamAV (démon `clamd`, port 3310, signatures à jour par
   `freshclam`) chez un hébergeur de votre choix — aucun achat sans
   votre accord. Ne jamais exposer le port 3310 en accès libre sans
   restriction : pare-feu ou réseau privé, le protocole n'a pas
   d'authentification.
2. Dans Vercel, projet Recrutement Privé, variables Production : poser
   `CLAMAV_HOST` (adresse du service) et `CLAMAV_PORT` si différent de
   3310, puis redéployer.
3. Connecté OWNER, ouvrir `/api/owner/antivirus-status` : il doit
   afficher `configured: true` et `status: "clean"` (aucun hôte ni
   secret affiché). Sinon, le message dit quoi corriger.
4. Tester une inscription candidate complète avec un vrai CV.
Seulement après l'étape 3 verte : fusionner la PR de réalignement #478
(couverture documents archivés, import CV OWNER, CV e-mail).

## 6. #476 consentement + vérification e-mail
Geste OWNER : appliquer d'abord la migration additive en production via
le workflow GitHub `deploy-migrations`, ensuite réaligner et fusionner
#476, tester inscription candidat et entreprise.

## 7. Légal
Geste OWNER : valider directeur de publication, hébergeur, contact
officiel, durées RGPD, CGU/CGV et tarifs. Aucun texte non validé n'est
présenté comme définitif.

## 8. Parcours authentifiés
Geste OWNER/Ines connecté : matching et propositions Pôle 1, demande et
proposition Pôle 2, mission Pôle 3, opportunité, commission, facture et
paiement Pôle 4, admins par pôle, Ines OWNER seul.

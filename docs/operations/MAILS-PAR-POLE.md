# Mails par pôle — branchement OWNER

Adresses (domaine existant, aucun achat), toutes routées vers
`recrutement.prive@hotmail.com` ; Ines trie par provenance exacte
(`lib/email/pole-identities.ts`) et répond sous l'identité du pôle.

| Pôle | Adresse | État |
|---|---|---|
| 1 Recrutement Privé | `contact@recrutement-prive.com` | déjà configuré, inchangé |
| 2 Solutions technologiques | `contact@solutions-technologiques.recrutement-prive.com` | à brancher |
| 3 Formation IA | `contact@formation-ia.recrutement-prive.com` | à brancher |
| 4 Apporteur d'affaires | `contact@apporteur-affaires.recrutement-prive.com` | à brancher |

## Branchement exact (geste OWNER, par sous-domaine)

1. Chez l'hébergeur DNS du domaine `recrutement-prive.com`, pour chaque
   sous-domaine (`solutions-technologiques`, `formation-ia`,
   `apporteur-affaires`) : créer les enregistrements MX du fournisseur
   mail choisi (redirection/alias acceptant `contact@…` et transférant
   vers `recrutement.prive@hotmail.com`, en préservant l'en-tête
   `Delivered-To`/`X-Original-To` pour le triage Ines).
2. Ajouter SPF, DKIM et DMARC du fournisseur d'envoi pour chaque
   sous-domaine (réponses sous identité pôle sans usurpation).
3. Vérifier le domaine/sous-domaine chez le fournisseur d'envoi de la
   plateforme (Resend) avant tout envoi.
4. Test réel : envoyer un mail à chaque adresse, confirmer l'arrivée
   dans la boîte Hotmail avec provenance lisible, répondre sous
   l'identité du pôle, confirmer la réception externe.
5. Seulement après test réel : poser en production
   `POLE_MAIL_2_ACTIVE=true`, `POLE_MAIL_3_ACTIVE=true`,
   `POLE_MAIL_4_ACTIVE=true` (par pôle prouvé), puis redéployer.

Tant qu'une variable n'est pas posée, l'adresse correspondante n'est ni
affichée publiquement ni utilisée comme expéditeur (fail-closed, aucun
faux envoi). `POLE4_COMMERCIAL_EMAIL` reste une surcharge OWNER
prioritaire pour le mail commercial Pôle 4.

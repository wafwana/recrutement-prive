# Mails par pôle — branchement OWNER

Adresses (domaine existant, aucun achat), toutes routées vers
`recrutement.prive@hotmail.com` ; Ines trie par provenance exacte
(`lib/email/pole-identities.ts`) et répond sous l'identité du pôle.

| Pôle | Adresse | État |
|---|---|---|
| 1 Recrutement Privé | `contact@recrutement-prive.com` | déjà configuré, inchangé |
| 2 Solutions technologiques | `contact.solutions-technologiques@recrutement-prive.com` | redirection Namecheap créée 19/12/2026, réception à prouver |
| 3 Formation IA | `contact.formation-ia@recrutement-prive.com` | redirection Namecheap créée 19/12/2026, réception à prouver |
| 4 Apporteur d'affaires | `contact.apporteur-affaires@recrutement-prive.com` | redirection Namecheap créée 19/12/2026, réception à prouver |

## Branchement exact (geste OWNER)

1. Réception : redirections Namecheap déjà créées vers
   `recrutement.prive@hotmail.com` ; envoyer un mail test à chaque
   adresse et confirmer l'arrivée avec provenance lisible.
2. Ajouter SPF, DKIM et DMARC du fournisseur d'envoi sur le domaine
   (réponses sous identité pôle sans usurpation).
3. Vérifier le domaine chez le fournisseur d'envoi de la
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

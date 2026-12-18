# Politique de confidentialité / RGPD — compléments à valider

> Compléments de travail pour `app/politique-confidentialite/page.tsx`.
> **Rien ci-dessous n'est présenté comme validé ou acquis** : durées, bases légales
> et prestataires sont des propositions à confirmer par l'OWNER (et un juriste si
> besoin) avant publication. La page publique actuelle reste la référence publiée.

## Responsable de traitement (proposé, cohérent avec les mentions légales projet)
WAFWANA WA KALAMBA, entrepreneur individuel, SIREN 521 880 005,
13, résidence des Cascades, 59230 Saint-Amand-les-Eaux.
Contact données : contact@recrutement-prive.com `[À CONFIRMER OWNER]`.
Délégué à la protection des données : `[À ARBITRER : désignation obligatoire ou non]`.

## Durées de conservation proposées par catégorie `[TOUTES À VALIDER OWNER]`
| Catégorie | Durée proposée | Point de départ proposé | À valider |
|---|---|---|---|
| Compte candidat actif | durée du compte + 2 ans d'inactivité | dernière activité | oui |
| CV et documents candidat | durée du compte, suppression sur demande | dépôt / dernière mise à jour | oui |
| Candidatures et historique de matching | 2 ans | clôture de la mission | oui |
| Compte entreprise et offres | durée du compte + délais légaux comptables si facturation | clôture | oui |
| Messages internes | durée du compte, archivage restreint ensuite | envoi | oui |
| Signaux de sourcing non consentis | 90 jours, purge par cron audité (Lot 3, #454 fusionné) | collecte | oui |
| Journaux de sécurité et d'audit | 1 an | événement | oui |
| Demandes de contact sans suite | 1 an | demande | oui |
| Pièces comptables | durées légales applicables | émission | juriste |

Aucune de ces durées ne doit être publiée comme engagement tant qu'elle n'est pas
validée et effectivement appliquée par le code (purges automatiques à construire
ou vérifier catégorie par catégorie).

## Bases légales par traitement (proposées, à valider)
- Compte, candidature, mission : exécution du contrat / mesures précontractuelles.
- Présentation d'un profil à une entreprise : consentement ou intérêt légitime
  encadré `[À ARBITRER]`, confidentialité et anonymisation selon le parcours.
- Analyse CV locale et matching explicable : exécution du service demandé ;
  envoi à un fournisseur d'IA uniquement avec consentement, minimisation et
  liste blanche de données (garde-fou existant dans le code).
- Sécurité, anti-abus, antivirus : intérêt légitime et obligation de sécurité.
- Notifications : exécution du service ; prospection uniquement sur consentement.
- Obligations légales : conservation comptable et réponses aux autorités.

## Prestataires / sous-traitants identifiés dans le projet `[LISTE À CONFIRMER]`
- Hébergement et déploiement : Vercel `[coordonnées et région à confirmer]`.
- Base de données PostgreSQL : `[fournisseur et région à confirmer OWNER]`.
- Envoi d'email : Resend (configuration production à vérifier, cf. PR #447).
- Paiement : Stripe si activé `[à confirmer : usages réels]`.
- IA : Gemini (liste blanche, minimisation) ; OpenAI uniquement si configuration
  explicitement autorisée par l'OWNER.
- Antivirus : ClamAV (service production à prouver, cf. PR #451).
- Sources d'offres : France Travail API officielle si identifiants configurés
  (Lot 3, #454 fusionné, inactif sans identifiants serveur).
Pour chaque prestataire confirmé : rôle, pays de traitement, garanties de transfert
hors EEE le cas échéant, contrat de sous-traitance. Ne publier que les prestataires
effectivement utilisés.

## Droits des personnes et procédure (proposée)
Accès, rectification, effacement, limitation, opposition, portabilité, retrait du
consentement : demande à l'adresse de contact, vérification raisonnable d'identité,
délai de réponse cible 1 mois `[À VALIDER]`, réclamation CNIL. Procédure interne :
journalisation de la demande, recherche dans compte/documents/messages, réponse
tracée, suppression ou anonymisation selon la catégorie.

## Sécurité (mesures existantes dans le code, à décrire sans surpromettre)
Authentification par rôles OWNER/ADMIN/CONSULTANT/ENTREPRISE/CANDIDAT, contrôle
d'accès serveur, scan antivirus fail-closed sur les dépôts concernés, consentements
tracés, journalisation des opérations sensibles, minimisation des données vers l'IA.
Ne pas présenter comme actif ce qui est en PR non fusionnée (#447 consentement et
vérification d'email, #451 couverture ClamAV étendue). #453 validation candidat des
extractions CV et #454 notifications/rétention sourcing sont fusionnés.

# Sourcing français, consentement et notifications (P1)

## Sources d'offres

| Source | État | Provenance conservée |
|---|---|---|
| France Travail — API officielle « Offres d'emploi v2 » | Connecteur intégré, **inactif sans identifiants** | `sourceKind=FRANCE_TRAVAIL`, URL d'origine, dates de publication et de collecte dans `rawData._provenance` |
| Flux JSON/RSS configurés par l'OWNER (env `RP_GLOBAL_JOB_SOURCES` ou configuration sauvegardée) | Actifs si configurés | `sourceKind=FLUX_FR_CONFIGURE` pour un hôte `.fr`, sinon `FLUX_CONFIGURE` |
| Arbeitnow DE / UK | Sources gratuites par défaut existantes | `ARBEITNOW_DE` / `ARBEITNOW_UK`, pays par défaut Allemagne / Royaume-Uni |

### Activation France Travail (action OWNER)

Aucun accès sans clé n'existe pour l'API France Travail, et aucun scraping
n'est effectué. Pour activer :

1. Créer un compte et une application sur francetravail.io, souscrire à
   l'API « Offres d'emploi v2 » (accès soumis aux conditions France Travail,
   éventuellement sur demande).
2. Renseigner côté serveur uniquement (jamais dans le code ni les journaux) :
   `FRANCE_TRAVAIL_CLIENT_ID` et `FRANCE_TRAVAIL_CLIENT_SECRET`.
   Optionnel : `FRANCE_TRAVAIL_SEARCH_URL`, `FRANCE_TRAVAIL_TOKEN_URL`.
3. Le cron `global-jobs` ingère alors au maximum 10 offres par exécution
   horaire, avec déduplication et journal structuré.

Le mapping couvre les champs officiels (`intitule`, `entreprise.nom`,
`lieuTravail.libelle`, `competences[].libelle`, `salaire.libelle`,
`experienceLibelle`, `dateCreation`, `origineOffre.urlOrigine`, racine
`resultats`) ; le pays est « France » par défaut pour cette source.

## Profils publics sans consentement

- GitHub et Stack Overflow ne sont **plus** des sources candidat par défaut.
  Sans source externe explicitement configurée, le sourcing candidat retombe
  sur la CVthèque interne.
- Une source externe configurée ne produit que des **signaux internes non
  contactables** : `consentStatus=NOT_CONSENTED`, `signalOnly=true`,
  `contactable=false`, provenance et date de collecte conservées.
- Aucune validation/présentation possible pour un signal non consenti
  (refus serveur 409), aucun outreach automatique.
- **Rétention : 90 jours**, puis purge automatique par le cron
  `global-candidates` (journalisée, auditée). Un consentement déjà autorisé
  n'est jamais rétrogradé par un re-sourcing.

## Mapping pays et déduplication

- Pays normalisés (codes ISO et synonymes FR/EN), ville extraite des champs
  `location` / `lieuTravail`, pays par défaut uniquement quand la source le
  justifie (France Travail, flux `.fr`, Arbeitnow DE/UK) — jamais inventé
  pour un flux inconnu.
- Déduplication du lot ingéré par identifiant source, URL canonique et
  empreinte titre/entreprise/ville ; identifiant stable par hachage quand la
  source n'en fournit pas. Compteur `duplicatesSkipped` dans l'audit et les logs.

## Crons

Les 4 crons horaires déclarés dans `vercel.json` émettent un journal JSON
structuré par exécution (`event: "cron.*"`, compteurs, durée) en plus des
`AuditLog` existants. Leur exécution réelle en production reste à confirmer
dans les logs Vercel (non prouvée par le seul code).

## Notifications candidat / entreprise

Service `lib/notifications/service.ts`, email via Resend existant :

| Étape | Destinataire | Contenu |
|---|---|---|
| Inscription candidat / entreprise | Le nouvel inscrit | Confirmation, sans pièce jointe |
| Candidature déposée | Candidat | Confirmation + intitulé du poste |
| Matching (score ≥ 60, offre qualifiée) | Candidat inscrit uniquement | Générique, sans nom d'entreprise |
| Présentation | Candidat + interlocuteurs entreprise actifs | Anonyme des deux côtés |
| Décision (changement de statut) | Candidat | Statut en français, sans coordonnées |
| Nouveau message | Autres participants | Sans corps de message ni identité d'expéditeur |

- Préférences par catégorie, lien de désinscription signé (HMAC) dans chaque
  email non transactionnel, route `/api/notifications/unsubscribe`.
- Anti-spam : plafonds par destinataire/catégorie (matching 1/jour, message
  4/heure, autres 10/jour) et déduplication par événement.
- Jamais de CV en pièce jointe, jamais les coordonnées ou l'identité de
  l'autre partie. Un échec d'envoi ne bloque jamais l'action métier.
- Limite connue : pas de notification in-app générique (seul
  `OwnerNotification` existe) ; l'ajouter exigerait une migration, décision
  OWNER séparée. L'action « connect » du matching OWNER n'envoie toujours
  aucun email automatiquement (contrat existant préservé).

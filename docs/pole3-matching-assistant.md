# Pôle 3 — Matching formateur-mission explicable et assistant à garde-fous

Après les fondations formateur (#466, profil complémentaire sans nouveau
rôle), ce lot ajoute le classement explicable des formateurs pour une
mission et un assistant formation local. Aucun nouveau rôle, droits
OWNER/ADMIN inchangés, aucune migration, aucun tarif, aucune commission,
aucune certification ni financement inventés : ces conditions restent à
arbitrer par l'OWNER.

## Matching (`lib/formation/matching.ts`, fonction pure)

Seuls les profils `VERIFIE` sont éligibles ; les autres sont exclus avec
motif. Barème documenté, total 100 points :

| Critère | Points | Règle |
| --- | ---: | --- |
| Expertise (famille + objectifs) | 40 | Jetons entiers normalisés (accents/casse), mots vides retirés, aucun faux positif par sous-chaîne : famille 20 (plein à 3 mots-clés du cadrage), objectifs 20 (couverture plafonnée à 8 jetons) |
| Modalité | 15 | Identique 15, hybride compatible 10, incompatible 0 |
| Zones | 10 | Uniquement si la demande d'origine précise une zone ; intervention nationale déclarée = plein |
| Langues | 10 | Uniquement si la mission les précise et si le formateur les a déclarées |
| Possibilités de disponibilité | 15 | Jours agrégés sur 30 jours (plein à 5), calculés via `aggregateAvailabilityPossibilities` ; jamais le calendrier privé |
| Justificatifs acceptés | 5 | Compteur au statut `ACCEPTE` (plein à 2), jamais nom ni contenu |
| Catégorie ↔ format | 5 | Affinité documentée dans le code, révisable par l'OWNER |

Un critère dont la donnée est absente (zone ou langues non précisées,
modalité à définir, compteur non fourni) n'est **pas évalué** : il est listé
dans `notEvaluated`, sans point gratuit ni pénalité, et le score est
rapporté au maximum réellement évalué (`points` / `evaluatedMaxPoints` /
`scorePercent`). Chaque résultat porte ses raisons et ses écarts. La sortie
entreprise passe par `anonymizedTrainer` : code anonymisé, catégorie,
expertise déclarée — jamais nom, e-mail, calendrier ni justificatifs.

Classement déterministe : éligibles d'abord, score rapporté décroissant,
points bruts, puis code anonymisé.

## Assistant (`lib/formation/assistant.ts`, local déterministe)

Même principe que l'assistant dossier Pôle 1 : réponses fondées uniquement
sur un snapshot de données réelles chargé côté serveur dans le périmètre du
rôle revérifié en base. Aucune donnée vers un fournisseur IA ; le payload
minimisé optionnel ne contient que codes et compteurs et n'existe que sous
consentement explicite (sinon `null`).

Intentions : `matching` (explication du barème), `ma_formation` (état du
périmètre), `garde_fous`, `aide`. Refus évalués avant toute intention :
identité du formateur, calendrier privé, justificatifs, tarifs/commissions,
certification officielle et financement non arbitrés. Le formateur peut
consulter les compteurs de ses propres justificatifs et disponibilités.

## API (fail-closed, tables absentes = 503 existant)

- `GET /api/owner/formation/matching?missionId=` — strictement OWNER
  (ADMIN refusé), lecture auditée `POLE3_MATCHING_OWNER_VIEWED`, non
  éligibles listés avec motif.
- `GET /api/formation/company/matching?missionId=` — entreprise isolée par
  `requireCompanyAccess`, mission de sa seule entreprise (sinon 404),
  formateurs éligibles anonymisés, possibilités agrégées par jour.
- `POST /api/formation/assistant` — snapshot selon le rôle réel revérifié
  en base : OWNER agrégats, ENTREPRISE sa société, formateur son profil,
  salarié ses formations ; aucun périmètre applicable = 403. Le message
  n'est ni journalisé ni conservé ; seul l'intent est audité
  (`POLE3_ASSISTANT_USED`).

## Interfaces

- OWNER `/espace/owner/formation-ia/fondations` : panneau matching +
  assistant, raccordés à la page existante.
- Entreprise `/espace/entreprise/formation-ia/missions` : panneau matching
  anonymisé + assistant de sa société.
- Formateur `/espace/formateur` et salarié `/espace/salarie/formation-ia` :
  assistant dans leur périmètre.
- Composants réutilisables `components/formation/TrainerMatchingPanel.tsx`
  et `FormationAssistantPanel.tsx` : accessibilité (`aria-live`, labels,
  focus visible), responsive, états vides explicites.

## Vérification et limites

Tests : `npm run test:pole-3-matching-assistant`
(`tests/pole-3-matching-assistant.test.ts`). La ligne CI de cette suite
reste à ajouter par un compte avec permission workflows (l'App GitHub ne
l'a pas) ; aucun contrôle CI n'est déclaré avant confirmation sur le head
exact. Fusion, migration des fondations et mise en production restent
exclusivement OWNER, dans l'ordre déjà documenté pour #466.

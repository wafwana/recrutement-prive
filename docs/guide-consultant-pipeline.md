# Pipeline consultant actionnable (Pôle 1)

## Périmètre et non-doublon

Ce lot complète l'espace consultant existant (`/espace/consultant`,
`/espace/consultant/candidatures`, `/espace/consultant/sourcing`). Il ne
recrée ni le moteur de matching unifié, ni les trois actions de proposition
de la PR #327 fusionnée (`propose_anonymized`, `propose_full`,
`connect_matchmaking` dans `/api/owner/cv-matching`), qui restent inchangées.
La présentation d'un candidat reste une décision OWNER
(`/api/consultant/presentations` refuse tout rôle non OWNER) et la levée
d'anonymat reste OWNER/ADMIN autorisé. Aucune migration, aucune dépendance.

## Permissions réelles (fail-closed)

Le rôle CONSULTANT seul ne donne plus accès aux données : la session est
revérifiée en base (rôle CONSULTANT, statut ACTIVE) et chaque périmètre
exige la permission métier accordée par l'OWNER dans
`lib/auth/permissions.ts` :

- `CANDIDATES_VIEW` : lecture du pipeline des candidatures ;
- `CANDIDATES_MANAGE` : actions de qualification ;
- `SOURCING` : file de sourcing personnelle (aligné sur
  `/api/sourcing/candidate-actions`).

Sans permission, les données ne sont même pas chargées côté serveur et un
état explicite indique la permission manquante. L'OWNER doit donc accorder
ces permissions aux consultants concernés depuis la gouvernance des
autorisations ; aucun droit OWNER/ADMIN n'est modifié par ce lot.

## Minimisation

Aucun e-mail, téléphone, CV ni document candidat n'est sélectionné ni
sérialisé vers le client consultant. Le nom, l'intitulé, la localisation,
les compétences et l'expérience ne sont exposés qu'avec `CANDIDATES_VIEW`.
Aucun CV n'est envoyé à un fournisseur IA ; le score vient du moteur
déterministe unifié existant.

## Fonctionnalités

- Filtres : recherche bornée (80 caractères, insensible aux accents),
  statut, offre, secteur/métier par codes taxonomie, score minimal, date de
  candidature (7/30/90 jours), tri score/date ; compteurs par statut
  cliquables ; réinitialisation ; états vides distincts (aucune candidature
  vs aucun résultat de filtre) ; fenêtre bornée aux 200 candidatures les
  plus récemment mises à jour, signalée si tronquée.
- Explications du score affichées : raisons du moteur, compétences
  correspondantes, écarts (compétences requises non confirmées), critères
  partiels, critères absents de l'offre (non évalués, ni récompensés ni
  pénalisés) et couverture des critères évaluables.
- Qualification consultant en transitions fermées, étape par étape et
  réversible d'un cran : Soumise ↔ En étude ↔ Entretien ↔ Présélectionnée.
  Jamais de refus ni de recrutement par le consultant ; une candidature déjà
  présentée ne transite plus ici (statut piloté côté OWNER/entreprise).
  Anti-course sur statut + horodatage, `RecruitmentHistory` + `AuditLog`
  dans la même transaction, notification candidat via le service existant
  sans identité ni coordonnée de l'entreprise.
- Sourcing : transitions fermées, gardes de consentement identiques au
  service existant (jamais de validation/contact d'un signal non consenti,
  jamais d'exploitation d'un CV déposé sans autorisation), profils limités
  à ceux créés par le consultant connecté, audit des créations et
  transitions, libellés français accessibles.
- Page principale et page candidatures partagent un seul chargeur et un
  seul tableau de bord (suppression de la duplication).

## Vérification

`npm run test:consultant-pipeline` couvre filtres, transitions,
explications, contrats de sécurité (permissions, minimisation, non-doublon
#327, présentation OWNER) et libellés accessibles. La ligne CI
correspondante doit être ajoutée par un compte disposant de la permission
workflows si l'App GitHub ne l'a pas (403 connu) ; le script est présent
dans `package.json`.

## Décisions OWNER

1. Fusion de la PR et mise en production (exclusivement OWNER).
2. Attribution des permissions `CANDIDATES_VIEW`, `CANDIDATES_MANAGE` et
   `SOURCING` aux consultants concernés.
3. Ajout de la ligne CI `npm run test:consultant-pipeline` si l'App GitHub
   ne peut pas écrire les workflows.

# Spécialité transversale — Talents expérimentés et retraités actifs

## Décision de conception

Le recrutement des talents expérimentés et des retraités actifs est une **spécialité transversale** de Recrutement Privé, pas un nouveau secteur métier et pas une nouvelle CVthèque. Elle s'appuie sur les secteurs, métiers, dossiers candidats, matching et historiques de sourcing existants.

Population ciblée :
- Professionnels expérimentés en activité ou en transition.
- Retraités actifs ayant explicitement déclaré souhaiter réaliser des missions, conseiller ou transmettre.

Le ciblage n'utilise jamais l'âge comme filtre automatique. Aucun âge, date de naissance ou statut de retraité ne doit être déduit d'un CV, d'une photographie, d'un nom, d'une ancienneté ou d'une date de diplôme. Le parcours doit reposer sur une déclaration explicite du candidat ou une information confirmée par l'OWNER dans un cadre autorisé.

## Architecture existante réutilisée

- Taxonomie métier canonique : `lib/taxonomy/rp-taxonomy.ts`.
- Synchronisation non destructive des secteurs et métiers : `lib/taxonomy/sync.ts`.
- Profils forts par métier : `lib/taxonomy/strong-profiles.ts`.
- Sourcing proactif et historique : `app/api/sourcing/proactive-search/route.ts`, `ProactiveSearch`, `SourcedCandidate`.
- Sourcing manuel multi-profils : `ManualSourcingSelection` et route `/api/sourcing/manual-offers`.
- Classification fondée sur les éléments observables du profil/CV : `lib/sourcing/proactive-classification.ts`.
- Dossier candidat et matching : espaces candidats et intelligence candidat existants.

La spécialité ajoutée dans `lib/taxonomy/senior-talent-specialty.ts` relie des familles de besoins à des codes secteur/métier existants. Elle n'introduit aucun doublon `JobCategory`, aucune nouvelle table et aucune migration Prisma.

## Taxonomie de spécialité

1. Direction et gouvernance.
2. Management de transition.
3. Expertises et savoir-faire rares.
4. Mentorat, tutorat et transmission.
5. Conseil et expertise indépendante.
6. Métiers opérationnels expérimentés.

Chaque famille référence des codes de secteurs et professions déjà présents dans `RP_TAXONOMY`, avec des termes de recherche/synonymes propres. Les codes sont testés contre la taxonomie canonique afin d'éviter les catégories orphelines.

## Segmentation du sourcing

Le module définit deux segments de recherche explicites :
- `EXPERIENCED_ACTIVE` : professionnels expérimentés en activité ou en transition.
- `RETIRED_ACTIVE` : retraités actifs.

Le filtre `BOTH` combine les deux vocabulaires de recherche. Il ne signifie pas que le moteur peut inférer le statut d'une personne. Les termes de recherche servent à trouver des déclarations et des profils pertinents ; ils ne constituent jamais une preuve d'âge, de retraite, de disponibilité ou d'intérêt.

## Parcours cible à raccorder ensuite

1. Dans « Métiers & dossiers », ajouter un filtre « Spécialités — talents expérimentés » qui conserve les filtres secteur, métier et dossier actuels.
2. Dans le sourcing manuel et proactif, ajouter la sélection de famille(s) et de segment(s), puis enrichir les requêtes à partir des synonymes validés.
3. Enregistrer les critères structurés dans `ProactiveSearch.criteria` et les afficher dans l'historique, sans changer le schéma.
4. Classer les résultats uniquement sur les compétences, fonctions, expériences pertinentes et éléments déclarés. Afficher les preuves, la provenance, la date de collecte et un niveau de confiance.
5. Dans le dossier candidat, permettre au candidat de déclarer ses modalités souhaitées : temps plein/partiel, mission, conseil, mentorat, transition, disponibilité et mobilité. Ces préférences restent modifiables et révocables.
6. Adapter le matching aux missions et offres, sans pénaliser une personne sur son âge ou son statut de retraite.
7. Toute prise de contact reste soumise aux contrôles de consentement/opposition, de provenance, de confidentialité et de validation humaine déjà en place.

## Garde-fous obligatoires

- Pas de filtre d'âge, de date de naissance, de photo ou de proxy d'âge.
- Pas de déduction automatique « retraité » ou « senior ».
- Ne pas exclure les autres candidats des recherches classiques.
- Ne pas créer de CVthèque séparée ni dupliquer les dossiers.
- Ne pas contacter automatiquement un candidat ou une entreprise.
- Respecter les permissions `SOURCING` et `METIERS_DOSSIERS` déjà exigées par les routes existantes.
- Ne pas envoyer de CV ou de données personnelles à Gemini.
- Conserver les snapshots, sources, résultats positifs/négatifs et décisions d'OWNER dans les historiques existants.

## Périmètre de cette première livraison

Cette étape pose la taxonomie transversale, les deux segments explicites, le vocabulaire de recherche et les tests de cohérence avec les codes existants. Elle ne modifie pas encore les écrans ni le comportement des routes de sourcing. La connexion UI/API sera livrée ensuite, après vérification de la CI et des parcours existants, sans migration ni activation de fonctionnalité en production.

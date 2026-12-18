# Pôle 3 — Fondations formateur en profil complémentaire

Décision OWNER du 17/12/2026 : le formateur est un **profil complémentaire
rattaché au compte existant**, pas un rôle dédié. Aucun nouveau rôle, droits
OWNER/ADMIN inchangés, OWNER/ADMIN exclus du profil formateur.

## Modèle additif isolé

Migration préparée en PR, **non appliquée** :
`prisma/migrations/20261217140000_pole_3_trainer_foundations`.
Huit tables nouvelles, aucune modification des tables Pôle 1/2 (relations
inverses Prisma uniquement sur `User`/`Company`), clés étrangères `Restrict`,
contraintes `CHECK` sur les listes fermées :

- `TrainerProfile` : compte existant unique, raccordement à la candidature
  #464, catégorie du cadrage, statut de vérification, code anonymisé présenté
  aux entreprises, note interne OWNER jamais sérialisée.
- `TrainerDocument` : justificatifs privés, dépôt validé (signature) et scanné
  antivirus fail-closed (infecté ou scan indisponible = refus sans
  enregistrement), lecture formateur propriétaire + OWNER strictement.
- `TrainerAvailability` : calendrier privé, jamais exposé ; les entreprises
  ne voient que des possibilités agrégées par jour (formateurs vérifiés).
- `TrainingMission` : demande entreprise qualifiée #464 → mission, formateur
  assigné par l'OWNER parmi les seuls profils vérifiés, formateur anonymisé
  côté entreprise y compris après assignation.
- `TrainingSession`, `TrainingLearner` (isolation entreprise revérifiée,
  espace salarié rattaché au compte), `TrainingEvaluation`,
  `TrainingCertificate` (attestation de participation, aucune certification
  officielle).

## Ordre d'application obligatoire

1. Revue et fusion de la PR par l'OWNER uniquement.
2. **Migration production appliquée par l'OWNER avant le déploiement du
   code** qui lit ces tables.
3. Déploiement du code par l'OWNER, puis vérification des parcours réels.

Protection si le code était déployé avant la migration : chaque API et page
des fondations détecte les tables absentes et répond un état explicite
« indisponible » (503, fail-closed), sans erreur opaque ni repli silencieux.
Les parcours #464 (présentation, demande, candidature, cockpit) restent
inchangés.

## Permissions

Fail-closed revérifiées en base à chaque accès : compte relu en base (rôle +
statut actif), profil formateur propriétaire, appartenance entreprise,
inscription salarié, rôle OWNER strict pour la vérification des
justificatifs, l'assignation et les attestations (ADMIN refusé). Transitions
fermées, audit de chaque transition et de chaque lecture OWNER de
justificatif, notifications OWNER sans donnée personnelle superflue
(identifiants et codes uniquement).

## Interfaces

- Formateur `/espace/formateur` : profil, justificatifs, disponibilités
  privées, missions assignées (salariés par nom d'affichage uniquement).
- Entreprise `/espace/entreprise/formation-ia/missions` : missions, sessions,
  salariés de sa seule entreprise, possibilités agrégées, évaluations.
- Salarié `/espace/salarie/formation-ia` : ses seules formations, sessions,
  attestations, évaluation.
- OWNER `/espace/owner/formation-ia/fondations` : vérification
  profil/justificatifs, création/assignation de mission, sessions,
  attestations, suivi.

## Conditions à arbitrer par l'OWNER (rien n'est inventé)

- Justificatifs exigés par catégorie, renouvellement de la vérification.
- Rôle contractuel de Recrutement Privé, tarifs, commissions,
  annulation/remboursement, financements, obligations réglementaires.
- Révélation éventuelle de l'identité du formateur à l'entreprise.
- Matching formateur-mission explicable et assistant Pôle 3 : construits
  après les fondations, voir `docs/pole3-matching-assistant.md` (fusion et
  production OWNER). Définition du Pôle 4.
- Ligne CI de la suite `test:pole-3-trainer-foundations` à ajouter par un
  compte avec permission workflows (l'App GitHub ne l'a pas).

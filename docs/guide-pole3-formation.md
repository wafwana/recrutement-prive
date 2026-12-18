# Pôle 3 — Formation & accompagnement IA : guide

Base : cadrage initial PR #422 et spécification d'intégration formateur PR #457.
Aucun programme, tarif, durée, certification ni engagement commercial n'est défini
dans ce lot : ces éléments restent à arbitrer par l'OWNER.

## Parcours livrés

- **Public** `/formation-ia` : cinq familles, trois formats, parcours entreprise en
  six étapes, sans promesse de certification, d'habilitation ou de financement.
- **Entreprise** `/espace/entreprise/formation-ia` : demande de diagnostic qualifiée
  (famille, format, modalité, niveau, effectif, services, objectifs, contraintes),
  liste de ses demandes et statuts. Isolation par entreprise vérifiée côté serveur.
- **Formateur** `/espace/formateur/candidature` : candidature authentifiée par
  catégorie (indépendant, organisme, expert certifié, interne), en attente de
  vérification.
- **OWNER** `/espace/owner/formation-ia` : cockpit réservé OWNER, transitions
  fermées et journalisées, notification à chaque nouvelle demande.
- **Fondations formateur** (décision OWNER 17/12/2026, profil complémentaire
  sans nouveau rôle, PR empilée sur ce lot) : profil rattaché au compte et à
  la candidature, justificatifs privés scannés fail-closed vérifiés par
  l'OWNER, disponibilités privées (possibilités agrégées seulement côté
  entreprise), missions/sessions/salariés isolés par entreprise, espace
  salarié, évaluations, attestations de participation. Migration additive
  préparée non appliquée : application production OWNER avant déploiement du
  code, état « indisponible » fail-closed si le code précède la migration.
  Détail : `docs/pole3-fondations-formateur.md`.

## Non construit, décisions OWNER requises

- Conditions d'admission et de vérification par catégorie (justificatifs
  exigés, renouvellement), rôle contractuel,
  tarifs, commissions, annulation/remboursement, financements et obligations
  réglementaires (déclaration d'activité, Qualiopi) selon le rôle exercé.
- Matching formateur-mission explicable et assistant IA du Pôle 3, après les
  fondations ci-dessus.

## Stockage

Demandes et candidatures : enregistrement `SystemSetting` versionné, même
pattern que le feedback candidat. Fondations formateur : modèle dédié additif
isolé, migration préparée en PR et jamais appliquée sans l'OWNER (voir
`docs/pole3-fondations-formateur.md`).

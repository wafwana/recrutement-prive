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
  vérification. Les justificatifs ne sont pas encore déposés dans ce lot.
- **OWNER** `/espace/owner/formation-ia` : cockpit réservé OWNER, transitions
  fermées et journalisées, notification à chaque nouvelle demande.

## Non construit, décisions OWNER requises

- Espace formateur complet : profil, justificatifs privés, calendrier privé de
  disponibilités, missions, sessions, espace salarié, évaluations, attestations.
  Nécessite l'arbitrage rôle dédié ou profil complémentaire et une migration
  additive préparée, jamais appliquée sans autorisation.
- Conditions d'admission et de vérification par catégorie, rôle contractuel,
  tarifs, commissions, annulation/remboursement, financements et obligations
  réglementaires (déclaration d'activité, Qualiopi) selon le rôle exercé.
- Matching formateur-mission explicable et assistant IA du Pôle 3, après les
  fondations ci-dessus.

## Stockage

Sans migration : enregistrement `SystemSetting` versionné, même pattern que le
feedback candidat. À remplacer par le modèle dédié lorsque celui-ci sera arbitré.

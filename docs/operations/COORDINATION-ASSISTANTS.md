# Coordination des assistants — Recrutement Privé

## Gouvernance
- L'OWNER humain est l'autorité suprême. Muse et les assistants techniques sont des exécutants, jamais OWNER ni ADMIN.
- Aucun assistant, seed, script, migration ou variable d'environnement ne doit créer, désigner, modifier, promouvoir, remplacer ou révoquer un OWNER.
- Si aucun OWNER n'existe, arrêter toute opération nécessitant ce compte et demander à l'OWNER humain de créer lui-même son compte via la procédure officielle. Aucun compte provisoire ou de secours.
- Seul l'OWNER humain peut créer, désigner, remplacer, suspendre ou révoquer un ADMIN.
- Ne jamais modifier les fondations d'authentification, permissions, sessions, journalisation ou gouvernance sans instruction explicite.
- Ne jamais exposer de secrets, demander mots de passe, tokens ou clés. Ne pas envoyer de CV, données personnelles ou coordonnées à des fournisseurs IA non autorisés.
- Préserver l'état validé ; pas de réécriture générale ni de régression. Vérifier les travaux/PR/branches existants avant d'ajouter un changement.
- Une branche dédiée par chantier. Ne jamais modifier `main` directement.
- Aucun merge, déploiement, migration ou changement de données de production sans autorisation explicite de l'OWNER.

## Cycle obligatoire
Construction ciblée → tests de non-régression → revue des différences → CI complète → validation OWNER si requise → fusion autorisée → production → vérification du SHA déployé. Ne jamais présenter un contrôle non exécuté comme réussi.

## Protocole partagé
1. Lire ce fichier et les registres du dépôt au début de chaque session.
2. Publier chaque chantier sur une branche dédiée et consigner statut, branche, SHA, fichiers, tests et blocages.
3. Consulter la « File de coordination » avant tout nouveau chantier.
4. L'assistant vérificateur contrôle indépendamment le diff GitHub, les tests et la CI. Une réponse de chat seule n'est pas une preuve.
5. Ajouter les résultats et le SHA exact sans effacer l'historique.
6. Si une décision OWNER est nécessaire, suspendre uniquement l'action concernée et demander explicitement cette décision.

## File de coordination — RP-P0-SEED
- Statut : en cours de vérification, non fusionné, non déployé.
- Branche : `fix/p0-seed-admin-sans-defaut`.
- Dernier SHA communiqué : `9dc0286720fa5322bb307e063e1dc978c9feb954` (à revalider au début de session).
- ADMIN : variables toutes deux absentes = pas de création ADMIN, taxonomie poursuivie ; configuration partielle/invalide = arrêt avant toute écriture ; compte existant quel que soit son rôle = aucune modification ; aucune valeur par défaut.
- OWNER : le seed ne crée/modifie jamais de compte OWNER. Toute variable OWNER_EMAIL ou OWNER_PASSWORD présente, même vide ou composée d'espaces, doit provoquer un refus explicite avant validation ADMIN et toute écriture. Vérifier strictement `!== undefined` pour les deux variables.
- Dernière correction demandée : remplacer la détection actuelle de OWNER_PASSWORD par `env.OWNER_PASSWORD !== undefined`, ajouter tests pour valeur vide et espaces, vérifier l'ordre OWNER avant ADMIN et zéro accès/écriture DB au refus.
- Ne pas créer de PR, fusionner, déployer, exécuter de seed réel ou migration de production. Attendre la validation explicite OWNER.
- Tests annoncés par Muse : seed-admin 12/12, candidate-auth 7/7 ; typecheck ciblé OK. Gouvernance et typecheck complet restent à confirmer en CI.
- À la prochaine session : vérifier le SHA réel, le diff exact, les tests ajoutés et les contrôles CI. Ne pas supposer que le dernier correctif a été poussé.

## Journal
- 2026-12-16 : référentiel initial créé sur branche documentaire dédiée. Aucun merge ni déploiement.

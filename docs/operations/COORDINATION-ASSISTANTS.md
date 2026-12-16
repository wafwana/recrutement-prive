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


## Directives d'exécution OWNER — 2026-12-16
Objectif : finaliser le Pôle 1, rendre les parcours réellement utilisables et préparer la rentabilité. Ne pas produire d'audits ou rapports généraux. Travailler sur les chantiers existants, conserver les fonctions validées, raccorder modules/données/permissions/parcours, simplifier l'interface, corriger à la cause racine. Une seule séquence cohérente à la fois.

### Ordre d'exécution
1. P0 seed OWNER/ADMIN : branche `fix/p0-seed-admin-sans-defaut`, SHA vérifié `64ed53ee6ff3b6fe56974773337c304a891d4669`. La condition stricte OWNER_EMAIL/OWNER_PASSWORD est présente. Tests locaux annoncés par l'exécutant ; Vercel success, mais aucune exécution GitHub Actions associée à ce SHA n'a été retrouvée. Ne pas demander de fusion tant que CI complète et contrôles OWNER ne sont pas prouvés. Garder l'interdiction absolue de créer ou modifier OWNER via seed.
2. Inscription candidat CV obligatoire — PR #443, head `3ed5523faa6d13dafd2bc96e6888dc40fecfb1aa`. CI et OWNER Compatibility Gate observés verts sur ce SHA. Branche en retard d'un commit sur main ; la remettre à jour, préserver le comportement, relancer tous les contrôles.
3. Import d'offres URL bloquées — PR #441, head `752a513cbd834b6a12862d1efede8972a1f865a8`. CI et OWNER Compatibility Gate observés verts sur ce SHA. Branche en retard d'un commit ; actualiser et retester.
4. Antivirus ClamAV — PR #442, head `da92bb0b9bf00b1b4c701257243178eac474d4c1`. OWNER Gate vert, CI échoue sur `npm run test:file-scan` avec une assertion deep-equal. Lire l'assertion complète et corriger sa cause ; ne jamais désactiver le scan ni affaiblir fail-closed. Vérifier que la couverture dépôt CV candidat, import OWNER et CV e-mail est conservée. Branche en retard d'un commit ; actualiser et retester.
5. Accueil / priorité recrutement — PR #444, head `235c1d1e2039f98bcab0cf245899e918a837e209`. OWNER Gate vert, CI échoue dans `test:sector-visuals` : foodProcessing pointe vers une page de recherche Unsplash `https://unsplash.com/s/photos/food-factory`, alors que le test exige une page photo `/photos/`. Remplacer uniquement cette référence par une page photo individuelle vérifiée, préserver le HERO et les visuels validés, actualiser la branche qui est en retard d'un commit, puis retester.

### Consignes de livraison
- Ces constats sont des points de reprise, pas une demande de produire un rapport. Agir directement sur les branches dédiées, sans refaire les fonctionnalités déjà présentes.
- Avant modification, vérifier le HEAD actuel et le diff pour éviter d'écraser les commits intervenus depuis ces constats.
- Mettre à jour la branche depuis le main actuel sans cherry-pick aveugle ni réécriture destructrice ; garder l'historique et résoudre les conflits au cas par cas.
- Après chaque correction, exécuter le test ciblé puis les tests de non-régression pertinents et CI/OWNER Gate. Inscrire seulement SHA, test, résultat et blocage.
- Ne pas désactiver, contourner ou rendre permissifs les garde-fous OWNER, ADMIN, antivirus, CV requis, isolation multi-entreprise ou confidentialité.
- Aucun merge ni déploiement sans autorisation explicite de l'OWNER. La présente directive autorise la poursuite de la construction et des corrections sur branches, pas une fusion implicite.
- Après ces P0, poursuivre les raccordements et parcours du Pôle 1 (CV et documents côté OWNER/candidat, qualité des données CV, matching, vivier/offres, sourcing, mobilité, entreprises, facturation/paiement, onboarding et internationalisation) en réutilisant les modules existants. Prioriser ce qui bloque l'usage client et l'encaissement.


## Autorisation permanente OWNER — fusion et production (2026-12-16)
L'OWNER autorise l'assistant coordinateur à fusionner et déployer en production les évolutions qu'il estime suffisamment finalisées, sans demander une confirmation séparée pour chaque livraison, sous réserve de toutes les conditions suivantes :
- Le changement répond à une demande déjà validée et respecte le périmètre du projet.
- Les tests pertinents, la CI obligatoire et les contrôles OWNER/sécurité sont verts ; aucun échec obligatoire ou contrôle inconnu n'est ignoré.
- Le diff a été examiné pour préserver les fonctionnalités validées, les données, l'isolation des projets et les protections d'accès.
- La fusion se fait depuis une branche de chantier vers la branche principale, jamais par modification directe de main.
- Après fusion, le déploiement est effectué et son état réel vérifié ; les parcours critiques sont contrôlés lorsque cela est possible.
- Aucune migration destructive, suppression de données, modification des règles OWNER/ADMIN, transfert de propriété ou changement de sécurité fondamentale n'est couvert par cette autorisation générale : demander l'accord explicite de l'OWNER pour ces décisions.
- Si un contrôle échoue, si le risque est sérieux ou si la réversibilité est insuffisante, suspendre uniquement la livraison concernée et solliciter l'OWNER.
- Consigner le SHA fusionné, le déploiement et son résultat dans ce référentiel, sans rapport redondant.

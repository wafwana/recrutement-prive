# Pôle 3 — intégration de l’espace formateur et du calendrier

Statut : spécification d’implémentation à appliquer sur la branche dédiée, à partir du main vérifié du 17 décembre 2026. Ce document ne vaut ni validation d’une migration de production, ni autorisation de fusion.

## Décision de périmètre

L’espace formateur, la vérification des justificatifs, les disponibilités privées et la gestion des sessions relèvent exclusivement du **Pôle 3 de Recrutement Privé — Formation & accompagnement à l’intelligence artificielle**.

Ils ne relèvent pas de Studio Event 59. Les PR Studio Event 59 #75 et #76 sont donc clôturées sans fusion ; leurs branches restent conservées comme références techniques non intégrées. Aucun code Python de Studio Event 59 ne doit être copié tel quel dans Recrutement Privé : les comportements métier sont à réimplémenter dans la stack Next.js / TypeScript / Prisma / PostgreSQL existante.

## Parcours fonctionnels à construire

### 1. Espace formateur

- Profil professionnel : identité, présentation, expertises, secteurs, outils maîtrisés, langues, expérience et zones d’intervention.
- Catégorie : formateur indépendant, organisme de formation, expert certifié ou formateur interne.
- Offre pédagogique : intitulé, objectifs, public, prérequis, programme, durée, niveau, modalités présentiel/distanciel/hybride et tarif proposé.
- Documents : diplômes, certifications, références et pièces administratives, avec stockage privé et contrôle d’accès.
- Missions : propositions, acceptation/refus, préparation, sessions en cours et historique.
- Évaluations, attestations de participation et suivi des paiements lorsque les règles commerciales auront été validées.

### 2. Calendrier privé et disponibilités

- Le formateur renseigne et met à jour lui-même ses disponibilités et indisponibilités.
- Il peut déclarer des créneaux récurrents et des exceptions datées.
- Le calendrier complet et les motifs d’indisponibilité sont privés : accessibles au formateur concerné et à l’OWNER selon les permissions.
- Les entreprises ne voient jamais le calendrier privé, les indisponibilités, les coordonnées privées ou les autres missions du formateur.
- Les vues de recherche ne publient que des créneaux libres ou des fenêtres de disponibilité calculées, sans révéler les créneaux bloqués.
- Une affectation acceptée bloque le créneau correspondant et prévient les doubles réservations.
- Les changements de disponibilité après affectation déclenchent un contrôle de conflit et une notification aux personnes autorisées.

### 3. Certifications et validation OWNER

- Séparer la déclaration d’une certification par le formateur de sa vérification par l’OWNER.
- États minimaux : déclarée, en vérification, vérifiée sur justificatif, refusée, expirée, suspendue.
- Conserver le type de pièce, l’émetteur déclaré, les dates, le fichier privé, le décideur et l’horodatage de chaque décision.
- Une vérification documentaire par l’OWNER ne doit jamais être présentée comme une reconnaissance officielle ou une habilitation réglementaire.
- Seul l’OWNER peut effectuer les validations sensibles définies par la gouvernance ; les ADMIN ne peuvent pas s’attribuer ces droits ni modifier les droits OWNER.

### 4. Sessions et espace entreprise / salarié

- Une session appartient à une demande ou à un parcours de formation d’une entreprise.
- Elle contient les dates, le format, le programme, le formateur affecté, les participants et les états de réalisation.
- Les inscriptions des salariés sont isolées par entreprise ; un salarié ne consulte jamais les informations individuelles d’un autre salarié.
- Les informations privées du formateur et les justificatifs ne sont jamais exposés à l’entreprise.
- Le lieu précis et les informations opérationnelles ne sont visibles qu’aux personnes autorisées et uniquement lorsque la session est confirmée.
- Prévoir présence, progression, évaluations, attestations de participation et bilan entreprise, sans assimiler une attestation interne à une certification professionnelle officielle.

### 5. Cockpit OWNER

- Liste des profils et organismes en attente, vérifiés, suspendus ou incomplets.
- Vérification des justificatifs et historique des décisions.
- Vue consolidée des disponibilités, avec accès au détail privé réservé à l’OWNER.
- Matching explicable entre besoin de formation, compétences, justificatifs requis, zone, format et disponibilités.
- Affectation finale décidée par une personne autorisée ; le matching IA ne décide jamais seul.
- Gestion des sessions, conflits, réclamations, qualité et indicateurs.
- Journalisation des actions sensibles.

## Modèle de données — à aligner sur le schéma réel avant migration

Étudier et réutiliser les modèles, relations, permissions et conventions existants avant d’ajouter des tables. Le modèle conceptuel cible comprend :

- profil formateur lié à un compte utilisateur existant ;
- organisme de formation et rattachement des intervenants ;
- justificatifs / certifications et historique de vérification ;
- offres pédagogiques ;
- disponibilités et indisponibilités privées ;
- demandes, missions et affectations ;
- sessions et inscriptions des salariés ;
- évaluations et attestations.

Ne pas créer un second système d’utilisateurs ni détourner arbitrairement le rôle CONSULTANT. Examiner les règles d’authentification, les rôles actuels et les permissions serveur avant de choisir entre rôle dédié, profil complémentaire ou permission métier. Toute évolution des rôles doit rester additive et préserver OWNER / ADMIN.

## Sécurité et confidentialité non négociables

- Autorisations vérifiées côté serveur sur chaque route et action, en refus par défaut.
- Isolation stricte des entreprises et des salariés.
- Aucun accès d’un formateur aux dossiers, calendriers ou documents d’un autre formateur.
- Aucun accès d’une entreprise aux indisponibilités, coordonnées privées ou justificatifs.
- Les URLs de documents ne doivent pas être publiques ; téléchargement via contrôle d’accès et liens temporaires si le stockage le permet.
- Protection contre IDOR, accès croisés, élévation de privilèges et modification de ses propres validations.
- Actions OWNER sensibles journalisées et non exécutables par ADMIN.
- Pas de données personnelles ou de pièces justificatives envoyées à un fournisseur IA sans base légale, minimisation et garde-fous adaptés.

## Intégration technique et séquencement

1. Lire les règles du dépôt, le registre des ressources canoniques et le registre des correctifs validés.
2. Examiner les routes, espaces, composants, rôles, permissions, modèles Prisma, migrations et tests existants ; rechercher les fonctionnalités déjà présentes pour éviter les doublons.
3. Proposer une migration Prisma strictement additive, sans exécution en production.
4. Construire les API sécurisées et les tests d’autorisation avant d’exposer les interfaces.
5. Construire l’espace formateur et son calendrier privé.
6. Construire le cockpit OWNER, la vérification des justificatifs et le matching.
7. Raccorder les sessions, l’espace entreprise et l’espace salarié.
8. Exécuter typecheck, build, tests ciblés, tests de sécurité et non-régression.
9. Ouvrir une PR dédiée ; aucune fusion ni migration de production sans contrôles complets et autorisation OWNER applicable.

## Exigences de validation

- Un utilisateur non formateur ne peut pas appeler les API privées du formateur.
- Un formateur ne peut lire ou modifier que son propre profil, ses pièces, son calendrier et ses missions.
- Une entreprise ne peut consulter que ses sessions et ses salariés.
- Les indisponibilités ne sont jamais révélées par les API publiques, les réponses de matching, les exports ou les journaux accessibles aux rôles non autorisés.
- Les certifications non vérifiées, refusées ou expirées ne sont pas présentées comme valides.
- Un ADMIN ne peut pas vérifier une certification si cette décision est réservée à l’OWNER.
- Les conflits de calendrier empêchent une double affectation.
- Les changements restent compatibles avec les fonctionnalités existantes des Pôles 1 et 2.

## Séparation des projets

Studio Event 59 conserve son périmètre événementiel : artistes, DJ, prestataires, prestations, demandes clients, appels d’offres, réservations et disponibilités événementielles. Il ne reçoit pas l’espace formation, les certifications pédagogiques ni la gestion des apprenants du Pôle 3.

Les dépôts, bases, migrations, secrets, permissions et déploiements des deux plateformes restent totalement séparés.

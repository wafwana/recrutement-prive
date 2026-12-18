# Continuité assistants et développeurs — Recrutement Privé

Guide de reprise unique. À lire avant tout chantier, avec le cahier des charges
(`docs/CAHIER_DES_CHARGES.md`, `docs/CAHIER_DES_CHARGES_FONCTIONNEL.md`),
`docs/PROJECT_GOVERNANCE.md` et le référentiel de coordination
`docs/operations/COORDINATION-ASSISTANTS.md` (branche documentaire dédiée).

## Architecture et périmètre
- Next.js, React, TypeScript, Prisma, PostgreSQL, Auth.js, Vercel, GitHub ;
  fournisseurs IA Gemini/OpenAI-compatibles sous garde-fous de confidentialité.
- Rôles : OWNER, ADMIN, CONSULTANT, ENTREPRISE, CANDIDAT. Aucun rôle ajouté,
  aucune refonte d'authentification sans décision OWNER explicite.
- Trois projets strictement séparés : Recrutement Privé, Studio Event 59, DTA.
  Dépôts, bases, migrations, permissions et déploiements indépendants ; aucun
  transfert de code ou de configuration sans demande explicite. Les documents
  Studio Event 59 (dont la licence de spectacle PLATESV) ne concernent pas
  Recrutement Privé.

## Pôles
- Pôle 1 : recrutement, chasse de têtes, CVthèque, matching, sourcing, taxonomie,
  notifications, assistant. À terminer intégralement et vérifier en production.
- Pôle 2 : solutions technologiques et plateformes sur mesure.
- Pôle 3 : formation et accompagnement IA.
- Pôle 4 : aucune définition dans `docs/` ni `app/` au 16/12/2026 ;
  périmètre à définir par l'OWNER, ne pas inventer.
- Un pôle n'est terminé que fonctionnel et exploitable, pas code consolidé.

## Règles de travail en vigueur
- Autonomie de développement, interdiction de fusion (directive OWNER 16/12/2026) :
  branches nécessaires sans multiplication, fichiers, fonctionnalités, corrections,
  tests, documentation, commits/push sur branches de travail, PR propres à jour,
  CI/builds, migrations préparées non appliquées, prévisualisations.
  Interdits sans approbation OWNER : fusionner une PR, modifier `main`, déployer
  en production, supprimer donnée ou fonctionnalité, toucher aux droits
  OWNER/ADMIN, transférer une propriété, migration destructive en production,
  secrets/facturation/comptes externes.
- Gouvernance OWNER absolue : aucun compte OWNER créé/modifié/remplacé par un
  assistant, un seed ou un script ; seul l'OWNER humain désigne les ADMIN.
- Anti-doublons : vérifier documents, conversations accessibles, GitHub et
  documentation avant toute demande ; ne jamais redemander une pièce déjà transmise ;
  ne pas réutiliser une ancienne information sans validité vérifiée.
- Construire les fonctionnalités manquantes, pas seulement corriger ; conserver
  l'existant validé et le HERO ; corriger à la source ; pas de branches parallèles
  injustifiées ; quota optimisé par regroupement ; rapports non répétitifs.
- Aucun CV ni donnée personnelle vers un fournisseur d'IA sans consentement,
  minimisation et liste blanche. Aucun secret dans le code ou les chats.
- Distinguer toujours : en production / fusionné / développé / testé / simplement prévu.
  Un contrôle non exécuté n'est jamais présenté comme réussi.

## État des lots au 16/12/2026 (à revérifier avant chaque chantier)
- `main` : 75c56e26 ; #452 matching, #453 intelligence CV et validation candidat,
  #454 sourcing français et notifications fusionnés par l'OWNER.
- PR en attente de décisions OWNER : #447 consentement et vérification d'email
  (migration additive production + configuration email), #450 anti-boucle import
  d'offres, #451 ClamAV (preuve du service production).
- #441, #442, #436 supersédées : à fermer comme reprises, jamais fusionnées séparément.
- Documentation : inventaire et projets dans `docs/legal/`, `docs/guides/`,
  `docs/README-DOCUMENTATION.md` ; aucun texte juridique validé à ce jour.

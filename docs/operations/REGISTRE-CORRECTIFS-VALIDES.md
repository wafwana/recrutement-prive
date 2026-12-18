# Registre des correctifs validés — Recrutement Privé

> **Checkpoint commun obligatoire pour tous les agents, automatisations et conversations.** Consulter ce fichier avant de déclarer un incident actif, de modifier du code ou de relancer un correctif.
>
> Dernière mise à jour du registre : **5 décembre 2026**. L'instantané du 16 octobre ci-dessous est conservé comme référence historique ; l'état courant est consigné dans la section suivante.

## État de livraison courant — 5 décembre 2026

- Dépôt : `wafwana/recrutement-prive`, branche `main`.
- Dernier SHA de `main` : `e996654474e4f8840c4cae266df644ecb5c6455a`.
- Déploiement de production de ce SHA : en cours de construction/attente Vercel au moment de cette mise à jour ; ne pas le déclarer READY avant confirmation.
- **Sourcing avec validation humaine** : [PR #397 fusionnée](https://github.com/wafwana/recrutement-prive/pull/397), merge SHA `4910c5cf46832f122e3de61b9a8bf1f5aaf1bcbc`, déploiement production READY `dpl_C1G84GcuYpVmRW13R88Q25Twiup1`. Les prises de contact automatiques sont désactivées ; les messages sont préparés pour validation humaine.
- **Consentement candidat / divulgation d'identité** : [PR #398 fusionnée](https://github.com/wafwana/recrutement-prive/pull/398), merge SHA `e846d262a3fc8a1d70fddf3fb394c29e47517009`, déploiement production READY `dpl_FpxzWenrHLt2DMcY6vGn8sMJvijc`. La divulgation exige la demande du candidat concerné, la confirmation financière et une décision autorisée journalisée.
- **Schéma facturation et intelligence candidat** : [PR #401 fusionnée](https://github.com/wafwana/recrutement-prive/pull/401), merge SHA `89721bb00b638181746ff06600adf167b73f6aca`.
- **Workflows Prisma manuels** : [PR #402 fusionnée](https://github.com/wafwana/recrutement-prive/pull/402), merge SHA `818d2e239b5abe797a8980562abdb032a2736583`. Les workflows de contrôle/récupération Prisma utilisent Node 24.
- **Précontrôle Prisma production** : vérification en lecture seule effectuée sur la base de production. Le ledger confirme une seule entrée active et réussie pour `0010_mission_presentation_lock`, et une entrée réussie non annulée pour chacune des migrations `0011` à `0014`. Les enums, colonnes, index, clé primaire et clés étrangères attendus pour 0010 ont été vérifiés.
- **Migrations additives production** : les migrations `20261202000000_owner_quote_invoice_documents`, `20261202103000_billing_document_archive` et `20261203000000_candidate_intelligence_exploration` ont été préparées et testées sur une branche Neon temporaire, puis appliquées à la branche de production. Les tables, colonnes, index et relations attendus sont présents ; le backfill des paiements confirmés a été contrôlé. Les trois entrées correspondantes ont été enregistrées dans le ledger Prisma avec les checksums des fichiers du dépôt. Aucun reset ni DROP n'a été exécuté.
- **Facturation OWNER** : [PR #399 fusionnée](https://github.com/wafwana/recrutement-prive/pull/399), merge SHA `50e3ccb13cb3e8a099206a96fd551d0482801ce6`. Le code applicatif comprend devis, factures, acomptes, paiements, PDF et archivage immuable.
- **Dossier intelligent candidat OWNER** : [PR #400 fusionnée](https://github.com/wafwana/recrutement-prive/pull/400), merge SHA `e996654474e4f8840c4cae266df644ecb5c6455a`. Le feature flag `CANDIDATE_INTELLIGENCE_ENABLED=true` est configuré pour la production. Le dossier est réservé à OWNER ; l'exploration ne déclenche aucun contact externe automatique.
- **CI et contrôles OWNER** : CI et OWNER Compatibility Gate réussis sur les SHA des PR #399, #400 et #403 au dernier contrôle. Les previews Vercel #399 et #400 étaient READY ; le déploiement production du SHA final #400 reste à confirmer READY.
- Les anciennes PR #392, #393, #389 et #395 ont été fermées comme remplacées ; leurs branches et historiques sont conservés.
- **Sécurité fichiers/CV** : la PR #384 reste non fusionnée tant que l'analyse ClamAV fail-closed n'a pas de runtime/infrastructure disponible en production.
- **Validation métier réelle** : les smoke tests avec sessions authentifiées OWNER, candidat et entreprise restent à effectuer. Les CI et vérifications de schéma ne remplacent pas ces parcours.

**Règle de reprise :** ne jamais assimiler une migration présente dans Git à une migration appliquée en base. Les migrations ci-dessus sont maintenant appliquées et enregistrées ; toute nouvelle migration doit suivre le même contrôle préalable, une préparation isolée, un test, puis une application explicite.

## Référence de production vérifiée

- Second projet Vercel : `recrutement-prive-4swf`, déploiement `dpl_694AvcpmKVLocPtEWU2j3ksTYQVF`, état `READY`, même SHA fonctionnel.

- Dépôt : [wafwana/recrutement-prive](https://github.com/wafwana/recrutement-prive)
- Branche de référence : `main`
- SHA du dernier changement fonctionnel livré et validé sur `main` le 16 octobre 2026 : `bcc26485a4f248503bf0f06335aca55ae28a2f32`
- Déploiement Vercel de production du code fonctionnel de référence : `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE`
- État relevé : `READY` (cible `production`, sans erreur d’alias)
- SHA déployé : `bcc26485a4f248503bf0f06335aca55ae28a2f32`
- Domaine : [www.recrutement-prive.com](https://www.recrutement-prive.com/)

**Précaution :** cet instantané identifie le dernier SHA fonctionnel contrôlé et son déploiement `READY` au 16 octobre 2026. Les fusions de documentation ou autres changements ultérieurs peuvent faire avancer `main` et déclencher un nouveau déploiement. Avant d'annoncer l'état courant, relire les commits et les déploiements Vercel ; un statut historique `READY` n'est pas une preuve permanente.

## Correctifs résolus — ne pas les recommencer sans nouvelle preuve

| Sujet | Statut confirmé | Preuves / référence | Règle pour la suite |
|---|---|---|---|
| Reprise bornée des erreurs réseau Gemini | **Fusionné dans main et inclus dans le déploiement de production de référence**. Les tests dédiés existent et la CI/porte OWNER étaient vertes pour la livraison. | [PR #264 fusionnée](https://github.com/wafwana/recrutement-prive/pull/264), commit de fusion `ba350f91fdcc8397baea84dd419c26b07b80a358`; code `lib/ai/gemini.ts` (blob relevé `aada9a835214980f3efde92179f1b7d9168fa746`); tests `tests/gemini-retry.test.ts` (blob relevé `f59bb01f396247e2c83297aaed84b6efabf4ef03`). | Le code ne fait qu'une nouvelle tentative bornée pour les erreurs réseau transitoires, HTTP 429 et 500/502/503/504 ; il ne réessaie pas les erreurs permanentes 400/401/403/404. **Ne pas rouvrir ce chantier sur la seule base de l'ancienne PR #263.** Si un échec est reproduit à nouveau, relever l'heure, le SHA déployé, le statut HTTP non sensible et le scénario, puis ajouter un test ciblé avant de modifier le code. |
| Ancienne PR Gemini #263 | **Fermée car supersédée**, non fusionnée. | [PR #263 fermée](https://github.com/wafwana/recrutement-prive/pull/263) ; elle est remplacée par [PR #264](https://github.com/wafwana/recrutement-prive/pull/264), déjà fusionnée. | Ne pas utiliser son ancien état comme preuve d'un blocage actif. |
| Visibilité du médaillon RP Global Partners | **Fusionné et déployé** dans l'état de production de référence. | [PR #267 fusionnée](https://github.com/wafwana/recrutement-prive/pull/267), commit de fusion `bd46adf3388aa6a6abb3165d42fb4dbc2fdca545`; déploiement Vercel ci-dessus. | Le CSS place le médaillon en haut à droite, à l'intérieur du hero, conserve une taille responsive importante sur ordinateur et le maintient visible aux tailles tablette/mobile. Ne pas restaurer l'ancien `top: -88px`, ne pas le masquer sur mobile et ne pas réduire sa taille sans besoin prouvé. |
| Netteté de la skyline du Hero sur ordinateur | **Correction CSS fusionnée et déployée le 16 octobre 2026.** Les grands écrans utilisent maintenant la composition d’origine `rp-global-partners.jpeg` (environ 1366 × 768 px), découpée côté droit pour afficher la skyline approuvée sans l’étirer fortement ; le médaillon transparent reste séparé et le rendu tablette/mobile est conservé. La vérification visuelle manuelle sur plusieurs largeurs n’a pas été effectuée. | [PR #276 fusionnée](https://github.com/wafwana/recrutement-prive/pull/276), commit `9a474fec2074f64e7c4850588d614af43780e11d`; CI #1270, OWNER Compatibility Gate #595 et contrôles Vercel réussis ; déploiement `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE` `READY`. | Ne pas remplacer la composition validée par une skyline générique. Vérifier visuellement le rendu desktop aux largeurs 1181, 1440 et 1920 px avant de clore le contrôle visuel. |
| Cockpit OWNER — guide métier et listes entreprises/offres | **Fusionné et inclus dans la production actuelle.** La page OWNER affiche le parcours CV → bibliothèque → métiers/dossiers → sourcing → matching → entreprises et les listes d’aperçu à partir des données déjà chargées. Deux compteurs pointent vers les sections opérationnelles plutôt que vers des routes de liste inexistantes. Aucun changement de rôle, permission, donnée ou schéma. | [PR #274 fusionnée](https://github.com/wafwana/recrutement-prive/pull/274), commit `a852516182b4d9cf5534442c05219cfd4d2d3c09`; CI #1267 et OWNER Compatibility Gate #592 réussis. La livraison est incluse dans le SHA fonctionnel de production `bcc26485a4f248503bf0f06335aca55ae28a2f32`, déploiement `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE` `READY`. L’ancienne PR #268 a été fermée comme remplacée. | Réutiliser les routes existantes. Le guide ne remplace pas les tests en session réelle OWNER/candidat/entreprise. |

| Cron global-jobs : durée bornée et rotation persistante des sources | **PR #288 fusionnée et incluse dans le code fonctionnel de production READY**. Chaque invocation sélectionne une seule source configurée et traite au maximum deux offres ; le curseur progresse aussi après échec d'une source. | [PR #288 fusionnée](https://github.com/wafwana/recrutement-prive/pull/288), merge SHA `34882bef037f99f6b52b071ed03739044b7dd4b6`; dernier déploiement fonctionnel contrôlé `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE` `READY` sur SHA `bcc26485a4f248503bf0f06335aca55ae28a2f32`. CI, OWNER gate, verify et deux statuts Vercel ont réussi. | Observer un cycle programmé et ses logs pour confirmer le checkpoint et la rotation métier en conditions réelles. Ne pas déclencher manuellement le cron de production avec le secret réel et ne pas changer les horaires ou le schéma Prisma. |

| Accès direct à la base des candidats depuis le cockpit OWNER | **Fusionné dans main et déployé en production READY**. Le compteur compte désormais les comptes actifs `CANDIDAT` ; le lien ouvre une page dédiée réservée à OWNER, et les documents restent accessibles via l'API protégée existante. Les tests en session OWNER réelle restent à faire. | [PR #291 fusionnée](https://github.com/wafwana/recrutement-prive/pull/291), merge SHA `8d65b516ded5afb088ad4a066231ac3090251b43`; CI, OWNER Compatibility Gate, verify, typecheck/build et deux contrôles Vercel réussis. Déploiement `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE` `READY`, alias publics présents, `aliasError` nul. | Vérifier en session OWNER que le compteur correspond aux comptes réels et que le dossier candidat/documents suit l'API protégée. Ne pas reprendre l'ancienne PR #76, qui est basée sur un commit obsolète. |

| Configuration sûre des sources candidats | **Fusionnée et incluse dans le code fonctionnel de référence**. Les sources sauvegardées sont réellement utilisées ; la configuration définie par l'environnement serveur n'est pas éditable en base ; les journaux d'audit n'enregistrent plus les chemins/paramètres sensibles des URL. | Commit `0a4553b90e69fe411b8de9e92996a1156a363cb2`; test `test:candidate-sourcing-config`, présent dans la CI normale et la porte OWNER. | Si une source paraît absente, vérifier la priorité entre variables d'environnement et configuration sauvegardée, puis les hôtes effectivement configurés ; ne pas écrire de secrets d'URL dans les logs. |
| Navigation de travail OWNER persistante | **Fusionnée dans main ; le test automatisé des 33 destinations est vert.** Le menu reste visible sur les écrans connectés et l'écran de permissions historique, et n'est rendu que pour le rôle OWNER. | [PR #295 fusionnée](https://github.com/wafwana/recrutement-prive/pull/295), merge SHA `909f6d23ad3e58a1d3de7ec14f5ce49489c28bfe`; test `test:owner-workspace-navigation`; déploiement applicatif de référence `bcc26485a4f248503bf0f06335aca55ae28a2f32`. | Vérifier en session OWNER réelle sur ordinateur et mobile : état actif, accès rapide, ouverture du menu détaillé, page `/owner/permissions` et retour vers le cockpit. Les garde-fous des pages/API restent la seule source d'autorisation. |
| Partenaires & Sources — découverte de répertoire | **Fusionnée dans main et incluse dans le code fonctionnel de référence.** L'UI décrit honnêtement le catalogue institutionnel, sépare le total de fiches des résultats filtrés, permet de réinitialiser les filtres, fournit un état `aria-live` et bloque un deuxième clic d'import pendant la session. Ce n'est pas une collecte Web directe. | [PR #296 fusionnée](https://github.com/wafwana/recrutement-prive/pull/296), merge SHA `bcc26485a4f248503bf0f06335aca55ae28a2f32`; test `test:partner-sourcing-usability`; CI, OWNER gate et deux previews verts avant fusion. | Vérifier le filtre par pays/catégorie/texte, le bouton de remise à zéro et l'état d'un partenaire déjà importé. Reconfirmer ses coordonnées sur le site officiel avant contact. |

| Sourcing FR, signaux non consentants et notifications (P1 lot 3) | **Code préparé sur branche `feat/p1-sourcing-fr-notifications`, non fusionné au moment de l'inscription.** Connecteur France Travail officiel inactif sans identifiants serveur (aucun scraping), GitHub/Stack Overflow retirés des sources candidat par défaut, signaux publics `NOT_CONSENTED` non contactables à rétention 90 jours purgée par cron, mapping pays/ville et déduplication corrigés, logs cron structurés, notifications email candidat/entreprise (inscription, candidature, matching, présentation, décision, message) avec préférences, désinscription signée et anti-spam. Aucune migration. | `docs/operations/SOURCING-FR-NOTIFICATIONS.md` ; tests `tests/sourcing-fr-notifications.test.ts` (`npm run test:sourcing-fr-notifications`). | Ne pas réintroduire de profil public non consenti comme candidat contactable. Activation France Travail = identifiants OWNER sur francetravail.io. In-app générique = migration à décider séparément. Vérifier les logs cron réels en production après déploiement. |
| Recherche d'offres candidat + feedback matching (Pôle 1, lot A) | **Code préparé sur branche `feat/p1-candidat-recherche-offres-feedback` depuis `main` `75c56e26875e`, non fusionné au moment de l'inscription.** Page `/espace/candidat/offres` réservée au candidat connecté propriétaire : filtres mot-clé, secteur/sous-catégorie par codes taxonomie, localisation, score minimum, tri score/date ; scores expliqués du moteur unifié, compétences correspondantes/écarts, critères absents, détail et candidature directe existante ; offres publiques inchangées. Feedback : écartement avec motif en liste fermée + commentaire borné, réversible, section dédiée, masqué des recommandations ; persistance `SystemSetting` existante (clé par candidat), aucune migration, motif interne jamais transmis à l'entreprise, aucune décision automatique, audit codé sans commentaire. | `docs/guide-candidat-recherche-offres.md` ; tests `tests/candidate-job-search-feedback.test.ts` (`npm run test:candidate-job-search`, ajouté à la CI verify). | Fusion uniquement par l'OWNER après CI verify + OWNER Gate + Vercel Preview verts sur le head exact ; vérifier ensuite le parcours en session candidat réelle (recherche, écartement, réaffichage) et le SHA déployé séparément. |

## Travaux encore non confirmés — ne pas les présenter comme résolus

| Sujet | État vérifié au 16 octobre 2026 | Prochaine action correcte |
|---|---|---|
| Seed ADMIN : identifiants par défaut codés en dur (P0 n°1) | **Anomalie confirmée dans le code de `main` le 16 décembre 2026** : `prisma/seed.ts` prévoyait une adresse et un mot de passe ADMIN de repli si `DEMO_ADMIN_EMAIL`/`DEMO_ADMIN_PASSWORD` étaient absents, avec un `upsert` pouvant créer le compte ou réécrire mot de passe et rôle. Correction préparée sur la branche `fix/p0-seed-admin-sans-defaut` (aucun identifiant par défaut, refus si configuration incomplète, compte existant jamais modifié, aucune création ni modification de compte OWNER par le seed (refus explicite si des variables de provisionnement OWNER sont présentes, avant toute écriture)), tests `tests/seed-admin-provisioning.test.ts`. **Non fusionné, non déployé ; état de la production non vérifié** (présence des variables, comptes ADMIN existants, historique d'exécution manuelle du seed). | Validation OWNER, puis fusion et déploiement selon le processus normal ; côté OWNER, vérifier en production la présence (pas les valeurs) des variables, la liste des comptes ADMIN et décider d'une éventuelle rotation. |
| Correctif de sécurité Next.js bloquant la CI de #373 | **PR #374 fusionnée dans main** (merge SHA `99e48a8c54e419d21a0de5aca5cba92ac2e001a2`). La mise à jour Next.js 15.5.29 est intégrée ; le statut de déploiement de production doit être vérifié séparément. La CI de #373 échoue sur `npm audit` pour Next.js 15.5.28 ; la mise à jour proposée vers 15.5.29 est limitée aux dépendances. | Vérifier CI, porte OWNER et previews sur la PR dédiée, puis suivre les règles de restauration et de déploiement avant intégration. Reprendre ensuite #373 depuis le `main` actualisé ; cette mise à jour ne corrige pas les autorisations ADMIN. |
| Cockpit ADMIN : périmètre des comptes candidats (#371) | **Correction en cours de reprise depuis main actualisé.** Le droit `CANDIDATES_VIEW` doit limiter la liste ADMIN aux comptes `CANDIDAT`, sans changer la vue OWNER. | Vérifier CI, contrôle OWNER et preview sur la nouvelle PR ; ce correctif ne valide pas toutes les permissions ni les API. |
| Vérification visuelle du Hero et photos premium des secteurs/métiers | **Correction technique de netteté desktop livrée par la PR #276.** Reste à confirmer le rendu réel du Hero sur grand écran et à traiter les photographies premium des secteurs/métiers demandées dans l’issue #49. Les anciens fichiers `ai-human.jpeg`, `cabinet-office.jpeg`, `enterprise-handshake.jpeg` et `hero-portrait.jpeg` sont des fichiers image invalides/tronqués ; `maquette-reference.png` contient du texte de référence, pas une vraie image PNG. Aucun de ces fichiers ne doit être utilisé comme image active. | Vérifier visuellement le site sur ordinateur/tablette/mobile ; préparer de vrais assets autorisés et adaptés aux familles métiers via une PR dédiée, sans image générique de remplacement. Corriger aussi le README des visuels pour qu’il reflète les assets réellement utilisés. Ne pas reconstruire le Hero ni modifier les parcours. |
| Executive Search & Secure Interview Center | **Corrigé dans le code et inclus dans la production fonctionnelle de référence**. Les sept onglets sont présents depuis la PR #270 et la PR #290 ajoute les actions prioritaires dynamiques et les raccourcis entre sections. Le cockpit est inclus dans le SHA fonctionnel `bcc26485a4f248503bf0f06335aca55ae28a2f32` (`READY`, déploiement `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE`). **Le test manuel avec une session OWNER authentifiée reste non vérifié.** | [PR #270 fusionnée](https://github.com/wafwana/recrutement-prive/pull/270), commit fonctionnel `850014fc0730a03a2b0cc5739ae628ada5dfa7f2`; `app/espace/owner/contacts-securises/page.tsx`, `ExecutiveSearchTabs.tsx`, `AuthorizationQueue.tsx`. | Ne plus traiter « aucun onglet exploitable » comme un blocage actif : la fonctionnalité a été livrée. Ne la rouvrir qu’en présence d’un échec reproduit sur le SHA déployé. Pour clore la vérification fonctionnelle, ouvrir la page en session OWNER et contrôler les onglets, filtres et autorisation/refus. |
| Matching direct candidat–offre et préparation de présentation confidentielle | **Fusionné et présent dans la production fonctionnelle de référence**. Livré par la PR #272, commit `fca6b07815272e854963a41a7801fc646b6a3d70`, puis accompagné des actions cockpit de la PR #290 ; présent dans le SHA `bcc26485a4f248503bf0f06335aca55ae28a2f32`, déploiement `dpl_FUUYbynnkvaNsBCt49vK1ygj2crE` `READY`. **Le test manuel avec session OWNER authentifiée reste non vérifié.** | [PR #272 fusionnée](https://github.com/wafwana/recrutement-prive/pull/272), commit `fca6b07815272e854963a41a7801fc646b6a3d70`; tests `tests/cv-matching-dashboard.test.ts`; API `app/api/owner/cv-matching/route.ts`; interface `app/espace/owner/cv-matching/page.tsx`. | Les propositions sont présentées dans les deux directions, sans noms/e-mails directs. L’Owner (ou un Admin doté explicitement de `PRESENTATIONS_MANAGE`) décide d’ouvrir une présentation confidentielle ; score et doublon sont revérifiés côté serveur, la décision est auditée et aucun contact externe n’est envoyé automatiquement. Une session OWNER réelle reste nécessaire pour vérifier affichage, filtres, présentations, doublons et anonymat. |

| Matching unifié et explicable Pôle 1 (Lot 1) | **Fusionné le 16/12/2026, PR #452, main `5468c9bc`, CI verify + OWNER Gate + Vercel verts sur head `8c4324ab`.** Moteur unique candidat/entreprise/consultant/OWNER, aucun point gratuit pour offre sans critères, compétences par tokens/synonymes, mobilité rayon/temps de trajet calculée, correspondances partielles visibles côté candidat. Réaligné sur `main 28049345` (Lot 4 #455 préservé, 21 fichiers identiques à main, 3 fusions documentées, aucun mélange avec #453/#454), head réaligné `244d689f`. Validations réellement obtenues : tests locaux matching-unified 24/24, taxonomy-assistant-lot4 10/10, sector-visuals 4/4, assistant-navigation 10/10, candidate-flow 8/8, gouvernance OWNER 3/3 et 9/9, typecheck OK, Vercel Preview success. Cause des échecs CI initiaux identifiée : test statique `owner-candidates-directory` exigeant les IDs bruts, corrigé en assertions codes résolus serveur sans IDs bruts, annuaire OWNER protégé, 9/9. Déploiement production à vérifier par SHA après fusion. | PR #452, branche `feat/p1-matching-unifie-explicable` ; tests `tests/matching-unified.test.ts`. | Ne pas réintroduire de second moteur ni de points par défaut ; critère absent = non évalué et expliqué. Fusion uniquement CI complète + OWNER Gate verts sur head exact, puis vérification déploiement production et SHA. |
| Intelligence CV structurée et validation candidat Pôle 1 (Lot 2) | **En PR #453, réaligné sur main `5468c9bc` le 16/12/2026, non fusionné à ce stade.** Extraction locale par secteurs, expériences/formations/certifications/langues structurées, proposition en attente de validation candidat corrigeable, fin de la fusion automatique silencieuse, CV scanné en état différé explicite, aucun envoi à un fournisseur. Fusion uniquement CI complète + OWNER Gate verts sur head exact, puis vérification déploiement. | PR #453, branche `feat/p1-cv-intelligence-validation` ; tests `tests/cv-profile-proposal.test.ts`. | Ne jamais réintroduire de fusion automatique silencieuse du profil ; validation candidat propriétaire obligatoire et auditée. |
| Module téléphonie standard / ancienne PR #146 | **Non livré dans main ; PR #146 clôturée sans fusion après revue.** La page `/qui-sommes-nous` est déjà présente dans `main`. Le diff téléphonie ajoute une migration SQL, mais le `schema.prisma` courant ne déclare pas `TelephonyConfig`, `TelephonyPermission`, `CallLog` ou `VoicemailMessage`, et le diff n’ajoute pas de route téléphonie dédiée. La PR #146 est non fusionnable et mélange 181 fichiers. | Reprendre dans une PR dédiée après définition du fournisseur et du contrat fonctionnel (appels entrants/sortants, routage/IVR, messagerie vocale, permissions, journalisation et rétention des numéros). Aucun abonnement/achat sans autorisation explicite. |
| Lot 4 Pôle 1 — Taxonomie unifiée et assistant dossier | **Préparé sur la branche `feat/p1-taxonomie-assistant` depuis `main` `2361bc2f`, fusion et déploiement à confirmer par SHA.** Liste publique unique accueil/offres (codes de secteurs racines, 7 langues), codes taxonomiques uniquement sur profils candidat et espaces entreprise/OWNER (résolution serveur, IDs DB internes, aucune migration), assistant dossier local fondé sur données réelles selon le rôle, aucune donnée personnelle vers un fournisseur externe. Tests : `test:taxonomy-assistant-lot4`, `test:taxonomy-cv-protection`, `test:sector-visuals`, `test:workspace-assistant-navigation`, gouvernance OWNER, `test:candidate-flow`, typecheck et build locaux. Le matching candidat/consultant (codes sous-catégories) reste le périmètre de la PR #452, non touché ici. | Vérifier CI verify + OWNER Gate sur le head exact avant fusion squash ; après fusion, relever le SHA de `main` et le déploiement Vercel séparément, puis tester en sessions réelles candidat/entreprise/OWNER. |
| Smoke tests candidat et entreprise de bout en bout | **Non vérifiés dans cette référence.** Les tests automatisés verts ne prouvent pas à eux seuls tous les parcours en conditions réelles. | Exécuter un scénario candidat authentifié (dépôt/analyse CV) et un scénario entreprise authentifié, avec les autorisations appropriées ; consigner le résultat réel et le SHA testé. Ne pas inventer de résultat si les identités ou accès ne sont pas disponibles. |

## Protocole obligatoire avant toute intervention

1. Lire ce registre et le [cahier des charges maître](../CAHIER_DES_CHARGES.md).
2. Lire le SHA de `main`, rechercher les PR ouvertes/fermées/fusionnées, les branches, les commits et les tests liés au sujet.
3. Pour chaque ancien problème signalé, vérifier s'il existe un correctif équivalent fusionné sous une autre PR ; vérifier le code/test courant et comparer les commits avec `main`.
4. Relever le SHA du déploiement public Vercel. Ne pas assimiler automatiquement un commit mergé, une preview `READY` et un test du domaine de production.
5. Si le correctif est valide et présent dans le SHA déployé, **ne pas le refaire**. Documenter le point comme résolu et avancer au prochain écart réellement prouvé.
6. Si une régression est démontrée, isoler le scénario qui échoue sur le SHA actuellement déployé et corriger cette cause racine seulement.
7. Mettre à jour ce registre dans la PR de travail lorsqu'un statut change. Toute modification doit suivre le processus normal de revue, de CI, de contrôle OWNER, de fusion et de vérification du déploiement.

## Règle de communication

Toujours distinguer :
- **Résolu dans le code** : la correction est dans les fichiers de référence.
- **Testé** : les contrôles ont réussi sur un SHA indiqué.
- **Déployé** : le SHA attendu est `READY` et sert le domaine voulu.
- **Vérifié en production** : le scénario réel a été exécuté et son résultat observé.

Une conversation ne doit jamais relancer un problème uniquement parce qu'une ancienne PR reste ouverte. Elle doit d'abord prouver que le défaut subsiste dans le code et le déploiement actuels.


## Registre maître de clôture — suivi sans oubli ni doublon

> Cette section est la source de suivi opérationnel. Avant de créer un ticket ou de recommencer une correction, comparer l'état de `main`, les PR/commits récents et les lignes ci-dessous. Le registre GitHub [issue #325](https://github.com/wafwana/recrutement-prive/issues/325) centralise les tickets de clôture, mais cette liste versionnée garde les preuves techniques et les tests à remettre à l'OWNER.

### Statuts et cases à cocher

- [ ] **À faire** — pas encore exécuté.
- [ ] **En cours** — travail actif sur une branche dédiée.
- [ ] **Bloqué** — obstacle, preuve et prochaine action documentés.
- [ ] **Corrigé** — code modifié, validation incomplète.
- [ ] **Contrôles techniques réussis** — CI/tests/typecheck/build et garde-fous sécurité/OWNER vérifiés sur le SHA cité.
- [ ] **Fusionné** — PR fusionnée et SHA de fusion noté.
- [ ] **Déployé** — SHA de fusion exact retrouvé dans le déploiement de production, statut READY vérifié.
- [ ] **À tester par l'OWNER** — étapes précises et résultat attendu fournis.
- [ ] **Validé en production** — test réel concluant documenté.
- [ ] **Terminé** — preuves complètes et aucun blocage critique restant.

Ne jamais cocher sans preuve. Le code fusionné, la CI verte, Vercel READY et le test réel en production sont quatre faits différents.

### Première action du nouveau registre : SIRET OWNER

- [x] **PR fusionnée** — [PR #323](https://github.com/wafwana/recrutement-prive/pull/323).
- [x] **Correctif code ciblé ajouté** — label/champ/bouton, bouton `type="button"`, retours d'état et erreurs, tests statiques.
- [ ] **SHA de production actuel confirmé** — les notifications Vercel sur la PR affichaient READY, mais cela ne prouve pas à lui seul le SHA actuellement servi sur le domaine de production.
- [ ] **À tester par l'OWNER** :
  1. Ouvrir le formulaire entreprise dans l'espace OWNER.
  2. Entrer un SIRET valide de 14 chiffres et cliquer « Préremplir ».
  3. Confirmer que les champs attendus sont remplis et que le formulaire n'est pas soumis automatiquement.
  4. Tester un SIRET mal formé, introuvable et une erreur réseau ; un message clair doit apparaître.
  5. Modifier les données préremplies et vérifier qu'elles ne sont pas validées automatiquement.
- [ ] **Validé en production** — à cocher seulement après le retour du test réel.

### Format obligatoire pour toute nouvelle ligne de suivi

`[ ] Identifiant | Fonctionnalité/parcours | Ticket/PR/commit | SHA contrôlé | Statut prouvé | Contrôles et preuves | Déploiement/SHA production | Test OWNER restant | Résultat/date | Blocage/prochaine action`

Une fonctionnalité livrée garde son identifiant lorsque l'on ajoute son test de production : ne pas créer une nouvelle tâche pour le même correctif. Si une ancienne issue est déjà résolue par un commit récent, lier la preuve et ne la rouvrir que si un échec actuel est reproduit.

### Règles de décision de fusion

- **Fusion possible après contrôles techniques** : correction circonscrite, diff relu, CI/tests pertinents réussis, typecheck/build validés, contrôle de non-régression et compatibilité OWNER/ADMIN passés, aucun risque de données/migration non maîtrisé. Les tests d'usage nécessitant le compte OWNER peuvent alors rester à faire après déploiement.
- **Fusion bloquée** : contrôle rouge/inconnu, régression probable, exposition de données, permission non sûre, risque sur OWNER, migration non réconciliée, absence de sauvegarde/restauration vérifiée ou dépendance de production incertaine.
- Ne jamais éditer `main` directement, ne jamais fusionner aveuglément une branche ancienne, ne jamais prétendre qu'une tâche est terminée sans preuves alignées sur le SHA.


### Boucle de retour utilisateur — défauts signalés après les tests

**Règle : le signalement d'un échec ouvre le travail de correction, il ne crée pas une action indépendante si le même identifiant existe déjà.**

Statut normalisé supplémentaire :
- [ ] **Échec du test utilisateur — à corriger** : le test réel a échoué ; conserver la fonctionnalité dans le registre, noter le symptôme et assigner la prochaine action technique.

Pour chaque retour de l'OWNER ou d'un utilisateur autorisé :
1. conserver l'identifiant de suivi original et inscrire le test effectué, l'environnement, le résultat observé, le résultat attendu et la date ;
2. lier un ticket/issue de correction à cet identifiant si nécessaire ; vérifier d'abord qu'aucun ticket équivalent n'existe ;
3. examiner le SHA de production réellement servi et reproduire l'échec avant de modifier le code ;
4. corriger sur une branche dédiée et ajouter un test de non-régression reproduisant le défaut ;
5. vérifier CI/tests, typecheck/build, droits, isolation des entreprises et compatibilité OWNER/ADMIN selon le périmètre ;
6. fusionner la correction sûre, confirmer le déploiement du SHA exact, puis donner à l'OWNER une checklist de retest courte ;
7. ne passer à **Validé en production** qu'après un retest réel concluant.

Format du retour :
`Date | Identifiant de suivi | Environnement/SHA si connu | Parcours et étapes | Résultat observé | Résultat attendu | Message d'erreur non sensible | Statut | Ticket/PR de correction | Retest`

L'utilisateur n'a pas à diagnostiquer la cause technique : il décrit ce qui se passe et, si possible, fournit le message d'erreur ou une capture sans données sensibles. L'équipe doit déterminer la cause, corriger et débloquer le parcours. Ne jamais demander un mot de passe, une clé API, un token ou un document personnel complet pour reproduire un incident.


## Registre des décisions de référence

Ce registre documente les décisions validées qui gouvernent le projet. Il complète le registre des tâches sans le remplacer. Toute décision doit être consultée avant une évolution susceptible de la modifier.

Format obligatoire d'une entrée :
`DEC-ID | Date | Décision exacte | Statut | Périmètre | Motif | Impacts/exigences liées | Tickets/PR/commits/tests | Décision remplacée ou remplaçante | Preuve de validation`

Règles :
- Distinguer clairement proposition, décision à confirmer et décision validée.
- Ne pas transformer une discussion en décision sans validation explicite.
- Ne pas modifier silencieusement une décision validée ; faire apparaître tout conflit et obtenir un nouvel arbitrage lorsque nécessaire.
- Conserver les anciennes décisions remplacées et l'explication du changement.
- Relier chaque décision aux tâches et preuves d'acceptation concernées ; rechercher les entrées existantes avant de créer une nouvelle.
- Garder les registres et les ressources de chaque plateforme séparés. Le principe de gouvernance est commun, les projets ne sont pas fusionnés.

### DEC-RP-001 — Suivi durable des décisions et du travail
- Date : 2026-10-28
- Décision : toute décision validée doit être consignée comme référence durable, et non considérée comme une simple discussion.
- Statut : validée par l'utilisateur ; intégration documentaire en cours dans cette PR.
- Périmètre : Recrutement Privé ; méthode à reprendre dès la création des cahiers des charges de référence des autres plateformes, dans leurs propres documents et registres.
- Conséquences : identifiants stables, historique, liens vers exigences/tickets/PR/tests, prévention des doublons, procédure de correction et retest jusqu'à validation réelle.
- Référence : PR #326 ; issue de pilotage #325.
- Vérification documentaire : à confirmer après fusion ; ne pas considérer cette entrée comme livrée avant cette preuve.

## Pôle 2 — Demande entreprise qualifiée et propositions visibles (17/12/2026)

- État : construit localement, PR à publier, non fusionné, production non vérifiée.
- Périmètre : qualification indicative en listes fermées sur la demande entreprise existante, notification OWNER et audit à la soumission, propositions approuvées visibles côté entreprise sans chiffrage interne, statuts client en français, guide entreprise. Aucun tarif, délai ni clause inventés ; conditions par devis, décision OWNER.
- Preuves locales : `test:pole-2-client-request`, typecheck et build à confirmer dans la PR.

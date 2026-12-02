# Gouvernance IA — Gemini gratuit

## Périmètre
Recrutement Privé et le Pôle 2 partagent le socle IA existant du dépôt. Cette évolution ne crée pas un second client Gemini et ne modifie ni les données, ni les rôles, ni les permissions OWNER/ADMIN.

Cette politique locale s'inscrit dans le standard commun applicable à toutes les plateformes actuelles et futures : `docs/AI-PLATFORM-STANDARD.md`.

## Règle de coût
- Utiliser exclusivement Google AI Studio Free Tier.
- Le seul modèle autorisé par le code de cette intégration est `gemini-3.5-flash-lite`.
- Ne jamais activer une facturation Google Cloud pour ce fournisseur.
- Ne pas configurer de mécanisme de bascule vers une API ou un modèle payant.
- En cas de quota, de refus de quota ou d'indisponibilité, arrêter l'appel IA et utiliser le comportement métier/local déjà prévu.
- Une clé API ne prouve pas à elle seule que le projet Google est en Free Tier. Le propriétaire du projet Google doit vérifier que la facturation n'est pas activée.

## Configuration
- `AI_PROVIDER=gemini`
- `GEMINI_API_KEY` : secret dans l'environnement d'exécution uniquement.
- `GEMINI_MODEL` : doit rester strictement égal à `gemini-3.5-flash-lite`; tout autre modèle est refusé avant réseau.

## Confidentialité
La politique existante `lib/ai/privacy.ts` reste la source de vérité. Les fichiers CV et pièces jointes restent interdits à Gemini gratuit. Seuls les champs explicitement autorisés et reconstruits par allowlist peuvent être transmis. Aucun texte brut, donnée nominative de candidat, coordonnées, identifiant interne ou donnée confidentielle d'entreprise ne doit être envoyé.

## Assistant conversationnel intégré — Pôle 1
- Le widget est disponible dans les espaces OWNER, ADMIN, CONSULTANT, ENTREPRISE et CANDIDAT; l'API détermine le rôle depuis la session Auth.js et relit les permissions ADMIN côté serveur.
- Le texte libre est classé localement et n'est jamais inclus dans la requête Gemini. Seuls un thème fixe issu d'une allowlist et la langue d'interface sont transmis après validation par `lib/ai/privacy.ts`.
- L'assistant n'accède à aucun dossier, CV, message, compte financier ou donnée d'entreprise, ne conserve pas les conversations et n'exécute aucune action métier. Les raccourcis retournés sont filtrés selon le rôle et les permissions, puis pointent uniquement vers des parcours internes existants.
- Sans clé Gemini ou en cas d'indisponibilité, une réponse locale déterministe reste disponible. Aucun fournisseur payant n'est utilisé.
- Ce premier périmètre fournit des conseils généraux et une navigation guidée; l'analyse locale de documents, la préparation de propositions et toute action métier restent hors de ce périmètre et nécessitent une intégration contrôlée distincte.

## Assistant candidat — périmètre fonctionnel
L'assistant de l'espace candidat doit être un accompagnateur facultatif, accessible sans devenir une condition d'inscription, de dépôt de CV ou d'accès aux offres.

Fonctions prévues :
1. Guider le candidat étape par étape pendant la création de son compte et la complétion de son profil, sans demander ni collecter à nouveau les informations déjà présentes.
2. Expliquer les champs du formulaire et signaler les éléments manquants; le candidat conserve la main sur chaque saisie et validation.
3. Aider à structurer un CV, organiser les rubriques, corriger l'orthographe et améliorer la formulation des expériences et compétences déclarées.
4. Proposer des formulations adaptées à un métier ou à une offre, sans inventer de diplôme, certification, expérience, employeur, date, compétence ou résultat.
5. Permettre au candidat de prévisualiser, modifier et valider lui-même chaque proposition avant toute sauvegarde ou remplacement de son CV.
6. Fournir des conseils généraux sur la recherche d'emploi, les entretiens et la présentation professionnelle.

## Confidentialité de l'assistant candidat
- Avant la première utilisation de l'assistant et dès l'entrée dans l'espace candidat, afficher une information claire sur la confidentialité, l'usage des données et les limites de l'IA.
- Expliquer explicitement que les CV, coordonnées, données nominatives, pièces jointes et informations personnelles ne sont pas transmis à Gemini Free Tier.
- Ne jamais transmettre un CV réel ou un extrait permettant d'identifier le candidat à Gemini Free Tier, même après simple masquage du nom si d'autres identifiants subsistent.
- Les suggestions Gemini doivent s'appuyer sur des consignes générales, exemples fictifs ou contenus synthétiques autorisés. Le traitement du CV réel reste dans l'environnement de la plateforme via les outils locaux/autorisés.
- Ne pas demander un consentement global ou forcé pour accéder aux fonctions essentielles; l'assistant est facultatif.
- Ne jamais conserver ou réutiliser les conversations pour enrichir un profil candidat sans information et base juridique appropriées.

## Assistant OWNER — périmètre fonctionnel
- L'OWNER dispose de l'assistant le plus complet et peut demander des informations ou déclencher des fonctions sur l'ensemble des modules de Recrutement Privé, dans la limite des règles de sécurité et des validations humaines requises.
- Le périmètre OWNER est déterminé exclusivement par la session authentifiée et le rôle OWNER vérifié côté serveur. Un rôle, un identifiant ou une permission transmis par le navigateur ne constitue jamais une preuve d'autorisation.
- Les consultations et actions sensibles doivent utiliser les services métier existants, être journalisées et rester soumises aux confirmations et contrôles déjà prévus.
- L'assistant ne modifie jamais de lui-même les rôles, permissions, identifiants, paramètres de sécurité, secrets ou données OWNER. Il ne peut ni désigner ni créer un ADMIN, ni modifier ou révoquer un OWNER.
- « Accès global OWNER » signifie accès aux modules de la plateforme selon les droits OWNER existants, et non accès aux dépôts, bases ou secrets des autres plateformes du portefeuille.

## Assistant ENTREPRISE — périmètre fonctionnel
- L'assistant accompagne les utilisateurs ENTREPRISE dans leurs propres parcours : compréhension des fonctions, préparation des offres, suivi des recrutements et consultation des informations autorisées.
- L'entreprise active est déterminée côté serveur à partir de la session et de l'adhésion active de l'utilisateur. Un `companyId` fourni par le navigateur ne permet jamais de changer de périmètre.
- Toutes les lectures et écritures sont limitées aux données de l'entreprise authentifiée. Aucune donnée d'une autre entreprise, aucun dossier candidat non autorisé et aucune note interne OWNER ne sont exposés.
- Toute action qui crée, modifie, publie, contacte, facture ou engage l'entreprise exige les permissions métier existantes et, lorsque nécessaire, une confirmation explicite de l'utilisateur.
- Les conversations et propositions ne doivent pas devenir un canal de partage de données entre entreprises.

## Autorité des permissions et architecture commune
- Un seul client Gemini et un seul orchestrateur IA sont utilisés pour Recrutement Privé et le Pôle 2. Les assistants par profil sont des politiques/capacités appliquées autour de ce moteur, pas des moteurs séparés.
- Le serveur détermine le profil réel depuis la session Auth.js et les données persistées. Il ne fait jamais confiance au rôle, à l'identifiant utilisateur, à l'entreprise ou aux permissions déclarés par le client.
- OWNER : capacités OWNER existantes, vérifiées côté serveur.
- CANDIDAT : uniquement les données et opérations appartenant au compte candidat authentifié.
- ENTREPRISE : uniquement les données et opérations de l'entreprise active à laquelle le compte est effectivement rattaché.
- Étape ultérieure ADMIN : chaque capacité dépendra des permissions persistées attribuées par l'OWNER. Aucune permission n'est implicite.
- Étape ultérieure CONSULTANT : chaque capacité dépendra des missions, dossiers et outils effectivement attribués au consultant.
- Les permissions doivent être relues côté serveur au moment de chaque action sensible. Une permission absente, invalide ou impossible à vérifier entraîne un refus (fail-closed). Une révocation ou suspension doit bloquer immédiatement l'action suivante; aucun cache de session ne doit prolonger un droit retiré.
- Ajouter une permission peut rendre disponible une capacité déjà implémentée, mais ne crée jamais automatiquement une permission ni une nouvelle autorité.
- L'assistant ne peut jamais s'accorder des droits, modifier son propre périmètre, contourner une API métier ou transformer une réponse du modèle en autorisation.
- Les outils exposés au modèle doivent être une allowlist de fonctions métier. Chaque outil revalide indépendamment l'identité, le périmètre de données, la permission et les conditions d'exécution côté serveur.
- Les fonctions destructives, financières, contractuelles, de publication, d'envoi externe ou de modification d'accès restent soumises aux confirmations et validations humaines applicables.
- Seul l'OWNER conserve l'autorité de désigner, modifier, suspendre ou révoquer les ADMIN. L'ADMIN ne peut pas s'auto-promouvoir, créer un OWNER ou modifier/révoquer l'OWNER.

## Limites de données liées au Free Tier
- Les droits applicatifs ne signifient pas que les données personnelles ou confidentielles peuvent être envoyées au fournisseur.
- Les données réelles de CV, les coordonnées, les informations nominatives, les dossiers privés candidats, les notes internes OWNER, les données confidentielles d'entreprise et les secrets restent dans l'environnement Recrutement Privé.
- Les calculs, extractions, filtrages et contrôles qui nécessitent ces données sont exécutés localement dans la plateforme. Gemini ne reçoit que des consignes générales, des données publiques autorisées ou des données synthétiques/minimales validées par allowlist.
- Si une demande nécessite de transmettre à Gemini des données interdites, l'appel externe est bloqué et l'application utilise les traitements locaux disponibles ou explique la limite. Aucun contournement par pseudonymisation simple n'est permis.

## Pôle 2
Le Pôle 2 réutilise le même client IA contrôlé que Recrutement Privé. Il ne doit pas créer une intégration indépendante ni contourner les garde-fous de `lib/ai/privacy.ts`.

## Assistant du Pôle 2 — conseil en solutions technologiques
L'assistant du Pôle 2 doit aider les entreprises qui expriment un problème ou une idée numérique sans connaître précisément la solution technique à demander. Il ne doit pas exiger un cahier des charges complet au premier échange.

- Reformuler le besoin métier en termes simples et faire confirmer la compréhension.
- Poser progressivement les questions utiles : activité, utilisateurs concernés, problème actuel, processus à améliorer, contraintes, systèmes déjà utilisés, délais et enveloppe budgétaire si le client souhaite la communiquer.
- Détecter les besoins implicites possibles (application métier, portail client, automatisation, intégration, tableau de bord, espace collaboratif, modernisation ou accompagnement) sans présumer qu'ils sont nécessaires.
- Présenter plusieurs scénarios différenciés : solution minimale, solution équilibrée et évolution plus complète lorsque cela est pertinent. Pour chaque piste, expliquer les bénéfices, limites, dépendances, risques et éléments restant à confirmer.
- Distinguer le besoin indispensable, les améliorations recommandées et les options facultatives. Ne pas surdimensionner la solution ni promettre de délai, de prix ou de faisabilité sans étude.
- Construire un brief technique évolutif et validable par le prospect, puis le transmettre à l'équipe pour qualification et proposition commerciale.
- Ne pas exposer les données, architectures, références clients, tarifs négociés, identifiants ou informations confidentielles d'autres clients ou projets.
- Les demandes, documents, données d'entreprise, secrets, codes sources et informations confidentielles réels ne sont jamais transmis à Gemini Free Tier. Le conseil personnalisé sur ces éléments reste dans l'environnement autorisé de la plateforme ; Gemini ne peut fournir que des conseils généraux ou travailler sur des exemples synthétiques explicitement autorisés.
- L'assistant n'engage aucun devis, contrat, achat, déploiement, modification de production ou accès technique. Toute action de ce type exige une validation humaine et les autorisations existantes.

## Principe conversationnel commun
Pour les assistants RP et Pôle 2, partir de l'intention réelle de l'utilisateur, y compris lorsqu'elle est vague. Reformuler, proposer plusieurs pistes compréhensibles, expliquer les différences, poser une ou deux questions déterminantes à la fois, puis faire évoluer un brief que l'utilisateur peut corriger. Ne jamais inventer des informations factuelles ni rendre l'assistant obligatoire pour accéder aux fonctions essentielles.

## Activation et contrôle
L'activation réelle exige une clé Free Tier stockée dans les variables d'environnement sécurisées de déploiement. Avant toute activation en production, vérifier dans Google AI Studio/Google Cloud que le projet reste sans compte de facturation associé. Ne jamais tester avec des CV réels ou des données client.

## Verrouillage de la gratuité
La clé doit appartenir à un projet Google AI Studio explicitement affiché comme **Free Tier**, sans compte de facturation Google Cloud associé. Si un projet Google existant est déjà lié à la facturation, ne pas le réutiliser : créer un projet distinct sans compte de facturation et générer la clé dans ce projet. Ne jamais cliquer sur « Set up billing », « Upgrade » ou activer le prépaiement. Au quota atteint, laisser l'API renvoyer une erreur et conserver le fallback local.


## Assistant OWNER — devis, factures et catalogue commercial

L'assistant OWNER peut accompagner la gestion documentaire dans l'espace « Devis et facturation » de Recrutement Privé.

- L'OWNER peut demander en langage naturel de reformuler une désignation, proposer une clause, adapter une condition, ajouter une prestation ou proposer une nouvelle condition commerciale.
- L'assistant retourne une proposition structurée et un aperçu avant/après ; il ne modifie aucun document, tarif, clause, paramètre fiscal ou bancaire sans validation explicite de l'OWNER.
- Les documents, modèles, clauses et conditions sont versionnés. Le modèle de facture original approuvé est conservé comme référence non écrasable ; les devis réutilisent le même moteur documentaire et le même style sans créer une infrastructure parallèle.
- L'assistant ne fixe pas de prix de lui-même. Il consulte le catalogue commercial validé côté serveur ; si aucun tarif n'est enregistré, il propose « sur devis / tarif à définir » et laisse l'OWNER décider.
- Les gestes commerciaux sont des propositions contrôlées : le tarif catalogue reste intact, le calcul de remise est exécuté côté serveur, l'OWNER valide, et l'action est auditée. Les notes confidentielles et motifs internes ne sont jamais exposés au client.
- Gemini ne choisit pas le compte bancaire ni le régime fiscal. Ces paramètres sont sélectionnés par l'OWNER dans l'interface et seuls les paramètres sélectionnés sont injectés dans le document client.
- Gemini ne peut pas modifier une facture déjà émise ; une correction suit le processus comptable approprié.
- L'assistant ne peut pas supprimer ou contourner le paiement préalable obligatoire avant entretien, mise en relation ou communication de coordonnées candidat.
- Les données réelles de clients, coordonnées bancaires, identifiants, notes OWNER et données personnelles ne sont pas envoyées au Free Tier. Gemini ne reçoit que des consignes générales ou des données synthétiques autorisées par la politique de confidentialité existante.
- Les actions acceptées passent par une allowlist serveur, revalident la session et le rôle OWNER, puis inscrivent un événement d'audit. Aucun outil financier ou documentaire ne peut être exécuté sur la seule instruction textuelle du modèle.

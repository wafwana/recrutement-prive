# Gouvernance IA — Gemini gratuit

## Périmètre
Cette règle s'applique à toutes les plateformes de l'OWNER, actuelles et futures. Dans le dépôt Recrutement Privé, elle couvre également le Pôle 2, qui réutilise le socle IA existant sans dupliquer le client Gemini.

Plateformes actuellement recensées :
- Recrutement Privé et Pôle 2 — dépôt `wafwana/recrutement-prive`
- Studio Event 59 — dépôt `wafwana/studio-event-59`
- Diagnostique Téléradiologie Afrique — dépôt `wafwana/diagnostique-teleradiologie-afrique`

Chaque plateforme conserve son dépôt, ses environnements, ses secrets, ses données, ses droits d'accès, ses journaux et ses déploiements indépendants. Aucune base de données ni clé API ne doit être partagée entre plateformes.

## Règle de coût non négociable
- Gemini Google AI Studio Free Tier uniquement.
- Modèle autorisé dans cette intégration : `gemini-3.5-flash-lite` exclusivement.
- Aucun compte de facturation Google Cloud associé au projet utilisé pour la clé.
- Aucun abonnement, prépaiement, API payante ou bascule automatique vers un fournisseur payant.
- Au quota atteint, arrêter l'appel et utiliser le fallback local/déterministe existant. Ne jamais contourner le quota par paiement.
- Ne jamais cliquer sur « Set up billing », « Upgrade » ou activer une facturation.

## Configuration et secrets
- Utiliser `GEMINI_API_KEY` comme secret propre à chaque projet et à chaque environnement.
- Conserver la clé uniquement dans le gestionnaire de secrets de l'environnement d'exécution.
- Ne jamais placer la clé dans Git, une URL, un prompt, un journal ou un ticket.
- Activer Gemini uniquement après vérification que le projet Google AI Studio est bien Free Tier et sans facturation associée.
- Un projet Google distinct sans facturation doit être créé si le projet existant est déjà lié à un compte de facturation.

## Confidentialité
Le Free Tier peut traiter les contenus soumis selon les conditions de Google pour l'amélioration de ses produits. En conséquence, aucune donnée personnelle, nominative, confidentielle, contractuelle, candidate, CV, donnée de santé, dossier patient, image médicale, DICOM, compte rendu ou diagnostic ne doit lui être transmis. Seules des données publiques explicitement autorisées ou synthétiques, minimisées et reconstruites par allowlist peuvent être utilisées. Les garde-fous propres à chaque plateforme restent obligatoires et peuvent être plus stricts.

## Architecture et comportement de secours
- Réutiliser le client IA déjà présent lorsqu'il existe ; ne pas créer de second client concurrent.
- Respecter le langage, le framework et l'architecture propres à chaque plateforme.
- Échec fermé si le fournisseur est désactivé, la clé absente, le modèle non autorisé, la classification des données non permise ou le quota dépassé.
- Aucun fallback vers un modèle ou fournisseur payant.
- Préserver le traitement local/déterministe existant.

## Gouvernance des évolutions
Toute nouvelle plateforme doit intégrer cette politique dès son socle technique et son cahier des charges, avant tout appel réseau Gemini. Elle doit avoir :
1. son propre secret `GEMINI_API_KEY` ;
2. un contrôle explicite du modèle gratuit autorisé ;
3. une vérification d'absence de facturation Google Cloud ;
4. une allowlist des données transmissibles et des tests de blocage des données sensibles ;
5. un comportement local en cas de quota/erreur ;
6. une documentation locale et des tests CI ;
7. une PR dédiée, sans modification directe de `main`.

Aucune clé, base, permission, identité OWNER/ADMIN ou configuration de production ne doit être mutualisée entre projets. Toute activation en production reste soumise aux validations et règles de déploiement propres au projet.

# Gouvernance IA — Gemini gratuit

## Périmètre
Recrutement Privé et le Pôle 2 partagent le socle IA existant du dépôt. Cette évolution ne crée pas un second client Gemini et ne modifie ni les données, ni les rôles, ni les permissions OWNER/ADMIN.

## Règle de coût
- Utiliser exclusivement le palier gratuit Google AI Studio (Free Tier).
- Ne jamais activer une facturation Google Cloud pour ce fournisseur.
- Ne pas configurer de mécanisme de bascule vers une API payante.
- En cas de quota, de refus de quota ou d'indisponibilité, arrêter l'appel IA et utiliser le comportement métier/local déjà prévu.
- Une clé API ne prouve pas à elle seule que le projet Google est en Free Tier. Le propriétaire du projet Google doit vérifier que la facturation n'est pas activée.

## Configuration
- `AI_PROVIDER=gemini`
- `GEMINI_API_KEY` : secret dans l'environnement d'exécution uniquement.
- `GEMINI_MODEL` : modèle disponible dans le catalogue Free Tier du projet Google.
- Ne jamais placer la clé dans Git, une URL, un prompt, un journal ou un ticket.

## Confidentialité
La politique existante `lib/ai/privacy.ts` reste la source de vérité. Les fichiers CV et pièces jointes restent interdits à Gemini gratuit. Seuls les champs explicitement autorisés et reconstruits par allowlist peuvent être transmis. Aucun texte brut, donnée nominative de candidat, coordonnées, identifiant interne ou donnée confidentielle d'entreprise ne doit être envoyé.

## Pôle 2
Le Pôle 2 réutilise le même client IA contrôlé que Recrutement Privé. Il ne doit pas créer une intégration indépendante ni contourner les garde-fous de `lib/ai/privacy.ts`.

## Activation et contrôle
L'activation réelle exige une clé Free Tier stockée dans les variables d'environnement sécurisées de déploiement. Avant toute activation en production, vérifier dans Google AI Studio/Google Cloud que le projet reste sans compte de facturation associé. Ne jamais tester avec des CV réels ou des données client.


## Verrouillage de la gratuité
La clé doit appartenir à un projet Google AI Studio explicitement affiché comme **Free Tier**, sans compte de facturation Google Cloud associé. Google précise que l'association d'un compte de facturation fait passer l'usage en tarification payante; les quotas gratuits ne constituent donc pas une protection si la facturation est activée. Si un projet Google existant est déjà lié à la facturation, ne pas le réutiliser : créer un projet distinct sans compte de facturation et générer la clé dans ce projet. Ne jamais cliquer sur « Set up billing », « Upgrade » ou activer le prépaiement. Au quota atteint, laisser l'API renvoyer une erreur et conserver le fallback local.

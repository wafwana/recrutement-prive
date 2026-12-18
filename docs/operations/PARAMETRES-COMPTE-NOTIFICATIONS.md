# Paramètres compte, confidentialité et notifications (Pôle 1, lot B)

Page commune candidat/entreprise : `/espace/parametres`, accessible depuis la
navigation des espaces candidat et entreprise (« Paramètres du compte »,
7 langues). Aucune migration, aucun nouveau modèle : réutilisation du service
de notifications existant (`lib/notifications/service.ts`, préférences dans
`SystemSetting`), du journal `AuditLog` et de `OwnerNotification`.

## API authentifiée (utilisateur connecté uniquement)

| Route | Méthode | Comportement |
|---|---|---|
| `/api/compte/preferences-notifications` | GET | Préférences effectives + catégories et explications, pour le seul compte de la session. |
| `/api/compte/preferences-notifications` | PATCH | Mise à jour partielle en liste fermée (`candidature`, `matching`, `presentation`, `decision`, `message` ; booléens). Toute clé inconnue — y compris un `userId` visant un autre compte — est rejetée (400). `inscription` est transactionnelle, non désactivable. Changement audité (`NOTIFICATION_PREFERENCES_UPDATED`). |
| `/api/compte/demandes-rgpd` | GET | Demandes RGPD déjà enregistrées par le compte connecté. |
| `/api/compte/demandes-rgpd` | POST | Enregistre une demande `export` ou `suppression` (confirmation explicite requise, motif facultatif ≤ 500 caractères). |

Autorisation fail-closed : session serveur requise, rôle limité à `CANDIDAT`
et `ENTREPRISE`, rôle et statut `ACTIVE` revérifiés en base. L'identifiant de
l'utilisateur vient uniquement de la session, jamais du corps de la requête.
Le lien de désinscription signé existant (`/api/notifications/unsubscribe`)
reste inchangé et écrit dans les mêmes préférences.

## Page paramètres

- **Informations du compte en lecture** : type de compte, email partiellement
  masqué, état de vérification d'adresse, date de création, profil candidat
  ou entreprise(s) associée(s).
- **Mot de passe** : lien vers le flux existant de réinitialisation par email
  sécurisé (`/mot-de-passe-oublie`) ; aucun nouveau flux de changement direct.
- **Confidentialité/visibilité** : explication de l'anonymat existant
  (profil candidat non public, présentations anonymes, identité révélée
  uniquement dans le cadre prévu avec consentement explicite). Le modèle ne
  comporte aucun champ de visibilité réglable sans migration : aucun réglage
  fictif n'est proposé. Liens politique de confidentialité et mentions
  légales existantes (textes non modifiés par ce lot).
- **Notifications** : interrupteurs accessibles par catégorie, avec
  explications, état activé/désactivé, retours `aria-live`, restauration du
  réglage précédent en cas d'erreur.
- **Demandes RGPD** : export et suppression, confirmation explicite, historique
  des demandes du compte, états vides explicites.

## Demandes RGPD : traitement humain, jamais automatique

Une demande crée, dans une même transaction, une entrée d'audit
(`RGPD_EXPORT_REQUESTED` / `RGPD_DELETION_REQUESTED`, détails
`processing: HUMAN_REVIEW_REQUIRED`, `automaticDeletion: false`) et une
`OwnerNotification` pour le traitement humain. **Aucun compte ni donnée
n'est supprimé ou exporté automatiquement.** Délai cible annoncé à
l'utilisateur : un mois, après vérification d'identité, en tenant compte des
obligations légales de conservation. Une demande identique renouvelée dans
les 24 heures renvoie la demande existante sans doublon.

Décision OWNER attendue : désigner qui traite ces demandes au quotidien et
sous quel délai interne (la notification arrive dans l'espace OWNER) ;
valider le délai cible d'un mois annoncé.

## Tests

`npm run test:account-settings` (`tests/account-settings-notifications.test.ts`) :
validation liste fermée, lecture/écriture propriétaire, autre utilisateur et
catégorie invalide refusés, demande RGPD tracée et dédupliquée sans
suppression, garde-fous statiques (aucune suppression dans le lot), et
intégration base réelle via les routes HTTP quand `DATABASE_URL` est présent
(CI). Raccordé à la CI `verify` et à la porte OWNER, avec
`test:sourcing-fr-notifications` en non-régression notifications.

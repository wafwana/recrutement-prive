# Procédures sécurité, gestion des données et conservation

Document interne consolidé à partir du code et des décisions OWNER existants.
Il décrit l'existant vérifié et les procédures à appliquer ; les durées proposées
sont dans `docs/legal/RGPD-COMPLEMENTS-A-VALIDER.md` et restent à valider.

## Gouvernance et accès
- Rôles existants uniquement : OWNER, ADMIN, CONSULTANT, ENTREPRISE, CANDIDAT.
- Seul l'OWNER humain crée, désigne, remplace ou révoque un ADMIN ; aucun compte
  OWNER n'est créé, modifié ou remplacé par un assistant, un seed ou un script.
- Opérations sensibles journalisées (audit) ; aucun secret dans le code ou les chats.
- Accès aux données candidats uniquement si autorisé et fonctionnellement nécessaire.

## Dépôts de fichiers et CV
- CV obligatoire à l'inscription candidat (fusionné, #443), formats PDF/DOC/DOCX,
  validation de signature, type explicite et contenu priment sur le nom de fichier
  (fusionné, #449).
- Scan antivirus fail-closed sur les chemins protégés : en cas d'indisponibilité du
  scanner, le dépôt est refusé, jamais accepté sans scan. Couverture étendue en
  PR #451, non fusionnée, en attente de preuve du service ClamAV en production.
- Aucun CV ni donnée personnelle vers un fournisseur d'IA sans consentement,
  minimisation et liste blanche ; extraction locale privilégiée. Validation par le
  candidat des informations extraites : #453 fusionné.

## Sourcing et confidentialité
- Provenance et date conservées pour chaque source ; un profil public n'est pas un
  candidat consentant. Signaux non consentis non contactables, rétention proposée
  90 jours avec purge auditée : #454 fusionné.
- Aucune prospection automatique non autorisée ; présentations anonymisées selon
  le parcours et les autorisations.

## Conservation et suppression
- Appliquer uniquement des durées validées par l'OWNER ; chaque catégorie validée
  doit avoir un mécanisme réel (purge automatique ou procédure manuelle tracée)
  avant d'être annoncée publiquement.
- Suppression d'un compte : procédure à documenter pas à pas après arbitrage des
  durées (données à effacer, à anonymiser, à archiver pour obligations légales).
- Sauvegardes : `[À DOCUMENTER OWNER : fournisseur base de données, fréquence,
  rétention, test de restauration]`.

## Incidents
- En cas d'incident de sécurité ou de violation de données : contenir, journaliser,
  informer l'OWNER immédiatement, évaluer l'obligation de notification CNIL et aux
  personnes concernées avec un juriste, ne rien effacer des traces utiles.

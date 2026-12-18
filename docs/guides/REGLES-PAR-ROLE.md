# Règles de fonctionnement par rôle

Synthèse unifiée depuis le code, `docs/PROJECT_GOVERNANCE.md`,
`docs/owner-admin-governance.md` et les décisions OWNER. En cas de contradiction,
le code contrôlé par les tests et les décisions OWNER directes priment.
Rôles existants uniquement : OWNER, ADMIN, CONSULTANT, ENTREPRISE, CANDIDAT.

## OWNER
- Autorité exclusive : désignation et révocation des ADMIN, fusion des PR et mise
  en production (directive du 16/12/2026 : les assistants préparent, l'OWNER fusionne).
- Accès complet de pilotage : missions, candidats, entreprises, sourcing, finances,
  paramètres. Opérations sensibles journalisées.
- Aucun assistant ne crée, modifie ou remplace le compte OWNER.

## ADMIN
- Désigné et révoqué uniquement par l'OWNER humain.
- Administration déléguée dans le périmètre accordé ; ne peut ni modifier son propre
  rôle, ni créer/désigner un OWNER, ni modifier ou révoquer l'OWNER, ni s'accorder
  de permissions supplémentaires.

## CONSULTANT
- Travaille sur les missions et profils qui lui sont confiés : sourcing, qualification,
  matching explicable, présentation, suivi.
- Accès limité aux dossiers nécessaires ; confidentialité des candidats et entreprises ;
  aucune prospection hors cadre autorisé.

## ENTREPRISE
- Décrit ses besoins et offres, consulte les profils présentés selon les autorisations,
  échange via la messagerie contrôlée, donne un retour sur les présentations.
- Confidentialité des profils reçus ; pas d'accès direct à la CVthèque complète ;
  pas de contournement hors cadre convenu `[règle contractuelle à valider, voir CGV]`.

## CANDIDAT
- Crée son compte avec CV obligatoire, complète et corrige son profil, dépose ses
  documents, suit ses candidatures et les correspondances expliquées.
- Valide les informations extraites de son CV avant intégration définitive (#453).
- Confidentialité : présentation selon les autorisations du parcours ; droits RGPD
  décrits dans la politique de confidentialité.

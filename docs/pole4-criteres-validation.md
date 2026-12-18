# Pôle 4 — Critères de validation du cahier des charges (§16)

| Critère | Preuve dans le code |
|---|---|
| Cockpit commercial personnel OWNER | /espace/owner/apport-affaires, strictement OWNER |
| Opportunités propres gérées, distinguées des externes | ownerKind OWNER/EXTERNE, cycle fermé 13 étapes |
| Réseau entreprises et partenaires anti-doublons | normalisation nom/SIREN, avertissement 409 |
| Recherche et qualification d'opportunités | sourcing gouverné, provenance et vérification tracées |
| Matching pertinent et expliqué | score, raisons, écarts, taxonomie commune Pôle 1 |
| Mises en relation traçables, validation humaine | décision OWNER tracée avant tout contact |
| Négociations et contrats suivis | transitions fermées contrats/factures/paiements |
| Commissions et honoraires gérés sans taux par défaut | montant inconnu sans assiette ni taux contractualisés |
| Espaces apporteurs autonomes et cloisonnés | /espace/apporteur, ses seuls dossiers |
| Affaires OWNER protégées, permissions cloisonnées | fail-closed revérifié en base, ADMIN exclu du cockpit |
| Indicateurs commerciaux fiables et séparés | prévisionnel/contractuel/facturé/encaissé/reversé |
| Tests sécurité et non-régression | suites test:pole-4-* raccordées à la gouvernance CI |
| Fonctionnement réel vérifié en production | À FAIRE par l'OWNER après fusion, migration puis déploiement |

Ordre de mise en production, exclusivement OWNER : fusion des PR de la pile, migration production 20261217170000_pole_4_apport_affaires_foundations avant déploiement, déploiement, puis vérification des parcours réels OWNER, apporteur et entreprise.

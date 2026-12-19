# Pôle 4 — Apport d'affaires, développement commercial, investissements et rentabilisation

Cahier des charges directeur v2.0 transmis par l'OWNER le 17/12/2026. Priorités
OWNER du 17/12/2026 : le Pôle 4 est aussi important que le Pôle 1 ; sur
l'interface, les pôles se succèdent dans l'ordre 1, 2, 3, 4, avec le Pôle 1 et
le Pôle 4 au même niveau de mise en avant visuelle et commerciale, les Pôles 2
et 3 en appui, HERO existant préservé.

## Lot 1 — fondations fonctionnelles (branche `feat/p4-fondations-apport-affaires`)

### Modèle additif isolé
Dix tables nouvelles, aucune table existante modifiée hors relations inverses
sur `User`, FK `Restrict`, listes fermées en contraintes CHECK :

- `ReferrerProfile` : apporteur externe en **profil complémentaire** rattaché
  au compte existant, **aucun nouveau rôle**, statut validé par l'OWNER
  (`EN_ATTENTE_VALIDATION`, `VALIDE`, `SUSPENDU`, `REFUSE`). OWNER/ADMIN exclus.
- `BusinessNetworkCompany` / `BusinessContact` : réseau anti-doublons
  (normalisation du nom, SIREN), provenance et niveau de vérification tracés,
  aucune coordonnée sans provenance déclarée, jamais inventée. Distinct du CRM
  Pôle 1 et des prospects `TechProspect` du Pôle 2 : aucun dossier copié.
- `BusinessOpportunity` : besoin/offre, domaine A–G, origine, propriétaire
  commercial (`OWNER` personnel distingué d'`EXTERNE`), qualification,
  potentiel avec base (constaté/déclaré/estimé/objectif), cycle fermé
  recherche → déclaration → qualification → vérification → matching →
  proposition → mise en relation → négociation → contrat → réalisation →
  facturation → paiement → clôture, résultat (en cours, en attente, conclue,
  perdue, abandonnée, litigieuse), diagnostic avec base explicite, provenance.
- `BusinessExchange` : échanges, tâches, relances, RDV, appels, e-mails
  autorisés, notes ; visibilité OWNER seul ou partagée avec l'apporteur du dossier.
- `BusinessCommission` : forfaitaire ou proportionnelle, assiette, déclencheur,
  référence de contrat, validation OWNER. **Aucun taux par défaut** : sans taux
  et assiette contractualisés, le montant est inconnu, jamais inventé.
- `BusinessContract`, `BusinessInvoice`, `BusinessPayment` : suivi contrats,
  factures et paiements (encaissements et reversements distingués).
- `BusinessMatch` : rapprochement besoin/offre proposé, score, raisons, écarts,
  décision OWNER tracée.

### Migration préparée, NON appliquée
`20261217170000_pole_4_apport_affaires_foundations`, chaîne vérifiée contre
`main` (dernière migration `20261203000000_candidate_intelligence_exploration`).
Ordre obligatoire : **1) fusion OWNER, 2) migration production appliquée par
l'OWNER avant déploiement du code, 3) déploiement OWNER, 4) vérification des
parcours réels.** Protection en plus : si le code était déployé avant la
migration, chaque API/page Pôle 4 détecte les tables absentes et répond un état
explicite « indisponible » 503 fail-closed ; les Pôles 1 à 3 restent inchangés.

### Interfaces
- **Publique** `/apport-affaires` + section accueil après les Pôles 2 et 3 et
  carte Pôle 4 au même niveau visuel que la carte Pôle 1 (ordre 1-2-3-4,
  HERO intact) : sept domaines, méthode en quatre étapes, matching expliqué
  sur exemple fictif étiqueté, parcours de conversion entreprise et apporteur,
  aucune promesse réglementée ni tarif ; opérations réglementées aux
  professionnels habilités mentionné.
- **Cockpit OWNER** `/espace/owner/apport-affaires` (strictement OWNER, jamais
  ADMIN) : indicateurs prévisionnel / contractuel / facturé / encaissé séparés,
  encaissé net, conversion, actions du jour (relances en retard, tâches,
  dossiers à qualifier, commissions à arbitrer, apporteurs à valider),
  opportunités chaudes, pipeline personnelles/apporteurs, transitions fermées,
  qualification et diagnostic, échanges/relances, réseau anti-doublons avec
  avertissement 409, finances par dossier, matching expliqué à valider/refuser,
  validation/suspension des apporteurs, états vides qui guident l'action.
- **Espace apporteur** `/espace/apporteur` : demande de profil, statut,
  déclaration d'opportunité (profil validé uniquement), suivi de ses seuls
  dossiers, échanges partagés, commissions prévisionnelles/validées et
  paiements. Cloisonné : aucun accès aux affaires OWNER ni aux autres apporteurs.

### Matching commercial
Déterministe et expliqué (besoin/offre complémentaires, domaine, secteur, pays,
type de partenariat, mots-clés bornés), classement avec raisons et écarts,
seuil d'éligibilité, **validation humaine OWNER avant tout contact ou mise en
relation, aucun outreach automatique, aucune coordonnée transmise**.

### Permissions et traçabilité
Fail-closed revérifiées en base (compte, rôle, statut, propriété du dossier) ;
ADMIN ne modifie ni l'OWNER ni les profils apporteurs ; audit des transitions,
arbitrages et lectures sensibles du cockpit ; notifications OWNER sur nouvelles
déclarations et demandes de profil, sans donnée superflue (référence et domaine
uniquement).

### Tests
`npm run test:pole-4-apport-affaires` (cycle fermé, commissions sans taux par
défaut, anti-doublons, matching expliqué, indicateurs séparés, parsers
fail-closed, modèle/migration additifs, routes OWNER/apporteur, page publique
sans tarif ni promesse, ordre des pôles et HERO préservé). La suite est aussi
raccordée à `test:owner-permissions-governance`, déjà exécutée par la CI, sans
modifier les workflows (l'App GitHub n'a pas la permission workflows : une
ligne CI dédiée reste à ajouter par un compte habilité).

## Leviers commerciaux construits
Présentation publique au niveau du Pôle 1 avec double conversion
(entreprise/apporteur), cockpit orienté revenus et actions du jour, matching
mis en avant avec explications, indicateurs de rentabilité lisibles
(encaissé net, conversion, à valider/à encaisser), espace apporteur qui
recrute et fidélise le réseau, relances qui empêchent les dossiers de dormir.

## Décisions OWNER restantes
Fusion de la PR, migration production avant déploiement, déploiement et
vérification réelle ; conditions commerciales et contractuelles (commissions,
honoraires, annulation, litiges) ; justificatifs exigés des apporteurs et
critères de validation ; cadre réglementaire des domaines D/E avec les
professionnels habilités ; ligne CI dédiée (permission workflows) ; lots
suivants éventuels (sourcing automatisé gouverné, documents de dossiers,
diagnostic outillé, notifications apporteurs par e-mail).

## Sécurité : socle réutilisé, consolidation globale finale (directive OWNER 17/12/2026 15h52)
Ce lot n'ajoute aucun garde-fou nouveau qui bloquerait les parcours : pas de
dépôt de document (donc pas de nouveau circuit antivirus ; le socle existant
s'appliquera si un dépôt est ajouté), réutilisation de l'authentification, de
l'audit et des notifications existants. Gouvernance OWNER, cloisonnement
apporteurs/affaires OWNER et fail-closed 503 sont maintenus. Relèvent du lot
de sécurité globale finale : revue d'ensemble des permissions des quatre
pôles, durcissement des en-têtes et des limites de débit sur les nouvelles
routes, scan antivirus des futurs dépôts documentaires Pôle 4 via le service
existant, et vérification production des parcours sensibles.

## Écosystème intelligent : passerelles sur les moteurs du Pôle 1 (directive OWNER 17/12/2026 15h55)
Construites dans ce lot, sans mélanger données ni permissions :
- **Carte mondiale d'implantation** dans le cockpit : même moteur Leaflet et
  même résolution pays (`lib/geo/country-location`) que la carte CRM Pôle 1,
  données Pôle 4 uniquement (opportunités besoins/offres, entreprises,
  partenaires par pays/zones, centroïdes pays, liste accessible en repli).
- **Taxonomie commune** : les secteurs Pôle 4 réutilisent `RP_TAXONOMY`
  (suggestions dans les formulaires, rattachement secteur → code), aucune
  taxonomie parallèle.
- **Matching** : moteur déterministe expliqué propre au commercial, même
  principe que le matching Pôle 1 (score, raisons, écarts, décision humaine).
- **Sourcing commercial** : intake dans le réseau avec provenance obligatoire,
  statut non vérifié par défaut, anti-doublons, aucune coordonnée inventée ni
  contact automatique.
- **Assistant commercial local** : priorités déterministes depuis les
  compteurs du cockpit, sans fournisseur IA ni donnée personnelle.
- **Notifications et audit** : socle existant (`OwnerNotification`, `AuditLog`).

À enchaîner en lots suivants : sourcing automatisé gouverné branché sur les
connecteurs existants, assistant conversationnel Pôle 4 sur le moteur
d'assistant du socle avec garde-fous, passerelles taxonomie/matching
transverses Pôle 1 ↔ Pôle 4 (ex. entreprise cliente recrutement → besoin
commercial, avec consentement), carte publique agrégée anonymisée si l'OWNER
le décide, notifications e-mail apporteurs.

## Écosystème (lot empilé sur les fondations)

- **CRM** : agenda relances/tâches classé par échéance (retard, aujourd'hui, semaine), fait/reporter/annuler tracés, aucun envoi automatique.
- **Diagnostic entreprise** : parcours 10 étapes du cahier, base constaté/déclaré/estimé/objectif et note par étape, progression et prochaine étape, sans migration.
- **Sourcing commercial gouverné** : import OWNER JSON/CSV dans le réseau, provenance obligatoire, statut NON_VERIFIE, anti-doublons nom/SIREN, recherche par nom/type/pays/secteur, aucune coordonnée inventée ni outreach.
- **Assistant commercial local** : OWNER et apporteur (compteurs cloisonnés), intentions fermées, refus des coordonnées, aucun fournisseur IA, message non conservé.
- **Notifications** : catégorie `apport` du service existant (préférences, désinscription, anti-spam, déduplication) vers l'apporteur sur profil/dossier/commission, sans montant ni coordonnée.
- **Carte mondiale** : filtre par continent en plus de la liste accessible par pays.

## Parcours acteurs et finance complète (lot empilé écosystème)

- `/espace/entreprise/apport-affaires` : entreprise, fournisseur, investisseur ou partenaire présente une demande qualifiée dans les 7 domaines A-G (questions guidées par domaine, domaine D avec cadre réglementé), suit ses seuls dossiers, contrats et factures.
- Propositions : uniquement les rapprochements validés par l'OWNER, contrepartie anonymisée (domaine, secteur, pays, score, raisons, écarts), acceptation/refus tracés, aucun contact direct ni coordonnée.
- Finance OWNER : transitions fermées contrats (négociation → signé → en cours → terminé/résilié/litige), factures (émise → attente/partielle/payée/retard/litige), paiements (prévu → encaissé/reversé/échoué), commissions/honoraires sans taux par défaut.
- Rentabilité cockpit : par domaine et par pays, prévisionnel/contractuel/facturé/encaissé/reversé/net séparés, négociations, conversion, retards et litiges.

## Passerelles restantes Pôle 1 (lot empilé comptabilité)

- **Sourcing entreprises** : recherche au registre public du Pôle 1 (nom/SIREN) et entreprises clientes Pôle 1 candidates, import OWNER unitaire anti-doublons, provenance/date conservées, coordonnées jamais importées ni exposées, aucun outreach.
- **Matching/taxonomie** : score commercial normalisé par la taxonomie commune Pôle 1 (secteur et sous-catégories, code expliqué), utilisé cockpit, API et assistant.
- **Documents** : dépôt OWNER sur un dossier, signature réelle puis antivirus du socle fail-closed, empreinte SHA-256 et référence tracées, contenu non conservé par ce lot.
- **Paiements** : facture Pôle 4 payable par les mêmes moyens que le Pôle 1 (carte, SEPA, virement), montant issu de la facture, paiement tracé en attente de confirmation, aucun taux ni secret exposé.

## Parcours complets vérifiés et guides utilisateur (lot empilé passerelles)

- Vérification des parcours complets contre les critères §16 du cahier des
  charges : cycle 13 étapes sans saut, finance et commissions sans taux par
  défaut, indicateurs séparés, matching expliqué, anti-doublons, cloisonnement
  OWNER/apporteur/entreprise. Matrice : `docs/pole4-criteres-validation.md`.
- Guides utilisateur intégrés, repliés, dans les trois espaces et en
  documentation : `docs/guide-pole4-owner.md`,
  `docs/guide-pole4-apporteur.md`, `docs/guide-pole4-entreprise.md`
  (source unique `lib/apport-affaires/guides.ts`, aucun tarif ni taux promis).
- Suite `test:pole-4-parcours-complets` raccordée à
  `test:owner-permissions-governance` (CI existante, workflows inchangés).
- Reste OWNER : fusion de la pile, migration production avant déploiement,
  déploiement, vérification des parcours réels en production.

## Discrétion entreprise et mail commercial

La demande entreprise Pôle 4 est authentifiée et cloisonnée : visible par
le seul compte déposant et par le cabinet (OWNER), jamais publiée, jamais
transmise à une autre entreprise ni à un apporteur. Les propositions ne
sont présentées qu'après validation OWNER, contrepartie anonymisée. La
mention de discrétion est affichée sur la page publique `/apport-affaires`
et dans l'espace entreprise.

Mail commercial Pôle 4 : configurer `POLE4_COMMERCIAL_EMAIL` en production
(adresse décidée par l'OWNER, aucune adresse par défaut). Configurée, elle
est affichée comme canal discret sur la page publique et l'espace
entreprise, et reçoit une notification sobre à chaque nouvelle demande
(référence et domaine uniquement, jamais le contenu ni l'identité).
Non configurée, rien n'est affiché ni envoyé.

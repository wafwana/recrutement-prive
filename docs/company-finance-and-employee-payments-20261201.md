# Suivi financier des entreprises et paiements des employés

## Référence et gouvernance

- Dépôt : `wafwana/recrutement-prive`
- Branche de travail : `feat/company-finance-and-employee-payments-20261201`
- Base exacte : `main` au commit `214d257c986049a863d8ed3602047ce44a0dd6be` (PR #388 intégré).
- Aucun changement sur `main`, le compte OWNER, le domaine officiel, le projet Vercel, la base de production ou les données réelles dans ce cadrage.
- Les fonctionnalités restent en Preview jusqu'à validation des tests et des contrôles OWNER.
- Les données financières et salariales sont cloisonnées côté serveur, pas seulement masquées dans l'interface.

## Périmètre validé

### A. Suivi entreprise

Chaque entreprise connectée consulte exclusivement ses propres informations :
- missions et étapes de recrutement ;
- présentations anonymisées et entretiens autorisés ;
- forfait d'entretiens acheté (99 €, 179 € ou 249 € TTC), nombre réalisé et solde ;
- factures, paiements et justificatifs qui lui sont destinés ;
- sommes à régler avant la prochaine étape payante ;
- historique et notifications qui la concernent.

Le compte entreprise ne peut consulter aucune note interne OWNER, donnée d'une autre entreprise, marge, négociation interne ou commentaire confidentiel.

### B. Cockpit confidentiel OWNER

Vue globale et fiche détaillée par entreprise :
- suivi commercial et chronologie ;
- pipeline de missions et étapes ;
- forfaits achetés, consommés et disponibles ;
- factures et règlements ;
- montants attendus, paiements annoncés, paiements confirmés et soldes ;
- compte bancaire de destination FR/BE ;
- alertes de validation, relance et blocage ;
- notes internes et journal d'audit réservés à l'OWNER.

Les statuts financiers sont distincts : attendu / paiement annoncé / reçu à vérifier / confirmé encaissé / rapproché. Une déclaration de virement ne vaut jamais confirmation d'encaissement.

### C. Règle de paiement préalable des prestations

- L'entreprise est informée du prix, du service, du nombre d'entretiens et des conditions avant toute commande ou étape payante.
- Le paiement intégral du forfait d'entretiens est requis avant le premier entretien.
- Une étape payante ne démarre qu'après confirmation effective du règlement requis.
- Si le règlement n'est pas confirmé, l'étape reste bloquée et l'entreprise reçoit une explication claire.
- En cas d'embauche, le forfait déjà payé est pris en compte dans le calcul du solde des honoraires convenus ; aucun double encaissement.
- Les conditions de validité, d'expiration, d'utilisation partielle et de remboursement d'un forfait restent à formaliser avant activation : ne pas inventer de règle.
- Les factures en retard ne constituent pas le mécanisme normal de suivi : le système suit surtout les paiements préalables attendus et les étapes non débloquées.

### D. Paiements des employés

- Module distinct du paiement client et de la facturation.
- Référentiel confidentiel des collaborateurs/employés, statut, rémunération contractuelle de référence, périodicité et échéances configurées par l'OWNER.
- Suivi des montants à payer, paiements préparés, annoncés/émis, vérifiés et confirmés, date, moyen, référence et justificatif.
- Virements directs vers les comptes des bénéficiaires ; aucune plateforme de séquestre ni nouveau prestataire payant imposé.
- L'OWNER voit l'ensemble des dossiers et paiements.
- Chaque employé ne voit que ses propres informations, ses échéances, son historique et les justificatifs qui lui sont destinés. Aucun accès aux rémunérations des collègues.
- Notification préalable à l'employé avant l'échéance ou le traitement du paiement, puis confirmation après vérification effective.
- Un paiement ne devient « payé » qu'après vérification du virement. Une préparation ou un ordre émis n'est pas une preuve d'encaissement.
- Le module est un suivi administratif et de trésorerie : il ne calcule pas automatiquement les bulletins, cotisations, prélèvements, congés ou obligations sociales sans moteur de paie validé et règles pays applicables. Les bulletins et calculs légaux restent établis par le processus de paie compétent.

## Notifications et transparence

Avant chaque commande, paiement ou étape payante côté entreprise, afficher le service, le montant TTC, les conditions, l'effet du paiement et le moyen de règlement. Envoyer également un courriel lorsque le canal est configuré. Après réception, confirmer le paiement uniquement après vérification.

Pour les employés, notifier les échéances et les informations de paiement qui les concernent ; ne jamais divulguer les données des autres employés.

## Contrôles de sécurité obligatoires

- Vérification d'autorisation côté serveur sur chaque lecture et mutation.
- Cloisonnement par `companyId` et adhésion effective de l'utilisateur à l'entreprise.
- Notes OWNER et données bancaires privées exclues des réponses entreprise.
- Données salariales accessibles uniquement à l'OWNER et à l'employé concerné selon une politique minimale.
- ADMIN et CONSULTANT n'accèdent à aucune donnée salariale par défaut ; toute extension de droit nécessiterait une décision explicite de l'OWNER et une permission dédiée.
- Journalisation des créations, modifications, validations, rejets, confirmations, remboursements et téléchargements sensibles.
- Aucun changement de rôle, d'identité ou de permission de l'OWNER.
- Tests négatifs multi-entreprises et multi-employés obligatoires.

## Ordre d'exécution

1. Cartographier les parcours existants, permissions, notifications, facturation et migrations ; identifier les recouvrements.
2. Concevoir les modèles et contrats API en réutilisant les modèles existants lorsque cela est sûr.
3. Construire le suivi entreprise et son cloisonnement.
4. Construire le cockpit OWNER et les alertes.
5. Construire le suivi des paiements employés et l'accès individuel.
6. Ajouter les notifications préalables et les confirmations.
7. Tests unitaires, API, isolation, OWNER compatibility, typecheck et build.
8. Preview uniquement ; aucun déploiement production ni migration de production sans précontrôle schéma en lecture seule, sauvegarde vérifiée et validation complète.

## Éléments à ne pas modifier ou inventer

- Ne pas modifier le compte OWNER ni les règles de gouvernance.
- Ne pas changer le domaine `recrutement-prive.com`, le projet Vercel existant, le dépôt ou la base de production.
- Ne pas créer de données d'entreprise, de salaire, de contrat, de facture ou de paiement fictives dans les données réelles.
- Ne pas inventer de politique d'utilisation/remboursement des forfaits.
- Ne pas assimiler le suivi de paie à un calcul légal de paie.
- Ne pas créer un fournisseur de paiement, séquestre ou service payant supplémentaire.


## Constat technique initial (main au commit de référence)

- Le modèle `Company` et les appartenances `CompanyMember` existent déjà ; les pages entreprise sont déjà cloisonnées par appartenance. Il faut étendre ces parcours, pas créer un deuxième espace entreprise.
- `RecruitmentInvoice`, `RecruitmentInvoicePayment`, `RecruitmentBillingRule`, le profil légal OWNER et les comptes bancaires FR/BE existent déjà.
- Le paiement de facture actuel enregistre directement un paiement et passe la facture à `PAID` ou `PARTIALLY_PAID`. Cette opération doit être sécurisée pour distinguer annonce de virement, réception vérifiée et rapprochement ; elle ne doit pas compter un paiement déclaré comme encaissé.
- `FinancialPayoutRequest` existe déjà, avec statuts `PENDING/AUTHORIZED/REJECTED`, et synchronisation vers la pré-comptabilité lors de l'autorisation. Son usage actuel vise une demande de versement générique/prestataire ; ne pas le détourner automatiquement pour la paie sans vérifier les flux, interfaces et contraintes comptables.
- Aucun modèle de paie/employé dédié n'a été identifié dans le schéma actuel. Les rôles applicatifs sont `OWNER`, `ADMIN`, `CONSULTANT`, `ENTREPRISE`, `CANDIDAT` ; il faudra identifier les collaborateurs réellement employés sans assimiler arbitrairement tout ADMIN/CONSULTANT à un salarié.
- `OwnerNotification` est une notification interne OWNER, pas un canal de notification client/employé. Les canaux de notification destinataire doivent être réutilisés uniquement après vérification de leur confidentialité et de leur délivrabilité.
- La permission `FACTURATION` existe déjà et l'OWNER la possède toujours. Aucune permission de paie n'existe dans la liste actuelle ; les données de rémunération ne doivent pas être exposées via cette permission.

Ces constats imposent une conception additive et des tests de non-régression. Toute migration devra faire l'objet d'un contrôle de schéma en lecture seule et d'une sauvegarde vérifiée avant toute action sur la base de production.


## E. Grille commerciale des contacts sécurisés — décision OWNER validée

Un entretien dure 30 minutes. Les trois forfaits dégressifs validés sont :

| Forfait | Contenu | Prix total |
|---|---:|---:|
| Découverte | 1 entretien de 30 minutes | 99 € |
| Suivi | 2 entretiens de 30 minutes | 179 € |
| Approfondi | 3 entretiens de 30 minutes | 249 € |

Le prix affiché est le montant total à régler par l'entreprise pour le forfait choisi. Le paiement intégral est exigé avant le premier entretien. Le forfait donne droit au nombre d'entretiens indiqué pour le même candidat ; chaque entretien consommé décrémente le solde disponible.

En cas d'embauche du candidat, le montant du forfait déjà payé est intégralement imputé sur les honoraires de recrutement convenus. La facture finale fait apparaître les honoraires, le forfait déjà réglé en déduction et le solde restant à payer. Aucun double encaissement du forfait.

Texte explicatif à afficher avant commande :
« Choisissez le nombre d'entretiens sécurisés souhaité avec ce candidat. Chaque entretien dure 30 minutes. Le forfait est réglé en totalité avant le premier entretien. Si vous recrutez ce candidat, le montant déjà versé est déduit de vos honoraires de recrutement. »

La durée de validité, le traitement des forfaits partiellement utilisés, les annulations et les remboursements ne sont pas encore arrêtés : aucune règle ne doit être inventée ou activée avant décision de l'OWNER.

## F. Écarts techniques à corriger pour rendre la décision opérationnelle

Le code existant au commit de référence ne met pas encore en œuvre cette grille :
- `lib/payments/secure-contact.ts` crée une session Stripe à montant fixe de 99 € (9900 centimes) pour un seul entretien.
- `app/api/contacts/secure/route.ts` crée chaque `ContactMeeting` avec le prix unitaire fixe de 99 €.
- L'écran OWNER des contacts sécurisés présente encore « 30 min · 99 € TTC » et « 3 contacts → décision », sans gestion d'un forfait acheté, consommé et restant.
- Le schéma `ContactMeeting` porte un prix et un statut de paiement par entretien ; il n'existe pas encore de modèle de commande/forfait permettant de tracer le montant payé, le nombre de crédits et leur consommation.
- Le parcours de virement bancaire manuel ne mémorise pas encore le compte FR/BE choisi ni un instantané bancaire propre au règlement du forfait.
- Le modèle de facture PDF avec identité visuelle/logo n'est pas encore intégré dans le parcours constaté.

La réalisation doit donc introduire un achat de forfait traçable, rattacher les entretiens au forfait, empêcher toute consommation au-delà du solde, enregistrer la preuve de paiement vérifiée et permettre la déduction du forfait sur la facture finale de recrutement. Le prix du forfait doit être fixé côté serveur à partir d'une grille contrôlée, jamais accepté librement depuis le navigateur.

La franchise en base de TVA actuellement configurée doit être respectée dans la facturation : montant total dû identique au prix commercial annoncé et mention légale « TVA non applicable, article 293 B du CGI ». Ne pas reprendre le calcul historique 82,50 € HT + 20 % de TVA comme base de calcul du forfait tant que le régime OWNER reste en franchise.


## G. Classement bancaire séparé France / Belgique

Le paramétrage de deux IBAN ne suffit pas à lui seul : le suivi documentaire doit également conserver deux dossiers distincts, un dossier France et un dossier Belgique. Chaque facture, avis de règlement, justificatif de virement et rapprochement doit être classé selon le compte réellement choisi pour l'opération. Le dossier d'une opération conserve sa provenance et son compte de destination ; aucune pièce ni aucun mouvement ne doit être fusionné automatiquement entre les deux dossiers.

Le choix du compte et son instantané doivent rester attachés à la facture émise, même si les coordonnées bancaires OWNER sont modifiées ultérieurement. Pour les forfaits de contacts sécurisés réglés par virement, le même principe doit être appliqué : compte de réception choisi, instructions de règlement et référence de paiement conservés avec l'achat du forfait.

État constaté : PR #388 a créé les deux configurations de comptes et l'instantané bancaire sur les factures de recrutement. Le classement documentaire réellement séparé des opérations FR/BE et son rapprochement restent à développer ; ne pas présenter cette partie comme déjà opérationnelle.


## H. Espace OWNER « Devis et facturation » — infrastructure documentaire commune

La facturation et les devis doivent utiliser une seule infrastructure métier et un seul moteur de rendu documentaire. Il ne faut pas créer deux systèmes parallèles.

### Parcours de création OWNER

Depuis l'espace OWNER « Devis et facturation », l'OWNER peut créer un document en choisissant :
1. le type : devis ou facture ;
2. l'entreprise cliente : sélectionner une entreprise existante et préremplir ses coordonnées depuis sa fiche officielle/son compte ; permettre une correction contrôlée sans modifier silencieusement la fiche source ;
3. la mission et la prestation : entretien sécurisé, recrutement/engagement, sourcing ou autre prestation active du catalogue ;
4. les lignes de prestation, quantités et prix issus du catalogue ;
5. le geste commercial éventuel ;
6. le régime fiscal à appliquer, depuis le profil légal OWNER ;
7. le compte bancaire de réception FR ou BE à afficher ;
8. les conditions particulières autorisées pour ce document.

Les paramètres fiscaux et bancaires, les remises internes, les notes OWNER et les motifs confidentiels ne sont jamais exposés au client. Le PDF client ne contient que le régime fiscal applicable, les montants résultants et le compte bancaire effectivement sélectionné. Les coordonnées bancaires sont figées dans un instantané au moment de l'émission du document.

### Facture et devis

- Le devis utilise la même identité visuelle, les mêmes coordonnées professionnelles, la même structure de lignes, le même catalogue, les mêmes règles fiscales et le même moteur de calcul que la facture ; seuls le type de document, son numéro, son statut et les mentions propres au devis changent.
- La facture originale approuvée « Recrutement Privé – Global Partners » doit être conservée comme référence graphique non altérée. La version devis reprend cette structure sans remplacer ni écraser l'original.
- Les documents doivent conserver la désignation détaillée de chaque prestation, les quantités, prix unitaires, totaux HT, TVA applicable et TTC lorsque le régime l'exige.
- Un devis accepté peut servir de base à la facture correspondante ; les lignes, prix, remise, régime fiscal, compte bancaire choisi et conditions convenues doivent être repris sans ressaisie ni divergence.
- Les factures émises ne sont pas modifiées rétroactivement. Toute correction après émission suit le mécanisme comptable approprié (avoir ou document correctif), avec traçabilité.
- Le numéro, les dates, le statut, l'entreprise, les lignes, les calculs et les instantanés du document sont conservés dans l'historique.
- Le document client ne montre jamais les options internes de sélection du régime fiscal ou des comptes bancaires, ni les notes privées OWNER.

### Catalogue tarifaire de référence — tarifs déjà retenus

Les tarifs de référence sont centralisés et administrables par l'OWNER. Ils ne doivent pas être recopiés en dur dans plusieurs écrans ou routes.

#### Pôle 1 — Recrutement et chasse de têtes

| Offre | Tarif de référence |
|---|---:|
| RP Recrutement | 18 % |
| RP Expert | 21 % |
| RP Chasse | 24 % |
| RP Executive | 27 % |
| Minimum d'honoraires de recrutement | 7 500 € HT |
| Garantie de remplacement | 3 mois |

Les pourcentages s'appliquent selon la base de calcul contractuelle définie pour la mission. La plateforme doit afficher la base retenue dans le devis ; elle ne doit pas inventer le salaire de référence ni calculer un montant final tant que cette base n'est pas renseignée.

#### Pôle 1 — Entretiens / contacts sécurisés

| Forfait | Contenu | Tarif total |
|---|---|---:|
| Découverte | 1 entretien de 30 minutes | 99 € TTC |
| Suivi | 2 entretiens de 30 minutes | 179 € TTC |
| Approfondi | 3 entretiens de 30 minutes | 249 € TTC |

Le paiement intégral du forfait est exigé avant le premier entretien. En cas d'embauche du candidat, le montant du forfait déjà réglé est imputé sur les honoraires de recrutement convenus, afin d'éviter tout double encaissement. Les règles non encore décidées concernant validité, expiration, annulation, utilisation partielle et remboursement restent désactivées tant que l'OWNER ne les a pas fixées.

#### Pôle 2 — Solutions technologiques et plateformes sur mesure

| Offre / service | Tarif de référence |
|---|---:|
| Solution standard | 19 900 € HT |
| Solution personnalisée | 29 900 € HT |
| Solution complète | 39 900 € HT |
| Grands comptes | 49 900 à 69 900 € HT |
| Développement spécifique | 800 € HT / jour |
| Maintenance | 490 € HT / mois |
| Support premium | 990 € HT / mois |
| Cession de propriété intellectuelle | à partir de 80 000 € |

Les intégrations SAP sont proposées sous forme de prestations sur devis (SAP Connect, SAP Integration, SAP Enterprise) : aucun prix forfaitaire n'est prérempli faute de tarif chiffré arrêté. Tout développement spécifique SAP exige un devis accepté et un acompte encaissé avant démarrage ; licences, accès API et maintenance sont à la charge du client selon le devis.

#### Tarifs non arrêtés

Tout service pour lequel aucun tarif de base n'a été validé doit être créé comme « prix à définir / sur devis ». Aucun montant ne doit être inventé par Gemini, par le catalogue ou par défaut. Les tarifs de Studio Event 59 et de DTA restent dans leurs projets respectifs et ne doivent jamais être mélangés au catalogue Recrutement Privé.

### Gestes commerciaux et remises

- L'OWNER peut appliquer une remise ponctuelle à une ligne ou à l'ensemble du devis/facture.
- Le tarif de référence du catalogue n'est jamais écrasé par la remise.
- Le document conserve le tarif initial, le type et la valeur de remise (montant ou pourcentage), le motif interne facultatif, le montant remisé et le total final.
- La remise est recalculée côté serveur ; le navigateur ne peut pas imposer un total arbitraire.
- Toute remise est explicitement validée par l'OWNER et inscrite dans le journal d'audit avec le document, la valeur avant/après et l'auteur.
- Les notes et motifs internes ne figurent jamais sur le PDF client ; seul le libellé commercial de remise approuvé peut être affiché.
- Le calcul fiscal intervient après application de la remise, selon le régime fiscal et les règles applicables au document.
- Une remise ne peut pas neutraliser ou contourner une condition de paiement préalable ni débloquer une mise en relation avant confirmation effective du règlement.
- Toute remise sur une facture déjà émise passe par un avoir ou un document correctif, jamais par la modification silencieuse de la facture historique.

### Conditions de paiement préalables

Le paramétrage doit empêcher la création d'une échéance standard à 14 ou 30 jours lorsqu'elle contredit les règles métier décidées. Pour les prestations d'entretien et de mise en relation, le règlement requis doit être effectivement confirmé avant l'organisation de l'entretien ou la communication des coordonnées permettant un contact direct en vue d'un engagement. Une simple déclaration de virement ne vaut pas encaissement confirmé.

Pour les autres prestations (notamment les projets Pôle 2), les échéances et acomptes sont définis dans le devis correspondant ; aucun calendrier de paiement n'est inventé automatiquement.

## I. Assistant OWNER Gemini — adaptation contrôlée des devis et factures

L'OWNER peut demander en langage naturel à l'assistant Gemini de proposer une modification d'un devis, d'une facture en brouillon ou d'un modèle : reformuler une désignation, ajouter une clause, adapter les conditions d'une prestation, créer une ligne de catalogue, proposer une nouvelle condition ou suggérer une amélioration.

- Gemini prépare une proposition structurée et un aperçu avant/après ; il ne modifie jamais directement un document émis, un tarif de référence, un régime fiscal, un compte bancaire ou une règle de paiement.
- L'OWNER accepte ou refuse chaque modification avant enregistrement.
- Une modification de structure doit être faite par ajout de champs, blocs ou conditions modulaires versionnés, sans écraser le modèle original ni nécessiter une restructuration complète.
- Les nouvelles conditions peuvent être activées pour une prestation, une catégorie, un type de document ou les futurs documents, avec date d'effet et historique.
- Les règles obligatoires (paiement préalable, confidentialité des candidats, cloisonnement des entreprises, autorité OWNER) sont protégées ; toute demande de changement est signalée comme sensible et exige une validation explicite de l'OWNER.
- Gemini peut proposer un tarif uniquement à partir du catalogue existant ou d'une demande de devis sans prix arrêté ; il ne présente jamais une estimation comme un tarif approuvé.
- Les calculs, données client, coordonnées bancaires, identifiants, notes confidentielles et données personnelles restent traités dans l'environnement de la plateforme. Gemini Free Tier ne reçoit que des consignes générales ou des données synthétiques autorisées, conformément à `lib/ai/privacy.ts`.
- Les actions d'écriture utilisent une allowlist côté serveur, revalident le rôle OWNER et journalisent les propositions acceptées. L'assistant n'a aucun pouvoir de validation autonome.

## J. État de livraison — exigences, pas preuve d'implémentation

Le présent ajout formalise les décisions de l'OWNER et les tarifs de référence retrouvés. Il ne signifie pas que le catalogue, les devis PDF, le moteur de remise ou l'assistant Gemini de facturation sont déjà développés ou actifs. Ces éléments doivent être implémentés dans le code, avec tests API/UI, contrôles d'accès, audit, non-régression et vérification Preview avant toute fusion.


## K. Décision OWNER complémentaire — garantie de sélection anticipée de trois candidats

Cette section complète et, pour les sujets qu'elle traite, remplace toute formulation antérieure incompatible dans le présent document. Elle constitue la référence fonctionnelle à implémenter ; elle ne vaut pas activation contractuelle ou mise en production.

### Principe commercial

Pour une mission de recrutement, l'entreprise sélectionne dès le départ trois profils potentiels parmi une sélection préparée par Recrutement Privé :
- un candidat principal, présenté en premier ;
- deux candidats de réserve, déjà sourcés, évalués et réservés pour cette mission, sous réserve de leur consentement et de leur disponibilité au moment de leur activation.

L'entreprise ne reçoit initialement que les informations permettant d'évaluer le candidat principal. Les identités, coordonnées et dossiers détaillés des deux candidats de réserve restent confidentiels tant qu'ils ne sont pas activés. Leur réservation ne vaut ni présentation nominative ni autorisation de contact direct.

Si le candidat principal ne permet pas de finaliser le recrutement, l'entreprise peut demander l'activation du deuxième, puis du troisième candidat, dans la période de garantie de trois mois et uniquement si les conditions contractuelles de mobilisation sont respectées. Chaque activation fait l'objet d'un engagement individuel traçable avant communication des informations identifiantes et des coordonnées du candidat. L'entreprise conserve sa liberté de décision et n'est jamais obligée d'embaucher un profil qui ne lui convient pas.

La sélection initiale couvre au maximum trois candidats au total : un principal et deux remplaçants. Une fois les trois possibilités consommées, la garantie est épuisée. Toute recherche supplémentaire fait l'objet d'une nouvelle mission, d'un nouveau devis et d'un nouvel engagement. Aucun quatrième profil n'est inclus automatiquement.

Le dispositif porte sur une seule mission de recrutement et, au final, un seul recrutement dans le cadre de cette mission. Les candidats de réserve ne sont pas trois recrutements facturables. Les honoraires de recrutement sont appliqués selon les conditions convenues au recrutement effectivement réalisé ; les modalités de déclenchement et d'imputation doivent être visibles dans le devis.

### Garantie et suivi bilatéral

- Durée : trois mois à compter de la prise de fonction du candidat recruté initialement, selon le point de départ précisément défini au contrat.
- Le suivi est réalisé séparément auprès de l'entreprise et du candidat.
- Le retour de l'entreprise est présenté comme une démarche d'amélioration continue de la qualité des recherches : adéquation du poste, compétences, intégration, missions réellement confiées et difficultés rencontrées.
- Le retour du candidat porte notamment sur la conformité du poste présenté, les missions, la rémunération, les conditions de travail, l'accueil, le management et les raisons de la fin de collaboration.
- Les retours sont conservés avec accès restreint OWNER ; les informations personnelles et les éventuelles allégations sont traitées avec confidentialité et prudence.
- Ces retours aident à examiner les demandes d'activation de la garantie, sans faire de Recrutement Privé un arbitre judiciaire ni lui permettre de qualifier définitivement une rupture d'abusive ou de discriminatoire.
- Les conditions d'éligibilité, exclusions, délais de notification et pièces justificatives doivent être rédigés dans les CGV/contrats et validés juridiquement avant activation. Aucune exclusion automatique ou présomption de faute n'est inventée par la plateforme.
- La garantie n'est ni une obligation pour l'entreprise d'embaucher un candidat de remplacement, ni une garantie de maintien dans l'emploi, ni une prestation d'intérim ou de mise à disposition de personnel.

### Engagement individuel et protection de l'apport de candidat

Avant chaque présentation nominative d'un candidat activé, l'entreprise valide un engagement individuel horodaté qui identifie la mission et le candidat concerné, rappelle l'origine de la présentation par Recrutement Privé, les conditions d'honoraires, la confidentialité et les règles de non-contournement applicables. L'entreprise ne reçoit les coordonnées et le dossier identifiant qu'après cet engagement.

Les candidats de réserve sont présélectionnés et réservés dans le dossier de mission, mais leurs données ne sont pas communiquées à l'entreprise avant activation. Leur consentement à la transmission et leur disponibilité sont vérifiés avant présentation. Une indisponibilité ne doit pas être masquée ni conduire à promettre un profil qui ne peut plus être présenté.

### Participation progressive aux évaluations des trois profils

Le montant maximal des frais d'évaluation associés à l'utilisation successive des trois candidats est de 249 € TTC, ventilé comme suit :

| Étape | Montant dû à l'activation / présentation effective | Cumul |
|---|---:|---:|
| Premier candidat — évaluation initiale | 99 € TTC | 99 € TTC |
| Deuxième candidat — activation du profil de réserve | 80 € TTC supplémentaires | 179 € TTC |
| Troisième candidat — activation du dernier profil de réserve | 70 € TTC supplémentaires | 249 € TTC |

Le plafond cumulé est donc de 249 € TTC pour les trois candidats, et non 249 € par candidat. Les montants de 80 € et 70 € sont des compléments progressifs ; ils ne sont pas des pénalités de rupture. Ils doivent être annoncés clairement dans le devis et facturés uniquement selon le fait générateur défini au contrat (activation demandée et présentation effective du profil). Aucun frais de remplacement ne peut être exigé si le profil n'est pas présenté.

Cette tarification spécifique de la sélection à trois candidats est distincte des forfaits généraux d'entretiens sécurisés déjà référencés à la section E (99 €, 179 €, 249 € pour 1, 2 ou 3 entretiens de 30 minutes avec un même candidat). Le catalogue et les écrans doivent distinguer explicitement ces deux offres pour éviter toute confusion ou double facturation. Si un entretien de 30 minutes est inclus ou facturé séparément dans une activation, cela doit être explicitement défini dans le devis ; aucun double comptage ne doit être appliqué.

Le montant effectivement payé pour l'évaluation du candidat recruté est imputé aux honoraires selon les conditions du devis, sans double encaissement. Le traitement comptable et fiscal des frais liés aux candidats de réserve doit être validé avant activation commerciale.

### Présentation commerciale

Formulation de principe à utiliser dans les devis et supports :
« Votre recrutement bénéficie d'une sélection anticipée de trois profils : un candidat prioritaire et deux solutions de remplacement préparées en amont. Vous disposez ainsi d'une continuité de recherche pendant trois mois, avec une participation d'évaluation progressive plafonnée à 249 € TTC pour les trois profils, sous réserve des conditions de la garantie. »

Ne pas présenter les frais progressifs comme une pénalité, une sanction ou une obligation d'embaucher. Ne pas promettre que les profils de réserve seront disponibles sans vérification au moment de leur activation.

## L. Décision OWNER — espace documentaire unique à deux onglets

L'espace OWNER conserve un seul espace métier intitulé « Devis et facturation », avec deux onglets visibles :
- **Devis** : formulaire de création, prévisualisation, validation et suivi des devis.
- **Facturation** : formulaire de création, émission, suivi des paiements, avoirs et historique des factures.

Le changement d'onglet change l'en-tête et le type de document du formulaire (« Devis » / « Facture »), sans dupliquer les moteurs métier. Les deux onglets partagent le même catalogue tarifaire, les mêmes lignes de prestation, la même fiche entreprise, les mêmes règles fiscales, les mêmes remises et le même moteur de rendu, avec des statuts, numérotations et mentions légales adaptés au type de document.

L'onglet Devis doit pouvoir transformer un devis accepté en facture en conservant les lignes, tarifs, remises, conditions, régime fiscal et compte bancaire snapshot. L'onglet Facturation ne permet jamais de réécrire silencieusement une facture émise.

### Geste commercial OWNER

L'OWNER peut accorder une remise en montant fixe ou en pourcentage, sur une ligne ou sur le total, sans modifier le tarif catalogue. Le document et le journal d'audit conservent le prix de référence, la remise, le prix final, l'auteur, la date et éventuellement le motif interne. Le motif interne reste invisible pour le client. Les calculs et contrôles sont faits côté serveur. Les remises et modifications de tarifs de référence restent strictement OWNER-only ; la permission FACTURATION d'un ADMIN ou CONSULTANT ne leur confère pas ces pouvoirs.

### Gouvernance et assistant Gemini

Gemini peut proposer des ajustements versionnés au catalogue, aux clauses, aux devis brouillons et aux modèles, avec comparaison avant/après. Aucune modification n'est appliquée sans validation explicite de l'OWNER. Gemini ne peut ni modifier une facture émise, ni changer de lui-même les tarifs de référence, les règles de garantie, les conditions de paiement, le régime fiscal, les coordonnées bancaires ou les droits. Les modifications acceptées sont journalisées. La capacité réelle de cet assistant doit être implémentée et testée ; sa seule mention dans ce cahier des charges ne prouve pas qu'elle existe déjà.

## M. Conditions de livraison et statut

Cette consolidation est une spécification de référence destinée à guider l'implémentation dans le chantier financier existant. Elle ne constitue pas une preuve de livraison du formulaire Devis, du formulaire Facturation, du catalogue dynamique, des engagements de présentation, du moteur de garantie trois candidats, des frais progressifs, du suivi bilatéral, des PDFs ou de l'assistant Gemini.

Aucune mise en production ne peut être déclarée tant que les parcours ne sont pas implémentés, testés (droits OWNER, isolation entreprise, consentement candidat, calculs et arrondis, non-contournement, factures immuables, remises, TVA, paiements et garanties), que CI/OWNER Compatibility sont verts, que la Preview est vérifiée et que les contrôles de sauvegarde et de schéma read-only requis sont terminés. Les migrations de production et le déploiement restent soumis à ces contrôles et à la validation explicite requise.


## N. Précisions OWNER — formulaire documentaire, régime fiscal et circuits comptables FR / BE

Cette section précise les exigences de l'espace « Devis et facturation » et prévaut sur toute formulation antérieure moins précise concernant l'interface ou le classement comptable.

### Formulaire unique avec onglets Devis et Facture

Le formulaire OWNER doit être un seul composant métier avec deux onglets clairement visibles :
- **Devis** : l'en-tête du formulaire, le titre du document, les mentions, la numérotation et les actions correspondent à un devis.
- **Facture** : le même formulaire bascule sur l'en-tête, les mentions, la numérotation, les statuts et les actions de facturation.

Le changement d'onglet ne doit pas effacer les informations client ou les lignes déjà saisies sans avertissement. Les champs communs, le catalogue, les remises, les calculs, les données fiscales et bancaires réutilisent les mêmes composants et règles serveur. La conversion d'un devis accepté en facture reprend un instantané des éléments acceptés ; elle ne recalcule pas silencieusement les prix ou les conditions.

### Onglet « Régime fiscal / TVA — statut de l'entreprise »

Le formulaire comprend un onglet ou panneau explicite « Régime fiscal / TVA » permettant à l'OWNER de vérifier le statut fiscal de l'entreprise émettrice avant émission :
- statut d'entreprise configuré (notamment micro-entrepreneur / auto-entrepreneur lorsque ce statut est applicable) ;
- régime de TVA effectivement applicable : franchise en base ou assujettissement à la TVA ;
- numéro de TVA intracommunautaire, lorsqu'il existe et doit figurer sur le document ;
- mention légale correspondante, affichée automatiquement sur l'aperçu du devis ou de la facture ;
- taux et calcul de TVA appliqués, uniquement selon la configuration fiscale validée.

La mention actuellement configurée en franchise en base est : « TVA non applicable, article 293 B du CGI ». Elle ne doit être affichée que lorsque le régime enregistré et les règles applicables le justifient. Le statut micro-entrepreneur / auto-entrepreneur ne doit pas être assimilé automatiquement à la franchise en base : les deux informations doivent être distinguées et vérifiées. Le formulaire doit avertir l'OWNER si les informations fiscales sont incomplètes ou incohérentes et bloquer l'émission si une mention ou donnée légalement requise manque. Les changements de régime sont réservés à l'OWNER, journalisés et ne modifient jamais rétroactivement les documents déjà émis.

### Dossiers et flux comptables séparés — compte français et compte belge

Le choix du compte bancaire de réception détermine obligatoirement le dossier documentaire et le circuit de traitement de l'opération :
- **Compte français (FR)** : classement dans le dossier France et transmission vers le circuit comptable français existant, selon les règles de ce circuit.
- **Compte belge (BE)** : classement dans un dossier Belgique distinct. Les factures, avoirs, paiements, justificatifs et rapprochements associés au compte belge ne sont jamais injectés automatiquement dans le dossier d'envoi comptable français.

Le dossier Belgique doit conserver ses propres documents, références, statuts de transmission et traces de rapprochement. Il peut être consulté et exporté séparément par l'OWNER. Aucun transfert vers le dossier France ou vers un connecteur comptable français ne peut être automatique. Toute transmission exceptionnelle doit être initiée explicitement par l'OWNER après vérification de la destination et des exigences comptables applicables ; elle doit être journalisée.

Le classement repose sur le compte réellement sélectionné et son instantané au moment de l'émission ou de l'encaissement, pas uniquement sur le pays de l'entreprise cliente. Le pays du client, le lieu de prestation et les règles de TVA peuvent avoir des conséquences fiscales distinctes : le système ne doit pas déduire le régime fiscal uniquement de l'IBAN utilisé.

### Tests obligatoires avant mise en production

- Basculer Devis / Facture sans perte silencieuse des données saisies et avec en-tête, mentions et actions corrects.
- Vérifier l'aperçu et le PDF pour franchise en base, TVA applicable et données fiscales manquantes.
- Vérifier que le statut micro-entrepreneur n'active pas à lui seul la franchise en base.
- Émettre un document avec compte FR et vérifier son classement dans le dossier France.
- Émettre un document avec compte BE et vérifier son classement exclusivement dans le dossier Belgique.
- Vérifier qu'aucune facture BE, aucun avoir BE, aucun paiement BE ni justificatif BE ne part dans le dossier de transmission comptable français.
- Vérifier les exports séparés, les droits OWNER, les journaux d'audit et l'absence de régression sur les factures historiques.


## O. Orientation OWNER — collaboration ADMIN et prestations facturées aux entreprises clientes

Cette orientation complète le suivi financier et les paiements des collaborateurs. Elle constitue un cadrage à valider juridiquement et fiscalement ; elle n'autorise pas à convertir artificiellement un salaire en facture de prestation.

### Objectif commercial et financier

Lorsque le besoin réel de l'entreprise cliente correspond à une prestation autonome qu'un professionnel peut fournir en son nom, Recrutement Privé pourra proposer un parcours contractuel dans lequel :
- l'entreprise cliente commande et règle directement la prestation au prestataire indépendant ;
- le prestataire est juridiquement et économiquement autonome, immatriculé et responsable de ses obligations fiscales et sociales ;
- la prestation est définie par un périmètre, un résultat ou livrable, un calendrier, un prix et des critères de réception ;
- Recrutement Privé intervient, selon le contrat réellement conclu, comme apporteur d'affaires ou plateforme de mise en relation et facture séparément sa commission ou ses frais convenus ;
- les flux financiers, factures, responsabilités et éventuelles commissions sont tracés séparément.

Ce modèle n'est applicable que si l'entreprise cliente achète réellement un service autonome et non la simple présence ou la mise à disposition d'une personne.

### Interdictions et garde-fous

- Ne jamais imposer à un ADMIN de créer une micro-entreprise ou de facturer une activité qui, dans les faits, est un emploi salarié.
- Ne jamais utiliser une entreprise cliente comme simple payeur de la rémunération d'un ADMIN qui reste sous l'autorité de Recrutement Privé.
- Ne jamais maquiller une rémunération, un salaire, une prime ou un lien de subordination en facture, commission ou sous-traitance.
- Ne pas considérer le seul statut indépendant ou l'existence d'un contrat commercial comme une preuve suffisante d'autonomie.
- Si Recrutement Privé fixe les horaires, donne des ordres permanents, contrôle l'exécution comme un employeur ou peut sanctionner la personne, faire examiner le risque de requalification avant toute contractualisation.
- Ne pas mettre en place de prêt lucratif de main-d'œuvre ou de marchandage sous couvert d'une prestation.
- Ne pas déduire automatiquement qu'un ADMIN est salarié, indépendant ou prestataire : le statut réel et le rôle de chaque personne sont examinés individuellement.
- Les rôles applicatifs ADMIN et CONSULTANT restent des rôles de sécurité dans la plateforme ; ils ne déterminent pas à eux seuls le statut juridique, social ou fiscal de la personne.

### Parcours à concevoir dans la plateforme

1. Qualifier le besoin de l'entreprise : résultat attendu, prestation précise, autonomie d'exécution et compétences nécessaires.
2. Identifier le véritable fournisseur contractuel : professionnel indépendant, société prestataire, Recrutement Privé ou employeur légal.
3. Vérifier les éléments administratifs requis et, lorsque les seuils légaux l'exigent, les justificatifs de vigilance.
4. Générer les contrats et devis correspondant au modèle réellement retenu, sans modèle unique appliqué à toutes les situations.
5. Facturer le client par le fournisseur réel de la prestation ; si Recrutement Privé facture une commission d'apport ou d'intermédiation, celle-ci fait l'objet d'une ligne et d'un contrat distincts.
6. Enregistrer les paiements directement au bon bénéficiaire et conserver les factures, preuves, commissions et rapprochements dans le circuit comptable approprié.
7. Si la relation relève en réalité du salariat, orienter vers un contrat de travail et un processus de paie conforme plutôt que vers une facture de complaisance.

### Validation préalable obligatoire

Avant activation, faire valider par un avocat en droit social et un expert-comptable :
- la qualification de la relation entre Recrutement Privé, l'entreprise cliente et le prestataire ;
- le risque de lien de subordination, de prêt illicite de main-d'œuvre, de marchandage ou de salariat déguisé ;
- la rédaction des contrats, la responsabilité professionnelle et les assurances ;
- le traitement TVA, fiscal, social et comptable des factures et commissions ;
- les obligations de vérification et de conservation des justificatifs.

Aucun paiement, contrat, commission ou changement de statut ne doit être activé automatiquement par l'application sur la seule base d'une sélection ADMIN. L'OWNER valide le modèle contractuel et ses paramètres après avis professionnel.

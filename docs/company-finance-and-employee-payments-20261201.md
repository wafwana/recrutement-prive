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
| Garantie de remplacement | 6 mois |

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

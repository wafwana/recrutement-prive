# Espace entreprise — pipeline candidatures et décisions (Pôle 1, Lot C)

## Inventaire de l'existant (main `75c56e26`, vérifié avant construction)

- `app/espace/entreprise/CompanyDashboard.tsx` : offres, présentations
  confidentielles, KPIs, profil, pays de sourcing ; candidatures en liste
  **non cliquable**, statut brut, aucun détail ni décision depuis le dashboard.
- `app/espace/entreprise/offres/[jobId]/page.tsx` : candidats présentés de
  l'offre, profil anonymisé, formulaire de statut **libre** (toute transition,
  notes libres) via la server action `updateApplicationStatus`, historique de
  l'offre. Aucun matching expliqué, aucun motif de refus.
- `app/espace/entreprise/presentation/[presentationId]/page.tsx` : présentation
  Executive Search anonymisée, contacts sécurisés, Decision Gate après 3
  contacts (flux distinct, inchangé).
- `app/api/entreprise/applications/route.ts` (GET liste) : déjà scopée
  entreprise + présentations, identité masquée hors déblocage.
- `app/api/entreprise/applications/[applicationId]/route.ts` (GET/PATCH) :
  isolation présentée vérifiée, audit `RecruitmentHistory`, notification
  candidat `decision` — mais transitions libres, refus sans motif, GET
  exposant l'acteur d'historique complet et l'offre brute (pièce jointe
  incluse), aucune notification entreprise, server action sans notification.

## Chaînon construit (sans dupliquer l'existant)

- `lib/company/application-pipeline.ts` — règles pures : transitions fermées
  étape par étape (`SUBMITTED → REVIEWING → INTERVIEW/SHORTLISTED → HIRED`,
  refus depuis toute étape active, réouverture `REJECTED → REVIEWING`,
  `HIRED` terminal), motif de refus obligatoire en **liste fermée** (interne,
  jamais transmis au candidat), projection anonymisée + matching expliqué par
  le moteur unique (`lib/matching/candidate-job`), historique assaini.
- `lib/company/application-decision.ts` — service unique utilisé par l'API
  PATCH **et** la server action : revérification fail-closed en base (offre de
  l'entreprise + candidature présentée), garde optimiste anti-course, audit
  `RecruitmentHistory` (motif codé), notifications candidat **et** membres
  entreprise via `lib/notifications` (aucune identité/coordonnée de l'autre
  partie, déduplication par événement).
- `app/espace/entreprise/candidatures/[applicationId]/page.tsx` — dossier
  candidature : profil anonymisé (identité/coordonnées/documents uniquement si
  `isIdentityUnlocked`), compétences, matching expliqué avec écarts et
  disclaimer, historique des statuts, décision, états vides, responsive et
  accessibilité (labels, focus visible, rôles status/alert).
- Dashboard : candidatures cliquables vers le dossier, statuts en français,
  état vide explicite. Page offre : lien dossier + même formulaire de décision
  (déplacé en `app/espace/entreprise/ApplicationStatusForm.tsx`, partagé).
- API détail : projection assainie (plus d'acteur brut ni d'offre brute),
  `allowedNextStatuses`, matching ; PATCH : `rejectionReason` liste fermée,
  409 transition invalide / conflit, 400 motif manquant, réponse minimale.

## Règles préservées

- Anonymat candidat jusqu'au déblocage du flux existant ; aucune décision
  automatique ; isolation inter-entreprises fail-closed côté serveur.
- Aucune migration, aucun nouveau modèle, aucune dépendance.
- Décision OWNER en attente : fusion de la PR et vérification en session
  entreprise réelle après déploiement (non vérifié à ce stade).

## Tests

- `npm run test:company-application-pipeline` (ajouté à la CI `verify`) :
  transitions valides/invalides, motif de refus, anonymat de la projection,
  notifications sans donnée sensible, contrats statiques, et intégration DB
  (isolation A/B lecture + décision, 409/400, audit) exécutée par la CI avec
  PostgreSQL ; sautée localement sans `DATABASE_URL`.

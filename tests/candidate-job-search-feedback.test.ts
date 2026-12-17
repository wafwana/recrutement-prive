import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_OFFER_FILTERS,
  dismissOffer,
  filterAndSortOffers,
  listDismissedOffers,
  parseDismissedOffers,
  parseOfferFilters,
  restoreOffer,
  validateDismissInput,
  type DismissedOffer,
  type JobFeedbackStore,
  type SearchableOffer,
} from "../lib/candidate/job-search";
import { matchCandidateToJob } from "../lib/matching/candidate-job";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

function memoryStore(): JobFeedbackStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async read(userId) {
      return data.get(userId) ?? null;
    },
    async write(userId, dismissed: DismissedOffer[]) {
      data.set(userId, { dismissed });
    },
  };
}

const candidateA = { userId: "user-candidat-a", role: "CANDIDAT" };
const candidateB = { userId: "user-candidat-b", role: "CANDIDAT" };

function offer(overrides: Partial<SearchableOffer>): SearchableOffer {
  return {
    jobId: "job-1",
    title: "Directeur de production",
    companyName: "Exemple Industrie",
    location: "Lille, France",
    description: "Pilotage de la production et de la qualité.",
    requiredSkills: ["Production", "Qualité"],
    categoryCode: "INDUSTRIE",
    subCategoryCode: "PRODUCTION",
    score: 80,
    createdAt: "2026-12-10T08:00:00.000Z",
    ...overrides,
  };
}

const offers: SearchableOffer[] = [
  offer({ jobId: "job-prod", score: 80, createdAt: "2026-12-10T08:00:00.000Z" }),
  offer({
    jobId: "job-dev",
    title: "Développeur TypeScript",
    companyName: "Exemple Tech",
    location: "Lyon, France",
    description: "Applications web.",
    requiredSkills: ["TypeScript"],
    categoryCode: "IT",
    subCategoryCode: "DEV_LOGICIEL",
    score: 45,
    createdAt: "2026-12-15T08:00:00.000Z",
  }),
  offer({
    jobId: "job-maint",
    title: "Responsable maintenance",
    location: "Arras, France",
    description: "Maintenance industrielle.",
    requiredSkills: ["Maintenance"],
    categoryCode: "INDUSTRIE",
    subCategoryCode: "MAINTENANCE",
    score: 20,
    createdAt: "2026-12-16T08:00:00.000Z",
  }),
];

test("filtres : mot-clé insensible aux accents, secteur/sous-catégorie par codes, lieu, score minimum", () => {
  const byKeyword = filterAndSortOffers(offers, { ...DEFAULT_OFFER_FILTERS, query: "developpeur typescript" });
  assert.deepEqual(byKeyword.map((item) => item.jobId), ["job-dev"]);

  const bySector = filterAndSortOffers(offers, { ...DEFAULT_OFFER_FILTERS, sectorCode: "INDUSTRIE" });
  assert.deepEqual(bySector.map((item) => item.jobId), ["job-prod", "job-maint"]);

  const bySubCategory = filterAndSortOffers(offers, {
    ...DEFAULT_OFFER_FILTERS,
    sectorCode: "INDUSTRIE",
    subCategoryCode: "MAINTENANCE",
  });
  assert.deepEqual(bySubCategory.map((item) => item.jobId), ["job-maint"]);

  const byLocation = filterAndSortOffers(offers, { ...DEFAULT_OFFER_FILTERS, location: "lyon" });
  assert.deepEqual(byLocation.map((item) => item.jobId), ["job-dev"]);

  const byScore = filterAndSortOffers(offers, { ...DEFAULT_OFFER_FILTERS, minScore: 50 });
  assert.deepEqual(byScore.map((item) => item.jobId), ["job-prod"]);
});

test("tri score par défaut, tri date sur demande, offres écartées masquées", () => {
  const byScore = filterAndSortOffers(offers, DEFAULT_OFFER_FILTERS);
  assert.deepEqual(byScore.map((item) => item.jobId), ["job-prod", "job-dev", "job-maint"]);

  const byDate = filterAndSortOffers(offers, { ...DEFAULT_OFFER_FILTERS, sort: "date" });
  assert.deepEqual(byDate.map((item) => item.jobId), ["job-maint", "job-dev", "job-prod"]);

  const withoutDismissed = filterAndSortOffers(offers, DEFAULT_OFFER_FILTERS, new Set(["job-prod"]));
  assert.deepEqual(withoutDismissed.map((item) => item.jobId), ["job-dev", "job-maint"]);
});

test("parseOfferFilters : codes taxonomie validés, score borné, valeurs inconnues ignorées", () => {
  const parsed = parseOfferFilters({
    q: "  production ",
    secteur: "industrie",
    sousCategorie: "PRODUCTION",
    lieu: "Lille",
    scoreMin: "150",
    tri: "date",
  });
  assert.equal(parsed.query, "production");
  assert.equal(parsed.sectorCode, "INDUSTRIE");
  assert.equal(parsed.subCategoryCode, "PRODUCTION");
  assert.equal(parsed.minScore, 100);
  assert.equal(parsed.sort, "date");

  const invalid = parseOfferFilters({ secteur: "SECTEUR_INVENTE", sousCategorie: "PRODUCTION", scoreMin: "abc", tri: "autre" });
  assert.equal(invalid.sectorCode, null);
  assert.equal(invalid.subCategoryCode, null);
  assert.equal(invalid.minScore, 0);
  assert.equal(invalid.sort, "score");

  // Sous-catégorie d'un autre secteur : rejetée, pas de filtre incohérent.
  const mismatched = parseOfferFilters({ secteur: "IT", sousCategorie: "PRODUCTION" });
  assert.equal(mismatched.sectorCode, "IT");
  assert.equal(mismatched.subCategoryCode, null);
});

test("écartement puis réaffichage : persistance par candidat, réversible", async () => {
  const store = memoryStore();
  const afterDismiss = await dismissOffer(
    store,
    candidateA,
    { jobId: "job-prod", reason: "LOCALISATION", comment: "Trop éloigné de mon domicile." },
    new Date("2026-12-17T08:00:00.000Z"),
  );
  assert.equal(afterDismiss.length, 1);
  assert.equal(afterDismiss[0]?.reason, "LOCALISATION");
  assert.equal(afterDismiss[0]?.dismissedAt, "2026-12-17T08:00:00.000Z");

  // Relecture depuis le store (persistance), pas seulement le retour mémoire.
  const reread = await listDismissedOffers(store, candidateA);
  assert.deepEqual(reread.map((entry) => entry.jobId), ["job-prod"]);

  // Écarter à nouveau met à jour le motif sans doublon.
  const updated = await dismissOffer(store, candidateA, { jobId: "job-prod", reason: "AUTRE" });
  assert.equal(updated.length, 1);
  assert.equal(updated[0]?.reason, "AUTRE");
  assert.equal(updated[0]?.comment, null);

  const afterRestore = await restoreOffer(store, candidateA, { jobId: "job-prod" });
  assert.equal(afterRestore.length, 0);
  assert.equal((await listDismissedOffers(store, candidateA)).length, 0);
});

test("permissions : autre candidat et rôle non candidat refusés, isolation des données", async () => {
  const store = memoryStore();
  await dismissOffer(store, candidateA, { jobId: "job-prod", reason: "SECTEUR_METIER" });

  // Le candidat B ne voit pas le feedback du candidat A.
  assert.equal((await listDismissedOffers(store, candidateB)).length, 0);

  // Tentative d'écriture/lecture pour un autre candidat : refusée.
  await assert.rejects(
    dismissOffer(store, candidateB, { jobId: "job-dev", reason: "AUTRE", targetUserId: candidateA.userId }),
    /propres recommandations/,
  );
  await assert.rejects(listDismissedOffers(store, candidateB, candidateA.userId), /propres recommandations/);
  await assert.rejects(
    restoreOffer(store, candidateB, { jobId: "job-prod", targetUserId: candidateA.userId }),
    /propres recommandations/,
  );

  // Rôles non candidat refusés (fail-closed), y compris OWNER/ADMIN/ENTREPRISE.
  for (const role of ["ENTREPRISE", "ADMIN", "OWNER", "CONSULTANT", ""]) {
    await assert.rejects(
      dismissOffer(store, { userId: "user-x", role }, { jobId: "job-dev", reason: "AUTRE" }),
      /réservé au candidat/,
    );
  }

  // Le feedback de A est intact après toutes les tentatives.
  const intact = await listDismissedOffers(store, candidateA);
  assert.deepEqual(intact.map((entry) => entry.jobId), ["job-prod"]);
});

test("motif invalide rejeté, commentaire borné, offre invalide rejetée", async () => {
  const store = memoryStore();
  await assert.rejects(
    dismissOffer(store, candidateA, { jobId: "job-prod", reason: "MOTIF_LIBRE_INVENTE" }),
    /motif dans la liste/,
  );
  await assert.rejects(dismissOffer(store, candidateA, { jobId: "job-prod" }), /motif dans la liste/);
  await assert.rejects(
    dismissOffer(store, candidateA, { jobId: "job-prod", reason: "AUTRE", comment: "x".repeat(501) }),
    /500 caractères/,
  );
  await assert.rejects(dismissOffer(store, candidateA, { jobId: "", reason: "AUTRE" }), /Offre invalide/);
  assert.equal((await listDismissedOffers(store, candidateA)).length, 0);

  assert.equal(validateDismissInput({ jobId: "job-1", reason: "AUTRE", comment: "  ok  " }).ok, true);
});

test("parseDismissedOffers : valeur corrompue tolérée, entrées invalides ignorées", () => {
  assert.deepEqual(parseDismissedOffers(null), []);
  assert.deepEqual(parseDismissedOffers("n'importe quoi"), []);
  const parsed = parseDismissedOffers({
    dismissed: [
      { jobId: "job-1", reason: "AUTRE", comment: null, dismissedAt: "2026-12-17T08:00:00.000Z" },
      { jobId: "job-2", reason: "INVENTE", dismissedAt: "2026-12-17T08:00:00.000Z" },
      { reason: "AUTRE" },
      "junk",
    ],
  });
  assert.deepEqual(parsed.map((entry) => entry.jobId), ["job-1"]);
});

test("score affiché = moteur de matching unifié, aucun second moteur", () => {
  const match = matchCandidateToJob(
    { skills: ["Production", "Qualité"], experienceYears: 8, primaryCategoryCode: "INDUSTRIE", subCategoryCodes: ["PRODUCTION"] },
    {
      requiredSkills: ["Production", "Qualité"],
      requiredExperienceYears: 5,
      title: "Directeur de production",
      description: "Pilotage de la production.",
      location: "Lille, France",
      categoryCode: "INDUSTRIE",
      subCategoryCode: "PRODUCTION",
    },
  );
  assert.ok(match.score >= 25);
  assert.deepEqual(match.matchedSkills, ["Production", "Qualité"]);

  const page = read("app/espace/candidat/offres/page.tsx");
  assert.match(page, /matchCandidateToJob/);
  assert.match(page, /session\.user\.role !== "CANDIDAT"/);
  assert.match(page, /status: "OPEN"/);
  // Candidature directe existante + lien détail, offres écartées section dédiée.
  assert.match(page, /\/espace\/candidat\?jobId=/);
  assert.match(page, /\/offres\/\$\{offer\.jobId\}/);
  assert.match(page, /Offres écartées/);
  assert.match(page, /aria-live="polite"/);
  for (const id of ["offres-q", "offres-secteur", "offres-sous-categorie", "offres-lieu", "offres-score-min", "offres-tri"]) {
    assert.match(page, new RegExp(`htmlFor="${id}"`));
    assert.match(page, new RegExp(`id="${id}"`));
  }
});

test("actions serveur : rôle candidat, offre ouverte, audit sans commentaire, motif jamais vers l'entreprise", () => {
  const actions = read("app/espace/candidat/actions.ts");
  assert.match(actions, /export async function dismissRecommendedJob/);
  assert.match(actions, /export async function restoreDismissedJob/);
  assert.match(actions, /CANDIDATE_JOB_FEEDBACK_DISMISSED/);
  assert.match(actions, /CANDIDATE_JOB_FEEDBACK_RESTORED/);
  // Aucun envoi email/notification du motif, aucune décision automatique.
  const feedbackSection = actions.slice(actions.indexOf("dismissRecommendedJob"));
  assert.doesNotMatch(feedbackSection, /notify|sendEmail|application\.update|job\.update/);
});

test("persistance SystemSetting existante, aucune migration, navigation raccordée", () => {
  const store = read("lib/candidate/job-feedback-store.ts");
  assert.match(store, /prisma\.systemSetting\.upsert/);
  assert.match(store, /candidate:job-feedback:/);

  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  assert.match(nav, /\/espace\/candidat\/offres/);
  const dictionaries = read("lib/i18n/dictionaries.ts");
  assert.equal(dictionaries.match(/"ws_candidate_offers"/g)?.length, 7);

  const candidatePage = read("app/espace/candidat/page.tsx");
  assert.match(candidatePage, /dismissedJobIds\.has\(job\.id\)/);
  const matches = read("app/espace/candidat/CandidateJobMatches.tsx");
  assert.match(matches, /\/espace\/candidat\/offres/);

  // La page publique /offres ne doit pas exposer les annonces : inchangée par ce lot.
  const publicOffers = read("app/offres/page.tsx");
  assert.doesNotMatch(publicOffers, /job-search|DismissOffer|listDismissedOffers/);
});

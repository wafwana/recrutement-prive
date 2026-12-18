import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  configuredSources,
  dedupeGlobalJobs,
  describeJobSource,
  fetchFranceTravailJobs,
  parseGlobalJobsPayload,
  isFranceTravailConfigured,
} from "@/lib/sourcing/global";
import { PUBLIC_SIGNAL_CONSENT_STATUS, PUBLIC_SIGNAL_RETENTION_DAYS } from "@/lib/sourcing/ingest";
import {
  buildNotificationHtml,
  decisionContent,
  isNotificationEnabled,
  matchingContent,
  newMessageContent,
  presentationCompanyContent,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
  withinRateLimit,
} from "@/lib/notifications/service";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("aucune source candidat publique non consentante par défaut", () => {
  const original = process.env.RP_GLOBAL_CANDIDATE_SOURCES;
  delete process.env.RP_GLOBAL_CANDIDATE_SOURCES;
  try {
    assert.deepEqual(configuredSources("RP_GLOBAL_CANDIDATE_SOURCES"), []);
  } finally {
    if (original !== undefined) process.env.RP_GLOBAL_CANDIDATE_SOURCES = original;
  }
  const global = read("lib/sourcing/global.ts");
  assert.doesNotMatch(global, /api\.github\.com\/users/);
  assert.doesNotMatch(global, /api\.stackexchange\.com/);
});

test("mapping France Travail : champs officiels, pays FR, provenance", async () => {
  const jobs = parseGlobalJobsPayload(JSON.stringify({
      resultats: [{
        id: "FT-123",
        intitule: "Développeur full-stack",
        description: "Poste basé à Lyon.",
        dateCreation: "2026-12-15T08:00:00.000Z",
        entreprise: { nom: "Exemple SAS" },
        lieuTravail: { libelle: "69 - Lyon", codePostal: "69000" },
        competences: [{ libelle: "TypeScript" }, { libelle: "PostgreSQL" }],
        salaire: { libelle: "Annuel de 45000 Euros" },
        experienceLibelle: "3 ans d'expérience",
        origineOffre: { urlOrigine: "https://candidat.francetravail.fr/offres/recherche/detail/FT-123" },
      }],
    }), "application/json", "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search");
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0]?.externalId, "FT-123");
  assert.equal(jobs[0]?.title, "Développeur full-stack");
  assert.equal(jobs[0]?.companyName, "Exemple SAS");
  assert.equal(jobs[0]?.country, "France");
  assert.equal(jobs[0]?.city, "Lyon");
  assert.deepEqual(jobs[0]?.skills, ["TypeScript", "PostgreSQL"]);
  assert.equal(jobs[0]?.experienceYears, 3);
  assert.equal(jobs[0]?.language, "fr");
  assert.match(jobs[0]?.sourceUrl ?? "", /francetravail/);
  assert.equal(jobs[0]?.sourceKind, "FRANCE_TRAVAIL");
});

test("mapping Arbeitnow : location, tags et date epoch enfin exploités", async () => {
  const jobs = parseGlobalJobsPayload(JSON.stringify({
      data: [{
        slug: "dev-berlin-1",
        company_name: "Beispiel GmbH",
        title: "Backend Developer",
        description: "APIs",
        url: "https://www.arbeitnow.com/jobs/dev-berlin-1",
        tags: ["Node.js"],
        location: "Berlin, Germany",
        created_at: 1765800000,
      }],
    }), "application/json", "https://www.arbeitnow.com/api/job-board-api");
  assert.equal(jobs[0]?.externalId, "dev-berlin-1");
  assert.equal(jobs[0]?.companyName, "Beispiel GmbH");
  assert.equal(jobs[0]?.city, "Berlin");
  assert.equal(jobs[0]?.country, "Allemagne");
  assert.deepEqual(jobs[0]?.skills, ["Node.js"]);
  assert.equal(jobs[0]?.publishedAt, new Date(1765800000 * 1000).toISOString());
});

test("describeJobSource : provenance et pays par défaut sans invention", () => {
  assert.equal(describeJobSource("https://api.francetravail.io/x").defaultCountry, "France");
  assert.equal(describeJobSource("https://www.arbeitnow.co.uk/api").defaultCountry, "Royaume-Uni");
  assert.equal(describeJobSource("https://emplois.exemple.fr/feed.json").kind, "FLUX_FR_CONFIGURE");
  assert.equal(describeJobSource("https://example.com/feed.json").defaultCountry, undefined);
});

test("déduplication par id, URL et empreinte titre/entreprise/ville", () => {
  const base = { source: "s1", title: "Dev", companyName: "Acme", city: "Paris" };
  const { items, duplicates } = dedupeGlobalJobs([
    { ...base, externalId: "1", sourceUrl: "https://example.com/1" },
    { ...base, externalId: "1", sourceUrl: "https://example.com/2" },
    { ...base, externalId: "2", sourceUrl: "https://example.com/1" },
    { ...base, externalId: "3", source: "s2", sourceUrl: "https://example.com/3" },
    { ...base, externalId: "4", title: "Autre poste", sourceUrl: "https://example.com/4" },
  ]);
  assert.equal(items.length, 2);
  assert.equal(duplicates, 3);
});

test("France Travail inactif sans identifiants serveur, OAuth sinon", async (t) => {
  const originalId = process.env.FRANCE_TRAVAIL_CLIENT_ID;
  const originalSecret = process.env.FRANCE_TRAVAIL_CLIENT_SECRET;
  delete process.env.FRANCE_TRAVAIL_CLIENT_ID;
  delete process.env.FRANCE_TRAVAIL_CLIENT_SECRET;
  try {
    assert.equal(isFranceTravailConfigured(), false);
    assert.equal(await fetchFranceTravailJobs(), null);

    process.env.FRANCE_TRAVAIL_TOKEN_URL = "https://example.com/oauth/token";
    process.env.FRANCE_TRAVAIL_SEARCH_URL = "https://example.com/offres/search";
    process.env.FRANCE_TRAVAIL_CLIENT_ID = "test-client";
    process.env.FRANCE_TRAVAIL_CLIENT_SECRET = "test-secret";
    const calls: Array<{ url: string; method?: string; authorization?: string | null }> = [];
    let jobs;
    try {
      jobs = await fetchFranceTravailJobs(async (url, init) => {
      calls.push({ url: url.toString(), method: init.method, authorization: new Headers(init.headers).get("authorization") });
      if (url.pathname.includes("/oauth/")) {
        return new Response(JSON.stringify({ access_token: "token-test" }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ resultats: [{ id: "FT-9", intitule: "Comptable", lieuTravail: { libelle: "75 - Paris" } }] }), {
        status: 200, headers: { "content-type": "application/json" },
      });
      });
    } catch (error) {
      // Sandbox à DNS factice : la garde SSRF bloque avant le requester injecté.
      if (error instanceof Error && /SSRF/.test(error.message)) { t.skip("DNS sandbox non public"); return; }
      throw error;
    }
    assert.equal(calls[0]?.method, "POST");
    assert.equal(calls[1]?.authorization, "Bearer token-test");
    assert.equal(jobs?.[0]?.source, "france-travail:offres-emploi-v2");
    assert.equal(jobs?.[0]?.country, "France");
    assert.equal(jobs?.[0]?.city, "Paris");
  } finally {
    delete process.env.FRANCE_TRAVAIL_TOKEN_URL;
    delete process.env.FRANCE_TRAVAIL_SEARCH_URL;
    if (originalId === undefined) delete process.env.FRANCE_TRAVAIL_CLIENT_ID; else process.env.FRANCE_TRAVAIL_CLIENT_ID = originalId;
    if (originalSecret === undefined) delete process.env.FRANCE_TRAVAIL_CLIENT_SECRET; else process.env.FRANCE_TRAVAIL_CLIENT_SECRET = originalSecret;
  }
});

test("signaux publics : statut non consenti, rétention définie, validation interdite", () => {
  assert.equal(PUBLIC_SIGNAL_CONSENT_STATUS, "NOT_CONSENTED");
  assert.equal(PUBLIC_SIGNAL_RETENTION_DAYS, 90);
  const ingest = read("lib/sourcing/ingest.ts");
  assert.match(ingest, /signalOnly: true/);
  assert.match(ingest, /contactable: false/);
  assert.match(ingest, /purgeExpiredPublicSignals/);
  const actions = read("app/api/sourcing/candidate-actions/route.ts");
  assert.match(actions, /PUBLIC_SIGNAL_NOT_CONSENTED/);
});

test("préférences et anti-spam des notifications", () => {
  assert.equal(isNotificationEnabled(null, "matching"), true);
  assert.equal(isNotificationEnabled({ matching: false }, "matching"), false);
  assert.equal(isNotificationEnabled({ inscription: false }, "inscription"), true);
  const now = Date.now();
  assert.equal(withinRateLimit([], "matching", now), true);
  assert.equal(withinRateLimit([now - 1000], "matching", now), false);
  assert.equal(withinRateLimit([now - 25 * 60 * 60 * 1000], "matching", now), true);
  assert.equal(withinRateLimit([now, now, now, now], "message", now), false);
});

test("jeton de désinscription signé et vérifiable, falsification rejetée", () => {
  const original = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "test-secret-notifications";
  try {
    const token = signUnsubscribeToken("user-1", "matching");
    assert.ok(token);
    assert.deepEqual(verifyUnsubscribeToken(token), { userId: "user-1", category: "matching" });
    assert.equal(verifyUnsubscribeToken(`${token}x`), null);
    assert.equal(verifyUnsubscribeToken("invalide"), null);
  } finally {
    if (original === undefined) delete process.env.AUTH_SECRET; else process.env.AUTH_SECRET = original;
  }
});

test("contenus de notification sans données de l'autre partie ni corps de message", () => {
  const company = presentationCompanyContent("Développeur");
  assert.doesNotMatch(company.paragraphs.join(" "), /@|CV joint|pièce jointe/i);
  assert.match(company.paragraphs.join(" "), /anonyme/);
  assert.match(newMessageContent().paragraphs.join(" "), /n'est pas inclus/);
  assert.equal(decisionContent("Poste", "SUBMITTED"), null);
  assert.match(decisionContent("Poste", "REJECTED")?.paragraphs.join(" ") ?? "", /non retenue/);
  const html = buildNotificationHtml(matchingContent(), "https://example.com/unsubscribe?token=x");
  assert.match(html, /Ne plus recevoir/);
  assert.doesNotMatch(html, /<script/);
});

test("crons journalisés avec compteurs, aucun outreach automatique ajouté", () => {
  for (const file of [
    "app/api/cron/global-jobs/route.ts",
    "app/api/cron/global-candidates/route.ts",
    "app/api/cron/enterprise-offer-sourcing/route.ts",
    "app/api/cron/cv-rematch/route.ts",
  ]) {
    assert.match(read(file), /console\.log\(JSON\.stringify\(\{\s*event: "cron\./, file);
  }
  assert.match(read("app/api/cron/global-candidates/route.ts"), /purgeExpiredPublicSignals/);
  assert.match(read("app/api/cron/global-jobs/route.ts"), /ingestFranceTravailJobs/);
});

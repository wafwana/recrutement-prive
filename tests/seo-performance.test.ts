import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { pageMetadata, SHARE_IMAGE } from "../lib/seo/metadata";

const read = (p: string) => readFileSync(p, "utf8");

test("robots bloque espaces privés et API, sitemap public uniquement", () => {
  const r = robots();
  const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
  for (const p of ["/api/", "/espace/", "/owner/"]) assert.ok(JSON.stringify(rules?.disallow).includes(p));
  const urls = sitemap().map((e) => e.url);
  assert.ok(urls.some((u) => u.endsWith("/apport-affaires")));
  assert.ok(urls.every((u) => !u.includes("/espace") && !u.includes("/api")));
});

test("chaque page du sitemap est réellement publique dans le middleware", () => {
  const middleware = read("middleware.ts");
  for (const entry of sitemap()) {
    const path = new URL(entry.url).pathname;
    if (path.startsWith("/inscription")) continue; // préfixe public du middleware
    assert.ok(middleware.includes(`"${path}"`), `${path} absent de PUBLIC_PATHS : l'anonyme serait redirigé vers /connexion`);
  }
  // Les espaces privés restent protégés : aucun élargissement.
  assert.doesNotMatch(middleware, /"\/espace|"\/api/);
});

test("image partage officielle HERO sur tous canaux, métadonnées par pôle", () => {
  const m = pageMetadata("/formation-ia", "T", "D");
  assert.equal(m.alternates?.canonical, "/formation-ia");
  assert.ok(JSON.stringify(m.openGraph).includes("rp-global-partners.jpeg"));
  assert.ok(JSON.stringify(m.twitter).includes(SHARE_IMAGE));
  for (const p of ["app/formation-ia/page.tsx", "app/solutions-technologiques/page.tsx", "app/apport-affaires/page.tsx", "app/offres/page.tsx"])
    assert.match(read(p), /pageMetadata\(/);
});

test("performance : CSS carte hors layout global, cache visuels, compression", () => {
  assert.doesNotMatch(read("app/layout.tsx"), /leaflet\/dist\/leaflet\.css/);
  assert.match(read("app/espace/owner/crm/RecruitmentWorldMap.tsx"), /leaflet\/dist\/leaflet\.css/);
  assert.match(read("app/espace/owner/apport-affaires/BusinessWorldMap.tsx"), /leaflet\/dist\/leaflet\.css/);
  const cfg = read("next.config.ts");
  assert.match(cfg, /compress: true/);
  assert.match(cfg, /poweredByHeader: false/);
  assert.match(cfg, /X-Frame-Options/); // sécurité préservée
});

test("aucun cul-de-sac accueil : partage réel, Pôle 3 direct, sitemap réel", () => {
  const home = read("app/page.tsx");
  assert.match(home, /linkedin\.com\/sharing/);
  assert.match(home, /wa\.me/);
  assert.doesNotMatch(home, /<span>in<\/span>/);
  assert.match(home, /id="pole-3" href="\/formation-ia"/);
  assert.match(home, /href="\/sitemap\.xml"/);
  const offres = read("app/offres/page.tsx");
  assert.doesNotMatch(offres, /#entreprises|#candidats/);
  assert.match(offres, /\/inscription\/entreprise/);
});

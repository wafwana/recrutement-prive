import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("app/page.tsx", "utf8");
const promo = readFileSync("app/components/PromoVideo.tsx", "utf8");

test("vidéo promo juste avant les 4 pôles, hero intact", () => {
  const hero = page.indexOf('id="accueil"');
  const video = page.indexOf("<PromoVideo />");
  const poles = page.indexOf('id="activites"');
  assert.ok(hero > -1 && video > hero && poles > video);
  assert.match(page, /Le talent n’a pas de frontières\./);
});

test("boucle sans son visible, pause hors écran, animations réduites, secours", () => {
  assert.match(promo, /loop/);
  assert.match(promo, /playsInline/);
  assert.match(promo, /preload="auto"/);
  assert.match(promo, /IntersectionObserver/);
  assert.match(promo, /video\.pause\(\)/);
  assert.match(promo, /prefers-reduced-motion/);
  assert.match(promo, /recrutement-prive-promo-poster\.webp\.b64\.txt/);
  assert.match(promo, /onError/);
});

test("inscription gratuite visible à côté de la vidéo", () => {
  assert.match(promo, /Inscription gratuite candidat/);
  assert.match(promo, /href="\/inscription\/entreprise"/);
});

test("logo officiel exact en haut à gauche en permanence", () => {
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(page, /rp-global-partners-seal\.webp\?v=rp-seal-20261014/);
  assert.match(page, /Logo officiel Recrutement Privé/);
  assert.match(css, /\.rp-logo-official/);
  assert.match(css, /\.rp-header>\.rp-brand\{position:relative;width:auto/);
});

test("logo officiel détouré circulaire sur la vidéo, sans fond carré", () => {
  assert.match(promo, /rp-global-partners-seal\.webp\?v=rp-seal-20261229/);
  assert.match(promo, /absolute left-3 top-3 z-10/);
  assert.match(promo, /rounded-full object-contain/);
  assert.match(promo, /pointer-events-none/);
  assert.doesNotMatch(promo, /rp-global-partners-seal[^>]*bg-\[/);
});

test("autoplay dès visible, repart du début, jamais hors écran", () => {
  assert.match(promo, /visibleRef/);
  assert.match(promo, /intersectionRatio >= 0\.05/);
  assert.match(promo, /video\.currentTime = 0/);
  assert.match(promo, /video\.muted = !soundOnRef\.current/);
  assert.match(promo, /onCanPlay/);
  assert.match(promo, /rootMargin: "1200px 0px"/);
  assert.doesNotMatch(promo, /if \(video && videoUrl && !reducedMotion\) video\.play/);
});

test("Safari robuste : attributs en dur, seeked avant play, anti-cache", () => {
  assert.match(promo, /setAttribute\("muted", ""\)/);
  assert.match(promo, /webkit-playsinline/);
  assert.match(promo, /addEventListener\("seeked", start/);
  assert.match(promo, /onLoadedData/);
  assert.match(promo, /v=20261229-safari2/);
  assert.match(promo, /h-20 w-20/);
});

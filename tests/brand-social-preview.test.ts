import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("social previews use the official Recrutement Privé brand composition", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  const image = readFileSync("app/opengraph-image.tsx", "utf8");

  assert.match(layout, /https:\/\/www\.recrutement-prive\.com/);
  assert.match(layout, /opengraph-image\?v=20261210/);
  assert.match(image, /rp-global-skyline\.webp/);
  assert.match(image, /rp-global-partners-seal\.webp/);
  assert.match(image, /Le talent n’a pas de frontières\./);
  assert.match(image, /RECRUTEMENT-PRIVE\.COM/);
  assert.match(image, /width: 1200, height: 630/);
});

test("Open Graph image route is publicly accessible through middleware", () => {
  const middleware = readFileSync("middleware.ts", "utf8");
  assert.match(middleware, /pathname === "\/opengraph-image"/);
  assert.match(middleware, /!pathname\.startsWith\("\/visuals\/"\)[\s\S]*pathname !== "\/opengraph-image"/);
});

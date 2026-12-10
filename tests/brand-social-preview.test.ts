import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("social previews use the original approved Recrutement Privé brand artwork", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  const tree = readFileSync("public/visuals/rp-global-partners.jpeg");

  assert.match(layout, /https:\/\/www\.recrutement-prive\.com/);
  assert.match(layout, /\/visuals\/rp-global-partners\.jpeg\?v=20261210/);
  assert.match(layout, /images: \[shareImage\]/);
  assert.ok(tree.length > 100_000, "official brand artwork must be the full image asset");
});

test("file-based Open Graph route cannot override the approved original share artwork", () => {
  assert.throws(() => readFileSync("app/opengraph-image.tsx", "utf8"), {
    code: "ENOENT",
  });
});

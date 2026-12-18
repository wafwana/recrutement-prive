import assert from "node:assert/strict";
import test from "node:test";
import { fetchPublicOfferUrl } from "../lib/sourcing/raw-offer";

for (const status of [401, 403, 429]) {
  test(`fetchPublicOfferUrl surfaces HTTP ${status} for the blocked-source fallback`, async () => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response("blocked", { status });
    try {
      await assert.rejects(fetchPublicOfferUrl("https://example.com/offre"), new RegExp(`HTTP ${status}`));
    } finally { globalThis.fetch = original; }
  });
}
test("SSRF guard rejects private/local/credential URLs before fetch", async () => {
  let called = false;
  const original = globalThis.fetch;
  globalThis.fetch = async () => { called = true; return new Response("x".repeat(100)); };
  try {
    for (const u of ["http://127.0.0.1/admin","http://10.0.0.5/","http://192.168.1.1/","http://172.16.0.1/","http://169.254.169.254/latest/meta-data/","http://localhost:3000/","https://user:pass@example.com/","file:///etc/passwd"]) {
      await assert.rejects(fetchPublicOfferUrl(u));
    }
    assert.equal(called, false);
  } finally { globalThis.fetch = original; }
});

test("repli anti-boucle : l'URL n'est fetchée que sans texte ni fichier (contrat source)", async () => {
  const { readFileSync } = await import("node:fs");
  const actions = readFileSync("app/espace/owner/offres/nouvelle/raw-actions.ts", "utf8");
  assert.match(actions, /sourceUrl&&rawText\.length<80/);
  assert.match(actions, /offerFile/);
});

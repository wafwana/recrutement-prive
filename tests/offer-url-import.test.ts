import assert from "node:assert/strict";
import test from "node:test";
import { extractOfferDocument, fetchPublicOfferUrl } from "../lib/sourcing/raw-offer";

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

test("HTML sauvegardé type Indeed : l'offre après 200 000 caractères de CSS est extraite (JSON-LD)", () => {
  const filler = "<style>" + ".x{color:red}".repeat(20000) + "</style>";
  const html = `<html><head><title>Responsable RH Sénior - Lille (59) - Indeed.com</title>${filler}</head><body>` +
    `<script type="application/ld+json">${JSON.stringify({"@type":"JobPosting",title:"Responsable RH Sénior",datePosted:"2026-06-17",employmentType:["FULL_TIME"],hiringOrganization:{"@type":"Organization",name:"Action"},jobLocation:{"@type":"Place",address:{"@type":"PostalAddress",addressLocality:"Lille",addressCountry:"FR"}},baseSalary:{"@type":"MonetaryAmount",currency:"EUR",value:{"@type":"QuantitativeValue",minValue:46480,maxValue:66400,unitText:"YEAR"}},description:"<p>Missions RH multisites, management d'équipe.</p>"})}</script></body></html>`;
  assert.ok(html.indexOf("JobPosting") > 200000);
  const extracted = extractOfferDocument(html);
  assert.equal(extracted.title, "Responsable RH Sénior");
  assert.equal(extracted.companyName, "Action");
  assert.equal(extracted.city, "Lille");
  assert.match(extracted.text, /46480 à 66400/);
  assert.match(extracted.text, /Missions RH multisites/);
  assert.doesNotMatch(extracted.text, /color:red/);
});
test("retour visible et responsable OWNER tracés (contrat source)", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync("app/espace/owner/offres/nouvelle/page.tsx", "utf8");
  const actions = readFileSync("app/espace/owner/offres/nouvelle/raw-actions.ts", "utf8");
  assert.match(page, /offreRentree=1/);
  assert.match(page, /RentrerOffreSubmit/);
  assert.match(actions, /responsableOwner/);
  assert.match(actions, /extractOfferDocument/);
});

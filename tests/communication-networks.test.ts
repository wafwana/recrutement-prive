import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NETWORKS, CAMPAIGNS, CONSENT_RULES, campaignUrl, shareLinks } from "../lib/communication/networks";

test("tous les réseaux majeurs ciblés, audiences entreprises/candidats/prestataires", () => {
  const ids = NETWORKS.map((n) => n.id);
  for (const id of ["linkedin", "x", "facebook", "instagram", "youtube", "tiktok", "whatsapp", "telegram", "threads", "pinterest", "google", "email", "partenaires"])
    assert.ok(ids.includes(id as never), id);
  for (const audience of ["entreprises", "candidats", "prestataires"])
    assert.ok(NETWORKS.some((n) => (n.audiences as readonly string[]).includes(audience)), audience);
});

test("campagnes prêtes par pôle et audience, URL UTM canonique", () => {
  assert.equal(CAMPAIGNS.length, 7);
  for (const pole of [1, 2, 3, 4]) assert.ok(CAMPAIGNS.some((c) => c.pole === pole));
  const url = campaignUrl(4, "linkedin", "entreprises-p4");
  assert.match(url, /^https:\/\/www\.recrutement-prive\.com\/apport-affaires\?/);
  assert.match(url, /utm_source=linkedin/);
});

test("partage volontaire multi-réseaux, aucun envoi automatique", () => {
  const links = shareLinks("https://www.recrutement-prive.com", "Recrutement Privé");
  assert.deepEqual(links.map((l) => l.id), ["linkedin", "x", "facebook", "whatsapp", "telegram", "pinterest", "email"]);
  const page = readFileSync("app/page.tsx", "utf8");
  for (const label of ["Partager sur Facebook", "Partager sur Telegram", "Partager sur Pinterest"])
    assert.ok(page.includes(label), label);
});

test("consentement anti-spam explicite", () => {
  const rules = CONSENT_RULES.join(" ");
  assert.match(rules, /Aucun spam/);
  assert.match(rules, /opt-in/);
  assert.match(rules, /validation OWNER/);
});

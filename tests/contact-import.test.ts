import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CONTACT_IMPORT_MAX_LOT,
  buildPoleProspectionEmail,
  normalizeDestination,
  planContactImport,
} from "../lib/outreach/contact-import";

test("destinations : RH Pôle 1, direction tech Pôle 2, formation Pôle 3, direction Pôle 4, Studio séparé", () => {
  assert.equal(normalizeDestination("Pôle 1 — Recrutement"), "POLE1");
  assert.equal(normalizeDestination("RH"), "POLE1");
  assert.equal(normalizeDestination("Pôle 2 — Solutions technologiques"), "POLE2");
  assert.equal(normalizeDestination("Pôle 3 — Formation IA"), "POLE3");
  assert.equal(normalizeDestination("Pôle 4 — Apporteur d'affaires"), "POLE4");
  assert.equal(normalizeDestination("Studio Event 59"), "STUDIO");
  assert.equal(normalizeDestination(""), null);
});

test("import : lots de 25 maximum par pôle, exclusions et doublons", () => {
  const lines = ["nom,entreprise,fonction,email,destination,action"];
  for (let i = 1; i <= 30; i += 1) {
    lines.push(`Contact ${i},Entreprise ${i},DRH,contact${i}@example.fr,Pôle 1 — Recrutement,Importable`);
  }
  lines.push("Studio,Studio Event 59,Direction,studio@example.fr,Studio Event 59,Importable");
  lines.push("Deja,Entreprise,DRH,deja@example.fr,Pôle 1,Déjà contacté — suivi seulement");
  lines.push("Sans Mail,Entreprise,DRH,,Pôle 3 — Formation IA,Sans e-mail");
  lines.push("Doublon,Entreprise,DRH,contact1@example.fr,Pôle 1,Importable");
  lines.push("Incertain,Entreprise,,incertain@example.fr,,Importable");

  const plan = planContactImport(lines.join("\n"), "20261225");
  assert.equal(plan.contacts.length, 30);
  const lots = new Map<string, number>();
  for (const contact of plan.contacts) {
    lots.set(contact.campaignKey, (lots.get(contact.campaignKey) || 0) + 1);
  }
  assert.deepEqual([...lots.values()], [25, 5]);
  assert.ok([...lots.keys()].every((key) => key.startsWith("contacts-owner-20261225-pole1-lot-")));
  assert.equal(plan.skipped.length, 5);
  assert.ok(plan.skipped.some((skip) => skip.reason.includes("Studio Event 59")));
  assert.ok(plan.contacts.every((contact) => contact.html.includes("désinscription")));
});

test("mails par pôle : aucune promesse Qualiopi ni financement au Pôle 3", () => {
  const pole3 = buildPoleProspectionEmail("POLE3", "Test", "Entreprise");
  assert.doesNotMatch(pole3.html, /qualiopi|financement|certifi/i);
  const pole4 = buildPoleProspectionEmail("POLE4", "<script>", "A&B");
  assert.doesNotMatch(pole4.html, /<script>/);
  assert.match(pole4.html, /A&amp;B/);
});

test("routes import et validation : OWNER seul, aucun envoi", () => {
  const importRoute = readFileSync("app/api/owner/outreach/import/route.ts", "utf8");
  const approveRoute = readFileSync("app/api/owner/outreach/lots/approve/route.ts", "utf8");
  for (const source of [importRoute, approveRoute]) {
    assert.match(source, /role !== "OWNER"/);
    assert.doesNotMatch(source, /sendEmail|resend/i);
  }
  assert.match(importRoute, /status: "QUEUED"/);
  assert.match(importRoute, /optedOutAt/);
  assert.match(approveRoute, /CONTACT_IMPORT_MAX_LOT/);
  assert.equal(CONTACT_IMPORT_MAX_LOT, 25);
});

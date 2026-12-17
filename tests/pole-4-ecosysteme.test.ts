import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildAgenda, commercialAssistantAnswer, diagnosticProgress,
  parseCsv, parseDiagnosticState, parseSourcingRows,
} from "../lib/apport-affaires/crm";
import { apportContent, NOTIFICATION_CATEGORIES } from "../lib/notifications/service";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("agenda CRM : classement par échéance, retard calculé, tâches faites exclues", () => {
  const now = new Date("2026-12-17T10:00:00");
  const agenda = buildAgenda([
    { id: "1", opportunityId: "o1", kind: "RELANCE", title: "Relancer", status: "A_FAIRE", dueAt: "2026-12-14T09:00:00" },
    { id: "2", opportunityId: "o1", kind: "TACHE", title: "Aujourd'hui", status: "A_FAIRE", dueAt: "2026-12-17T15:00:00" },
    { id: "3", opportunityId: "o2", kind: "TACHE", title: "Faite", status: "FAIT", dueAt: "2026-12-10T09:00:00" },
    { id: "4", opportunityId: "o2", kind: "RDV", title: "Sans date", status: "A_FAIRE", dueAt: null },
  ], new Map([["o1", "P4-AAAA"], ["o2", "P4-BBBB"]]), now);
  assert.equal(agenda.length, 3);
  assert.equal(agenda[0].bucket, "EN_RETARD");
  assert.equal(agenda[0].daysLate, 3);
  assert.equal(agenda[0].reference, "P4-AAAA");
  assert.equal(agenda[1].bucket, "AUJOURD_HUI");
  assert.equal(agenda[2].bucket, "SANS_ECHEANCE");
});

test("diagnostic 10 étapes : bases fermées, progression et prochaine étape", () => {
  const state = parseDiagnosticState({ steps: {
    DIAGNOSTIC_INITIAL: { done: true, basis: "CONSTATE", note: "Visite" },
    COLLECTE: { done: true, basis: "INVENTE", note: "x".repeat(2000) },
  } });
  assert.equal(state.steps.COLLECTE.basis, "DECLARE");
  assert.equal(state.steps.COLLECTE.note.length, 1000);
  const progress = diagnosticProgress(state);
  assert.deepEqual([progress.done, progress.total, progress.percent], [2, 10, 20]);
  assert.match(progress.nextStep || "", /activité/);
});

test("sourcing : provenance obligatoire, CSV, dédoublonnage, aucune coordonnée inventée", () => {
  assert.equal(parseSourcingRows({ csv: "nom\nX" }), null);
  const parsed = parseSourcingRows({
    sourceRef: "Salon 2026, liste exposants",
    csv: "nom;type;secteur;pays;ville;site;siren\nAcme SAS;FOURNISSEUR;Agro;France;Lille;pas-une-url;123456789\nAcme;CLIENT;;;;;\n;CLIENT;;;;;",
  });
  assert.ok(parsed);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].website, null);
  assert.equal(parsed.rows[0].siren, "123456789");
  assert.equal(parsed.rejected, 2);
  assert.deepEqual(parseCsv("nom;pays\nA;France"), [{ name: "A", country: "France" }]);
});

test("assistant commercial : intentions, refus coordonnées, aucun contact automatique", () => {
  const snap = { opportunities: 5, overdue: 2, negotiations: 1, commissionsToValidate: 3, matches: 4, countries: 2 };
  assert.equal(commercialAssistantAnswer("Donne-moi son email", snap, "OWNER").refused, true);
  assert.match(commercialAssistantAnswer("relances en retard ?", snap, "OWNER").answer, /2 relance/);
  assert.match(commercialAssistantAnswer("matching ?", snap, "OWNER").answer, /4 rapprochement/);
  assert.match(commercialAssistantAnswer("carte mondiale", snap, "APPORTEUR").answer, /2 pays/);
  assert.match(commercialAssistantAnswer("commissions", snap, "APPORTEUR").answer, /Aucun taux par défaut/);
});

test("notifications apport : catégorie raccordée, contenu sans montant ni coordonnée", () => {
  assert.ok(NOTIFICATION_CATEGORIES.includes("apport"));
  const content = apportContent("votre dossier avance", "P4-AAAA");
  assert.equal(content.ctaPath, "/espace/apporteur");
  assert.doesNotMatch(JSON.stringify(content), /€|@|06\s?\d/);
  for (const path of [
    "app/api/owner/apport/referrers/route.ts",
    "app/api/owner/apport/finance/route.ts",
    "app/api/owner/apport/opportunities/route.ts",
  ]) assert.match(read(path).replace(/\n/g, " "), /notifyUserAsync\([^)]*"apport"/, path);
});

test("API écosystème : OWNER strict, apporteur cloisonné, provenance et audit", () => {
  for (const path of [
    "app/api/owner/apport/crm/route.ts",
    "app/api/owner/apport/sourcing/route.ts",
    "app/api/owner/apport/assistant/route.ts",
  ]) assert.match(read(path), /requireOwnerActor/, path);
  assert.match(read("app/api/owner/apport/sourcing/route.ts"), /NON_VERIFIE/);
  assert.match(read("app/api/owner/apport/sourcing/route.ts"), /findCompanyDuplicates/);
  assert.match(read("app/api/apport/assistant/route.ts"), /referrerProfileId: profile\.id/);
  assert.doesNotMatch(read("app/api/apport/assistant/route.ts"), /ownerKind: "OWNER"/);
});

test("interface : panneau écosystème cockpit, assistant apporteur, carte par continent", () => {
  assert.match(read("app/espace/owner/apport-affaires/OwnerApportCockpit.tsx"), /EcosystemPanel/);
  const panel = read("app/espace/owner/apport-affaires/EcosystemPanel.tsx");
  for (const label of ["CRM — relances", "Diagnostic entreprise", "Sourcing commercial", "Assistant commercial"]) {
    assert.match(panel, new RegExp(label));
  }
  assert.match(read("app/espace/apporteur/ApporteurSpace.tsx"), /\/api\/apport\/assistant/);
  assert.match(read("app/espace/owner/apport-affaires/BusinessWorldMap.tsx"), /Filtrer la carte par continent/);
});

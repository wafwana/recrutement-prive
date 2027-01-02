import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { classifyOwnerAlert, ownerAlertData, ownerAlertHref, OWNER_ALERT_PREFIX } from "../lib/owner/alertes-ines";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("classement évolution/trouvaille/décision des notifications existantes", () => {
  assert.equal(classifyOwnerAlert("NOUVELLE INSCRIPTION — Candidat"), "INSCRIPTION");
  assert.equal(classifyOwnerAlert("ALERTE INES — Dossier créé — Dossier créé"), "DOSSIER");
  assert.equal(classifyOwnerAlert("Offre trouvée par le sourcing"), "TROUVAILLE");
  assert.equal(classifyOwnerAlert("Matching rapproché"), "MATCHING");
  assert.equal(classifyOwnerAlert("Proposition candidat prête"), "PROPOSITION");
  assert.equal(classifyOwnerAlert("CV en quarantaine antivirus"), "DOCUMENT");
  assert.equal(classifyOwnerAlert("Demande RGPD à traiter"), "DECISION");
  assert.equal(classifyOwnerAlert("Automatisations pôles du jour"), "EVOLUTION");
});

test("liens directs internes seulement, id invalide neutralisé", () => {
  assert.equal(ownerAlertHref("TROUVAILLE", null, null), "/espace/owner/ines/trouvailles");
  assert.equal(ownerAlertHref("DOSSIER", null, "abc"), "/espace/owner/offres-vivier/abc/dossier");
  assert.equal(ownerAlertHref("DOSSIER", null, "https://evil.example"), "/espace/owner/ines/trouvailles");
  assert.equal(ownerAlertHref("DOCUMENT", null, null), "/espace/owner/cv-en-attente");
  assert.equal(ownerAlertHref("INSCRIPTION", "CANDIDAT", "abc"), "/espace/owner/candidats?fiche=abc");
});

test("alerte créée : préfixe, catégorie, aucune donnée de contact", () => {
  const d = ownerAlertData("DOSSIER", "Dossier créé", "Processus lancé.", "offer_1");
  assert.ok(d.title.startsWith(OWNER_ALERT_PREFIX));
  assert.equal(d.senderRole, "DOSSIER");
  assert.equal(d.status, "UNREAD");
  assert.doesNotMatch(JSON.stringify(d), /@/);
});

test("banderole en haut OWNER, aucune alerte vide, centre et marquage lu OWNER seul", () => {
  assert.match(read("app/espace/layout.tsx"), /role === "OWNER" \? <><OwnerAlertsBanner \/>/);
  assert.match(read("components/owner/OwnerAlertsBanner.tsx"), /summary\.total === 0\) return null/);
  assert.match(read("components/owner/OwnerAlertsBanner.tsx"), /Alertes Ines/);
  assert.match(read("components/owner/OwnerWorkspaceNavigation.tsx"), /\/espace\/owner\/alertes-ines/);
  assert.match(read("app/espace/owner/alertes-ines/page.tsx"), /role !== "OWNER"/);
  assert.match(read("app/espace/owner/alertes-ines/page.tsx"), /Décisions à prendre/);
  const api = read("app/api/owner/alertes-ines/route.ts");
  assert.match(api, /me\.role !== "OWNER"/);
  assert.match(read("app/api/owner/ines/trouvailles/route.ts"), /createOwnerAlert\(/);
  assert.match(read("lib/owner/alertes-ines.ts"), /pendingDecisionCounts/);
});

test("chaque décision affiche Accepter/Refuser directement dans les alertes", () => {
  const page = read("app/espace/owner/alertes-ines/page.tsx");
  assert.match(page, /TrouvailleDecisionButtons kind="OFFER"/);
  assert.match(page, /TrouvailleDecisionButtons kind="PROFILE"/);
  assert.match(page, /Offre à décider/);
  assert.match(page, /Profil à décider/);
  const lib = read("lib/owner/alertes-ines.ts");
  assert.match(lib, /Valider les CV en attente/);
  assert.match(lib, /Suivre les dossiers/);
  assert.doesNotMatch(lib, /Ouvrir l'action/);
});

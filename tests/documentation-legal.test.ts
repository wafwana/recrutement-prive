import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("mentions légales projet : faits vérifiés et champs à compléter marqués", () => {
  const page = read("app/mentions-legales/page.tsx");
  const projet = read("docs/legal/MENTIONS-LEGALES-PROJET.md");
  for (const expected of [
    "WAFWANA WA KALAMBA",
    "521 880 005",
    "521 880 005 00033",
    "13, résidence des Cascades, 59230 Saint-Amand-les-Eaux",
    "chasseur de tête",
    "À COMPLÉTER",
  ]) {
    assert.ok(page.includes(expected), `page mentions légales: ${expected}`);
    assert.ok(projet.includes(expected.replace("À COMPLÉTER", "À COMPLÉTER OWNER")), `projet: ${expected}`);
  }
  assert.ok(!page.includes("PLATESV"), "la licence spectacle Studio Event 59 ne concerne pas Recrutement Privé");
});

test("CGU et CGV sont des squelettes explicitement non validés", () => {
  for (const path of ["docs/legal/CGU-SQUELETTE-NON-VALIDE.md", "docs/legal/CGV-SQUELETTE-NON-VALIDE.md"]) {
    const content = read(path);
    assert.ok(content.includes("NON VALIDÉ"), path);
    assert.ok(content.includes("Points à arbitrer"), path);
  }
});

test("RGPD : compléments marqués à valider, aucun engagement inventé", () => {
  const content = read("docs/legal/RGPD-COMPLEMENTS-A-VALIDER.md");
  assert.ok(content.includes("À VALIDER"));
  assert.ok(content.includes("90 jours"));
  assert.ok(content.includes("non fusionnée"));
});

test("documentation complète présente et indexée", () => {
  for (const path of [
    "docs/README-DOCUMENTATION.md",
    "docs/guides/REGLES-PAR-ROLE.md",
    "docs/guides/GUIDES-PARCOURS.md",
    "docs/operations/SECURITE-DONNEES-CONSERVATION.md",
    "docs/operations/CONTINUITE-ASSISTANTS-DEVELOPPEURS.md",
  ]) {
    assert.ok(existsSync(path), path);
  }
  const continuite = read("docs/operations/CONTINUITE-ASSISTANTS-DEVELOPPEURS.md");
  assert.ok(continuite.includes("interdiction de fusion"));
  assert.ok(continuite.includes("Pôle 4"));
});

test("liens publics légaux présents dans les interfaces", () => {
  const politique = read("app/politique-confidentialite/page.tsx");
  assert.ok(politique.includes("/mentions-legales"));
  assert.ok(politique.includes("521 880 005"));
  const help = read("app/espace/help/page.tsx");
  assert.ok(help.includes("/mentions-legales"));
  assert.ok(help.includes("/politique-confidentialite"));
});

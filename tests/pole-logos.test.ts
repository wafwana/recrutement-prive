import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const logos = [
  [2, "public/visuals/pole-2-solutions-technologiques.svg", "Solutions technologiques"],
  [3, "public/visuals/pole-3-formation-ia.svg", "Formation IA"],
  [4, "public/visuals/pole-4-apporteur-d-affaires.svg", "Apporteur d'affaires"],
] as const;

test("logos Pôles 2, 3 et 4 hébergés et libellés exacts", () => {
  const component = readFileSync("app/components/PoleLogo.tsx", "utf8");
  for (const [pole, path, label] of logos) {
    assert.equal(existsSync(path), true, path);
    assert.match(readFileSync(path, "utf8"), /^<svg[^>]+><image[^>]+data:image\/webp;base64,/);
    assert.match(component, new RegExp(`Logo Pôle ${pole} — ${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  }
  assert.doesNotMatch(component, /Apport d'affaires, RP|APPORT D'AFFAIRE(?!S)/);
});

test("logos raccordés aux sections et espaces, logo officiel ensemble préservé", () => {
  const surfaces = [
    "app/page.tsx",
    "app/solutions-technologiques/page.tsx",
    "app/formation-ia/page.tsx",
    "app/apport-affaires/page.tsx",
    "app/espace/tech/page.tsx",
    "app/espace/entreprise/solutions-tech/CompanyTechWorkspace.tsx",
    "app/espace/owner/solutions-tech/page.tsx",
    "app/espace/entreprise/formation-ia/page.tsx",
    "app/espace/owner/formation-ia/page.tsx",
    "app/espace/apporteur/ApporteurSpace.tsx",
    "app/espace/entreprise/apport-affaires/ParcoursActeur.tsx",
    "app/espace/owner/apport-affaires/OwnerApportCockpit.tsx",
    "app/espace/staff/poles/page.tsx",
    "app/espace/owner/page.tsx",
  ];
  for (const surface of surfaces) assert.match(readFileSync(surface, "utf8"), /PoleLogo/, surface);
  assert.match(readFileSync("app/components/RpBrandSeal.tsx", "utf8"), /rp-global-partners\.jpeg/);
  assert.match(readFileSync("app/page.tsx", "utf8"), /Logo officiel Recrutement Privé — RP Global Partners/);
});

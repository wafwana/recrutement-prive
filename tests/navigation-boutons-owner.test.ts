import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("boutons offre : routes distinctes propositions et dossier, jamais même page", () => {
  const page = read("app/espace/owner/offres-vivier/[id]/page.tsx");
  assert.match(page, /offres-vivier\/\$\{offer\.id\}\/propositions/);
  assert.match(page, /offres-vivier\/\$\{offer\.id\}\/dossier/);
  assert.ok(!page.includes('href="#propositions"'));
  assert.ok(!page.includes("trouvailles#dossiers-en-cours"));
  assert.match(read("app/espace/owner/offres-vivier/[id]/propositions/page.tsx"), /Propositions envoyées/);
  assert.match(read("app/espace/owner/offres-vivier/[id]/dossier/page.tsx"), /État du dossier/);
});

test("accepter navigue vers le dossier, refuser affiche le résultat", () => {
  const buttons = read("components/owner/TrouvailleDecisionButtons.tsx");
  assert.match(buttons, /router\.push\(payload\.dossierHref\)/);
  assert.match(read("lib/owner/ines-trouvailles.ts"), /offres-vivier\/\$\{input\.id\}\/dossier/);
});

test("présentations : liste même sans levée d'anonymat, jamais page vide", () => {
  const page = read("app/espace/presentations/page.tsx");
  assert.match(page, /missionPresentation\.findMany/);
  assert.match(page, /Présentations \(/);
  assert.match(page, /Levées d’anonymat à décider/);
  assert.match(page, /Accepter une offre trouvée/);
});

test("offres en qualification décidables dans les trouvailles", () => {
  const page = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(page, /\.\.\.PENDING_OFFER_STATUSES, \.\.\.QUALIFYING_OFFER_STATUSES/);
});

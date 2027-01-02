import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (p: string) => readFileSync(p, "utf8");

test("Tout sélectionner : onglet visible, compteur, désélectionner, actions par lot", () => {
  const bar = read("components/owner/ToutSelectionner.tsx");
  assert.match(bar, /Tout sélectionner/);
  assert.match(bar, /Tout désélectionner/);
  assert.match(bar, /sélectionné\(s\)/);
  const trouvailles = read("app/espace/owner/ines/trouvailles/page.tsx");
  assert.match(trouvailles, /ToutSelectionner name="lot-offre" label="offres"/);
  assert.match(trouvailles, /ToutSelectionner name="lot-profil" label="profils \/ candidats"/);
  const vivier = read("app/espace/owner/offres-vivier/page.tsx");
  assert.match(vivier, /ToutSelectionner name="lot-vivier"/);
  assert.match(vivier, /SelectionLotActions name="lot-vivier"/);
  assert.match(vivier, /name="lot-vivier" value=\{offer\.id\}/);
  const lot = read("components/owner/FileQuotidienneLot.tsx");
  assert.doesNotMatch(lot, /slice\(0, 25\)/);
  assert.match(lot, /Tout sélectionner/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(p:string)=>readFileSync(p,"utf8");

// Règle OWNER 26/12/2026 : aucun changement ne doit casser un parcours
// critique sans que la CI le voie. Ces contrats sont branchés dans
// test:candidate-flow, déjà lancé par la CI à chaque PR.
test("anti-régression : la CI lance les parcours critiques avant fusion",()=>{
  const ci=read(".github/workflows/ci.yml");
  for(const s of ["test:candidate-auth","test:candidate-flow","test:company-registration","test:company-flow","external-offer-integration","pole-1-regressions","test:owner-cv-intake"]) assert.match(ci,new RegExp(s.replace(/[-]/g,"\\-")));
  const pkg=JSON.parse(read("package.json"));
  assert.match(pkg.scripts["test:candidate-flow"],/critical-journeys-anti-regression/);
  assert.match(pkg.scripts["test:candidate-flow"],/file-scan/);
  assert.match(pkg.scripts["test:candidate-flow"],/parcours-retours-visibles/);
});
test("anti-régression inscription candidat CV : obligatoire, antivirus explicite, jamais silencieux",()=>{
  const actions=read("app/inscription/actions.ts");
  assert.match(actions,/CV manquant/);
  // Règle OWNER 26/12 : antivirus indisponible ne bloque plus l'inscription,
  // CV en quarantaine, jamais partagé avant scan propre.
  assert.match(actions,/quarantined = true/);
  assert.doesNotMatch(actions,/registration blocked/);
  assert.match(read("lib/security/document-quarantine.ts"),/CV bien reçu, contrôle de sécurité en cours/);
  assert.match(read("app/api/candidats/documents/[documentId]/handler.ts"),/isDocumentQuarantined/);
  assert.match(read("app/api/cron/cv-rematch/route.ts"),/quarantinedDocs/);
  assert.match(read("app/espace/candidat/actions.ts"),/document quarantined/);
  assert.match(read("lib/security/file-scan.ts"),/isFileScanConfigured/);
  assert.match(read("app/espace/owner/antivirus/page.tsx"),/État antivirus/);
});
test("anti-régression inscription entreprise : page et erreurs françaises présentes",()=>{
  const page=read("app/inscription/entreprise/page.tsx");
  assert.match(page,/entreprise/i);
  assert.doesNotMatch(page,/Invalid input|Required/);
});
test("anti-régression rentrer une offre : retour visible succès et erreur",()=>{
  assert.match(read("app/espace/owner/offres/nouvelle/page.tsx"),/✅ Offre rentrée manuellement/);
  assert.match(read("app/espace/owner/offres-vivier/page.tsx"),/✅ Offre rentrée/);
});

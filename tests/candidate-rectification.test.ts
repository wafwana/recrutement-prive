import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(f:string)=>readFileSync(f,"utf8");
test("chaque candidat rectifie son propre espace, cloisonné par session",()=>{
 const page=read("app/espace/candidat/page.tsx");
 const actions=read("app/espace/candidat/actions.ts");
 const form=read("app/espace/candidat/ProfileForm.tsx");
 assert.match(page,/Rectifier mon espace candidat/);
 assert.match(page,/rectifier-mon-espace/);
 assert.match(actions,/session\.user\.role !== "CANDIDAT"/);
 assert.doesNotMatch(actions,/formData\.get\("userId"\)/);
 assert.match(form,/Profil enregistré\./);
 assert.match(form,/pending/);
});

test("dépôt document : message français actionnable, jamais digest anglais",()=>{
 const actions=read("app/espace/candidat/actions.ts");
 const manager=read("app/espace/candidat/DocumentManager.tsx");
 assert.match(actions,/ok: boolean; message: string/);
 assert.match(actions,/contrôle de sécurité doit valider/);
 assert.match(actions,/antivirus unavailable; upload blocked/);
 assert.doesNotMatch(manager,/error\.message/);
});

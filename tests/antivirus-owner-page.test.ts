import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(p:string)=>readFileSync(p,"utf8");
test("page État antivirus OWNER visible depuis la navigation",()=>{
  const page=read("app/espace/owner/antivirus/page.tsx");
  assert.match(page,/État antivirus/);
  assert.match(page,/role !== "OWNER"/);
  assert.match(page,/isFileScanConfigured/);
  assert.doesNotMatch(page,/CLAMAV_HOST.*process\.env/);
  assert.match(read("components/owner/OwnerWorkspaceNavigation.tsx"),/\/espace\/owner\/antivirus/);
  assert.match(read("components/owner/OwnerWorkspaceNavigation.tsx"),/État antivirus/);
});

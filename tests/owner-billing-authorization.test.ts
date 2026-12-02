import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("billing rule creation is OWNER-only, independently of FACTURATION permission", () => {
  const route = fs.readFileSync(path.join(root, "app/api/owner/facturation/route.ts"), "utf8");
  const ruleBlock = route.split('if (body.action === "CREATE_RULE")')[1]?.split('if (body.action === "RECORD_PAYMENT")')[0] ?? "";
  assert.match(ruleBlock, /actor\.role !== "OWNER"/);
  assert.match(ruleBlock, /status: 403/);
});

test("invoice issuance is a one-way DRAFT to ISSUED transition", () => {
  const route = fs.readFileSync(path.join(root, "app/api/owner/facturation/route.ts"), "utf8");
  const issueBlock = route.split('if (body.action === "ISSUE_INVOICE")')[1]?.split('if (body.action !== "CREATE_INVOICE")')[0] ?? "";
  assert.match(issueBlock, /status: "DRAFT", issuedAt: null/);
  assert.match(issueBlock, /updateMany/);
  assert.match(issueBlock, /transition\.count !== 1/);
  assert.match(issueBlock, /status: 409/);
  assert.match(issueBlock, /issuerSnapshot/);
  assert.match(issueBlock, /bankSnapshot/);
});

test("owner billing endpoints do not expose global financial data through FACTURATION alone", () => {
  const route = fs.readFileSync(path.join(root, "app/api/owner/facturation/route.ts"), "utf8");
  assert.match(route, /if \(!userId \|\| role !== "OWNER"\) return null/);
  assert.match(route, /if \(!idempotencyKey\) return NextResponse\.json/);
  const updateBlock = route.split('if (body.action === "UPDATE_DRAFT_DOCUMENT")')[1]?.split('if (body.action === "CREATE_RULE")')[0] ?? "";
  assert.match(updateBlock, /status: "DRAFT", issuedAt: null/);
});

test("billing profile rejects a zero VAT rate under the registered VAT regime", () => {
  const route = fs.readFileSync(path.join(root, "app/api/owner/billing-profile/route.ts"), "utf8");
  assert.match(route, /legal\.vatRegime === "VAT_REGISTERED" && legal\.vatRate === 0/);
});

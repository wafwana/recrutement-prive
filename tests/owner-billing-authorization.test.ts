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
});

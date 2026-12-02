import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("scheduled sourcing and offer processing only prepare outreach and never send email", () => {
  const cron = read("app/api/cron/enterprise-offer-sourcing/route.ts");
  const rawOffer = read("app/espace/owner/offres/nouvelle/raw-actions.ts");
  const firstContact = read("lib/outreach/first-contact.ts");

  assert.doesNotMatch(cron, /sendExternalOfferOutreach\s*\(/);
  assert.doesNotMatch(cron, /RP_AUTO_OUTREACH_ENABLED/);
  assert.doesNotMatch(rawOffer, /sendRawOfferOutreach\s*\(/);
  assert.doesNotMatch(rawOffer, /RP_AUTO_OUTREACH_ENABLED/);
  assert.doesNotMatch(firstContact, /sendEmail\s*\(/);
  assert.doesNotMatch(firstContact, /RP_AUTO_OUTREACH_ENABLED/);
  assert.match(firstContact, /AWAITING_HUMAN_APPROVAL/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INDEED_OFFERS, INDEED_EXCLUDED_EXPIRED, indeedOfferStillValid } from "../lib/owner/indeed-dossiers";

assert.equal(INDEED_OFFERS.length, 28);
assert.equal(INDEED_EXCLUDED_EXPIRED, 1);
assert.equal(new Set(INDEED_OFFERS.map((o) => o.externalId)).size, 28);
const now = new Date("2026-12-28T18:54:00.000Z");
assert.ok(INDEED_OFFERS.every((o) => indeedOfferStillValid(o, now)));
assert.ok(INDEED_OFFERS.every((o) => !o.description.includes("@")));
const route = readFileSync("app/api/owner/ines/indeed-import/route.ts", "utf8");
assert.match(route, /isInesAvailableForRole/);
assert.match(route, /createOwnerAlert/);
assert.match(route, /alreadyDecided/);
const page = readFileSync("app/espace/owner/ines/trouvailles/page.tsx", "utf8");
assert.match(page, /IndeedImportButton/);
console.log("indeed-import: 28 offres, dédup, dates, banderole OK");

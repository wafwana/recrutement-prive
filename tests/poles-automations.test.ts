import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { polesAutomationMessage, polesAutomationTotal } from "@/lib/automations/poles";

const zero = {
  pole2NextActionsDue: 0, pole2MilestonesDue: 0, pole2TasksDue: 0,
  pole3TrainerDocsPending: 0, pole3MissionsUnassigned: 0, pole3SessionsSoon: 0,
  pole4ExchangesDue: 0, pole4InvoicesOverdue: 0,
  pole4CommissionsToValidate: 0, pole4MatchesProposed: 0,
};

test("toile pôles : total et message compteurs réels, aucun signal inventé", () => {
  assert.equal(polesAutomationTotal(zero), 0);
  assert.match(polesAutomationMessage(zero), /Aucun signal/);
  const c = { ...zero, pole2TasksDue: 2, pole3MissionsUnassigned: 1, pole4MatchesProposed: 3 };
  assert.equal(polesAutomationTotal(c), 6);
  assert.match(polesAutomationMessage(c), /Pôle 2 : 2/);
  assert.match(polesAutomationMessage(c), /Pôle 4 : 3/);
});

test("cron pôles : auth fail-closed, dédup jour, aucun outreach, planifié décalé", () => {
  const route = fs.readFileSync("app/api/cron/poles-automations/route.ts", "utf8");
  assert.match(route, /CRON_SECRET/);
  assert.match(route, /status: 401/);
  assert.match(route, /polesAutomationDedupeTitle/);
  assert.doesNotMatch(route, /sendMail|notifyUser|fetch\(/);
  const config = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as { crons: Array<{ path: string; schedule: string }> };
  const schedules = new Map(config.crons.map((c) => [c.path, c.schedule]));
  assert.equal(schedules.get("/api/cron/poles-automations"), "5 * * * *");
  assert.equal(new Set(config.crons.map((c) => c.schedule)).size, config.crons.length);
});

test("rebond rentable : états vides candidat et entreprise Pôle 3 vers action", () => {
  const cand = fs.readFileSync("app/espace/candidat/candidatures/page.tsx", "utf8");
  const form = fs.readFileSync("app/espace/entreprise/formation-ia/page.tsx", "utf8");
  assert.match(cand, /RentableNextStep/);
  assert.match(cand, /\/espace\/candidat\/offres/);
  assert.match(form, /RentableNextStep/);
  assert.match(form, /Qualifier mon besoin/);
});

test("rentabilité : alerte 80% seuils OWNER, revue société, aucune décision fiscale", async () => {
  const { profitabilityAlert } = await import("@/lib/automations/poles");
  assert.equal(profitabilityAlert({ annualTurnoverHt: 1000, annualNetProfitEstimate: 0, companyTransitionReviewRevenue: 100000, companyTransitionReviewProfit: null, countries: 2 }), null);
  const alert = profitabilityAlert({ annualTurnoverHt: 85000, annualNetProfitEstimate: 0, companyTransitionReviewRevenue: 100000, companyTransitionReviewProfit: null, countries: 5 });
  assert.match(alert ?? "", /création de société/);
  assert.match(alert ?? "", /5 pays/);
});

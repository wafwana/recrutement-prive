import assert from "node:assert/strict";
import fs from "node:fs";
import testCase from "node:test";
import { resolveCountryLocation } from "@/lib/geo/country-location";

testCase("Pôle 2 CRM schema remains additive and isolated", () => {
  const schema = fs.readFileSync("prisma/schema.prisma", "utf8");
  for (const model of ["TechProspectEvent", "TechProposal", "TechProjectEvent", "TechProjectMilestone", "TechProjectTask"]) {
    assert.ok(schema.includes(`model ${model} {`));
  }
  assert.ok(schema.includes("leadSource          String?"));
  assert.ok(schema.includes("fileData             Bytes?"));
});
testCase("Pôle 2 CRM API centralizes staff access and OWNER-only decisions", () => {
  const access = fs.readFileSync("lib/tech/access.ts", "utf8");
  const decision = fs.readFileSync("app/api/tech/proposals/[id]/decision/route.ts", "utf8");
  const pipeline = fs.readFileSync("app/api/tech/pipeline/route.ts", "utf8");
  assert.ok(access.includes('role === "OWNER"'));
  assert.ok(access.includes("TECH_SOLUTIONS_MANAGE"));
  assert.ok(decision.includes("if(!actor.isOwner)"));
  assert.ok(pipeline.includes("if(!actor.isOwner)"));
});
testCase("OWNER CRM can turn an approved proposal into a project from the proposal list", () => {
  const workspace = fs.readFileSync("app/espace/owner/solutions-tech/crm/workspace.tsx", "utf8");
  const projectsApi = fs.readFileSync("app/api/tech/projects/route.ts", "utf8");
  assert.ok(workspace.includes('p.status==="APPROUVEE"&&!p.project'));
  assert.ok(workspace.includes('api("/api/tech/projects"'));
  assert.ok(workspace.includes("JSON.stringify({proposalId:p.id})"));
  assert.ok(projectsApi.includes("if(!actor.isOwner)"));
  assert.ok(projectsApi.includes('proposal.status!=="APPROUVEE"'));
});

testCase("Pôle 2 CRM routes audit business mutations", () => {
  for (const path of [
    "app/api/tech/prospects/route.ts",
    "app/api/tech/prospects/[id]/route.ts",
    "app/api/tech/proposals/route.ts",
    "app/api/tech/projects/route.ts",
    "app/api/tech/requirements/route.ts",
  ]) assert.ok(fs.readFileSync(path, "utf8").includes("auditLog.create"));
});

testCase("Pôle 1 and Pôle 2 no longer transfer company records across poles", () => {
  const route = fs.readFileSync("app/api/tech/prospects/import-pole1/route.ts", "utf8");
  const workspace = fs.readFileSync("app/espace/owner/solutions-tech/crm/workspace.tsx", "utf8");
  assert.ok(route.includes("status: 410"));
  assert.ok(route.includes("Les données historiques sont conservées"));
  assert.ok(!route.includes("prisma.company.findMany"));
  assert.ok(!workspace.includes("import-pole1"));
  assert.ok(!workspace.includes("Importer les entreprises du Pôle 1"));
});

testCase("Pôle 1 map uses permission-filtered recruitment models and anonymized candidate aggregates", () => {
  const route = fs.readFileSync("app/api/owner/recruitment-map/route.ts", "utf8");
  const page = fs.readFileSync("app/espace/owner/crm/carte/page.tsx", "utf8");
  const legacyApi = fs.readFileSync("app/api/tech/prospects/map/route.ts", "utf8");
  const ownerNavigation = fs.readFileSync("components/owner/OwnerWorkspaceNavigation.tsx", "utf8");
  const adminNavigation = fs.readFileSync("components/admin/AdminWorkspaceNavigation.tsx", "utf8");
  assert.ok(route.includes('hasPermission(userId, role, "CRM")'));
  assert.ok(route.includes('hasPermission(userId, role, "CANDIDATES_VIEW")'));
  assert.ok(route.includes("prisma.candidateProfile.groupBy"));
  assert.ok(route.includes("entry._count._all >= 5"));
  assert.ok(route.includes('evidenceType: "CANDIDATE_POOL"'));
  assert.ok(route.includes('evidenceType: "OPEN_JOB"'));
  assert.ok(route.includes('evidenceType: "RECRUITMENT_SIGNAL"'));
  assert.ok(route.includes('evidenceType: "PARTNER"'));
  assert.ok(!route.includes("contactEmail"));
  assert.ok(!route.includes("phone"));
  assert.ok(!route.includes("cvUrl"));
  assert.ok(page.includes('"CRM"'));
  assert.ok(page.includes("Recrutement Privé · Pôle 1"));
  assert.ok(ownerNavigation.includes("/espace/owner/crm/carte"));
  assert.ok(adminNavigation.includes('{ href: "/espace/owner/crm/carte", labelKey: "ws_owner_world_map", permission: "CRM" }'));
  assert.ok(adminNavigation.includes('permissions.includes("TECH_SOLUTIONS_MANAGE")'));
  assert.ok(adminNavigation.includes('aria-label="Accès indépendant au Pôle 2"'));
  assert.ok(adminNavigation.includes('<TechOwnerNavigation role="ADMIN" />'));
  const ownerPrimaryLinks = ownerNavigation.split("const navGroups")[0];
  assert.ok(ownerPrimaryLinks.includes('{ href: "/espace/owner/crm/carte", labelKey: "ws_owner_world_map" }'));
  assert.ok(ownerNavigation.includes('aria-label="Accès indépendant au Pôle 2"'));
  assert.ok(legacyApi.includes("status: 410"));
  assert.ok(route.includes('href: "/espace/owner/offres-vivier"'));
});

testCase("CRM map geolocates only the country centroid and labels it as approximate", () => {
  const france = resolveCountryLocation("République française");
  assert.equal(france?.countryCode, "FR");
  assert.equal(france?.precision, "COUNTRY_CENTROID");
  assert.ok(france?.latitude === 46 && france.longitude === 2);
  assert.equal(resolveCountryLocation("日本")?.countryCode, "JP");
  assert.equal(resolveCountryLocation("unknown place"), null);
});

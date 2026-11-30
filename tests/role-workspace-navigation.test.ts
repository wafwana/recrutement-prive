import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("role workspaces get persistent navigation without changing the OWNER gate", () => {
  const layout = read("app/espace/layout.tsx");
  assert.match(layout, /import RoleWorkspaceNavigation.*from "@\\/components\\/workspace\\/RoleWorkspaceNavigation"/);
  assert.match(layout, /workspaceRole \\? <RoleWorkspaceNavigation role=\\{workspaceRole\\} \\/>/);
  assert.match(layout, /role === "OWNER" \\? <OwnerWorkspaceNavigation \\/> : null/);
  assert.match(layout, /role === "ADMIN" \\? <AdminWorkspaceNavigation permissions=\\{adminPermissions\\} \\/> : null/);
  assert.match(layout, /getUserPermissions\\(session\\.user\\.id\\)/);
  assert.doesNotMatch(layout, /role === "ADMIN" \\? <OwnerWorkspaceNavigation/);
  assert.doesNotMatch(layout, /const navigation = \\[/);
  assert.doesNotMatch(layout, /visibleNavigation/);
  assert.match(layout, /aria-label="Navigation générale"/);
  assert.ok(layout.includes('import ReturnToSiteLink from "@/components/navigation/ReturnToSiteLink"'));
  assert.match(layout, /<ReturnToSiteLink \\/>/);
});

test("navigation separates candidate, enterprise, consultant and ADMIN destinations", () => {
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  for (const role of ["CANDIDAT", "ENTREPRISE", "CONSULTANT", "ADMIN"]) {
    assert.match(nav, new RegExp(`^  ${role}: \\\\{`, "m"), `missing role navigation: ${role}`);
  }
  for (const labelKey of ["ws_candidate_title","ws_candidate_description","ws_candidate_profile_documents","ws_candidate_applications","ws_enterprise_title","ws_enterprise_description","ws_enterprise_offers","ws_enterprise_applications","ws_enterprise_presentations","ws_consultant_title","ws_consultant_description","ws_consultant_pipeline","ws_consultant_sourcing","ws_cv_intake_validation","ws_admin_title","ws_admin_description","ws_admin_dashboard","ws_admin_permissions","ws_admin_configuration","ws_admin_partners_sources","ws_messages","ws_overview"]) {
    assert.ok(nav.includes(labelKey), `missing navigation translation key: ${labelKey}`);
  }
  const delegatedCvLinks = nav.match(/href: "\\/espace\\/cv-intake", labelKey: "ws_cv_intake_validation", permission: "CV_INTAKE"/g) || [];
  assert.equal(delegatedCvLinks.length, 2, "ADMIN and CONSULTANT CV links must both require CV_INTAKE");
  assert.match(nav, /useI18n/);
  assert.match(nav, /t\\(item\\.labelKey\\)/);
  assert.match(nav, /aria-current=\\{active \\? "page" : undefined\\}/);
  assert.match(nav, /focus-visible:ring-2/);
  assert.doesNotMatch(nav, /href: "\\/espace\\/owner/);
});

test("every hard-coded workspace destination resolves to a page and every in-page shortcut has a real target", () => {
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  const hrefs = [...nav.matchAll(/href: "([^"]+)"/g)].map((match) => match[1]);
  assert.ok(hrefs.length >= 15, `expected all role navigation destinations; got ${hrefs.length}`);
  for (const href of hrefs) {
    const [route, anchor] = href.split("#");
    const routePath = path.join(root, "app", route.slice(1), "page.tsx");
    assert.ok(fs.existsSync(routePath), `navigation destination has no page: ${href}`);
    if (anchor) {
      const page = route === "/espace/entreprise"
        ? read("app/espace/entreprise/CompanyDashboard.tsx")
        : read(path.relative(root, routePath));
      assert.match(page, new RegExp(`id=["']${anchor}["']`), `shortcut target does not exist: ${href}`);
    }
  }
});

test("ADMIN navigation exposes only routes with a matching persisted permission and verified page", () => {
  const nav = read("components/admin/AdminWorkspaceNavigation.tsx");
  const layout = read("app/espace/layout.tsx");
  for (const permission of ["CANDIDATES_VIEW", "CV_INTAKE", "CV_LIBRARY", "METIERS_DOSSIERS", "SOURCING", "OFFRES_VIVIER", "COMPANIES_MANAGE", "JOBS_MANAGE", "PARTNERS_MANAGE", "TECH_SOLUTIONS_MANAGE"]) {
    assert.match(nav, new RegExp(`permission: "${permission}"`), `missing ADMIN navigation mapping: ${permission}`);
  }
  assert.match(nav, /allowed\\.has\\(item\\.permission\\)/);
  assert.match(layout, /getUserPermissions\\(session\\.user\\.id\\)/);
  assert.match(layout, /\\?\\? \\[\\]/);
  assert.doesNotMatch(nav, /\\/espace\\/owner\\/(contacts-securises|entreprises\\/nouvelle|offres\\/nouvelle|sourcing\\/offres)/);
  const hrefs = [...nav.matchAll(/href: "([^"]+)"/g)].map((match) => match[1]);
  for (const href of hrefs) {
    const [route, anchor] = href.split("#");
    const routePath = path.join(root, "app", route.slice(1), "page.tsx");
    assert.ok(fs.existsSync(routePath), `ADMIN navigation destination has no page: ${href}`);
    if (anchor) {
      const page = read(path.relative(root, routePath));
      assert.match(page, new RegExp(`id=["']${anchor}["']`), `ADMIN shortcut target does not exist: ${href}`);
    }
  }
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_owner_tech_solutions":/g) || []).length, 7);
});

test("enterprise navigation preserves the selected company when jumping between dashboard sections", () => {
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  assert.ok(nav.includes("useSearchParams"));
  assert.ok(nav.includes('searchParams.get("companyId")'));
  assert.ok(nav.includes("encodeURIComponent(activeCompanyId)"));
  assert.ok(nav.includes("href={getHref(item.href)}"));
});

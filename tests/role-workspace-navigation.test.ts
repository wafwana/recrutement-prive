import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("role workspaces get persistent navigation without changing the OWNER gate", () => {
  const layout = read("app/espace/layout.tsx");
  assert.ok(layout.includes('import RoleWorkspaceNavigation from "@/components/workspace/RoleWorkspaceNavigation"'));
  assert.ok(layout.includes('import AdminWorkspaceNavigation from "@/components/admin/AdminWorkspaceNavigation"'));
  assert.ok(layout.includes('role === "OWNER" ? <><QuarantineAlert /><NewRegistrationsAlert /><OwnerWorkspaceNavigation newRegistrationsCount={newRegistrationsCount} /></> : null'));
  assert.ok(layout.includes('role === "ADMIN" ? <AdminWorkspaceNavigation permissions={adminPermissions} /> : null'));
  assert.ok(layout.includes("getUserPermissions(session.user.id)"));
  assert.ok(layout.includes("?? []"));
  assert.ok(layout.includes('aria-label="Navigation générale"'));
  assert.ok(layout.includes('import ReturnToSiteLink from "@/components/navigation/ReturnToSiteLink"'));
  assert.ok(layout.includes("<ReturnToSiteLink />"));
  assert.ok(!layout.includes('role === "ADMIN" ? <OwnerWorkspaceNavigation'));
});

test("navigation separates candidate, enterprise, consultant and legacy ADMIN destinations", () => {
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  for (const role of ["CANDIDAT", "ENTREPRISE", "CONSULTANT", "ADMIN"]) {
    assert.ok(nav.includes(`  ${role}: {`), `missing role navigation: ${role}`);
  }
  for (const labelKey of ["ws_candidate_title","ws_candidate_description","ws_candidate_profile_documents","ws_candidate_applications","ws_enterprise_title","ws_enterprise_description","ws_enterprise_offers","ws_enterprise_applications","ws_enterprise_presentations","ws_consultant_title","ws_consultant_description","ws_consultant_pipeline","ws_consultant_sourcing","ws_cv_intake_validation","ws_admin_title","ws_admin_description","ws_admin_dashboard","ws_admin_permissions","ws_admin_configuration","ws_admin_partners_sources","ws_messages","ws_overview"]) {
    assert.ok(nav.includes(labelKey), `missing navigation translation key: ${labelKey}`);
  }
  const delegatedCvLinks = nav.match(/href: "\/espace\/cv-intake", labelKey: "ws_cv_intake_validation", permission: "CV_INTAKE"/g) || [];
  assert.equal(delegatedCvLinks.length, 2, "legacy ADMIN and CONSULTANT CV links remain permission-gated");
  assert.ok(nav.includes("useI18n"));
  assert.ok(nav.includes("t(item.labelKey)"));
  assert.ok(nav.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(nav.includes("focus-visible:ring-2"));
  assert.ok(!nav.includes('href: "/espace/owner'));
});

test("every hard-coded role workspace destination resolves to a page and every in-page shortcut has a real target", () => {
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
      assert.ok(page.includes(`id="${anchor}"`) || page.includes(`id='${anchor}'`), `shortcut target does not exist: ${href}`);
    }
  }
});

test("ADMIN navigation exposes only routes with a matching persisted permission and verified page", () => {
  const nav = read("components/admin/AdminWorkspaceNavigation.tsx");
  const layout = read("app/espace/layout.tsx");
  for (const permission of ["CANDIDATES_VIEW", "CANDIDATES_MANAGE", "CV_INTAKE", "DOCUMENTS_DEPOSIT", "DOCUMENTS_VIEW", "CV_LIBRARY", "CV_MATCHING", "METIERS_DOSSIERS", "SOURCING", "OFFRES_VIVIER", "COMPANIES_MANAGE", "JOBS_MANAGE", "PARTNERS_MANAGE", "TECH_SOLUTIONS_MANAGE", "ENTERPRISE_OFFER_SOURCING", "MESSAGING_CLIENTS_ENTERPRISE", "PRESENTATIONS_MANAGE"]) {
    assert.ok(nav.includes(`"${permission}"`), `missing ADMIN navigation mapping: ${permission}`);
  }
  assert.ok(nav.includes("allowed.has(permission)"));
  assert.ok(layout.includes("getUserPermissions(session.user.id)"));
  assert.ok(layout.includes("?? []"));
  for (const forbidden of ["/espace/owner/contacts-securises", "/espace/owner/entreprises/nouvelle", "/espace/owner/offres/nouvelle"]) {
    assert.ok(!nav.includes(forbidden), `ADMIN navigation must not expose OWNER-only or missing route: ${forbidden}`);
  }
  const hrefs = [...nav.matchAll(/href: "([^"]+)"/g)].map((match) => match[1]);
  for (const href of hrefs) {
    const [route, anchor] = href.split("#");
    const routePath = path.join(root, "app", route.slice(1), "page.tsx");
    assert.ok(fs.existsSync(routePath), `ADMIN navigation destination has no page: ${href}`);
    if (anchor) {
      const page = read(path.relative(root, routePath));
      assert.ok(page.includes(`id="${anchor}"`) || page.includes(`id='${anchor}'`), `ADMIN shortcut target does not exist: ${href}`);
    }
  }
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_owner_tech_solutions":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_document_deposit":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_enterprise_offer_sourcing":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_group_communication":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_enterprise_messaging":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_secure_contacts":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_admin_presentations":/g) || []).length, 7);
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"presentation_queue_title":/g) || []).length, 7);
  const disclosurePage = read("app/espace/presentations/page.tsx");
  const disclosureQueue = read("components/admin/PresentationDisclosureQueue.tsx");
  const disclosureApi = read("app/api/trust/disclosure/route.ts");
  assert.ok(disclosurePage.includes('hasPermission(userId, role, "PRESENTATIONS_MANAGE")'));
  assert.ok(disclosureQueue.includes('method: "PATCH"'));
  const disclosureGet = disclosureApi.split("export async function GET")[1]?.split("export async function POST")[0] || "";
  assert.ok(disclosureGet.includes("candidateAlias"));
  assert.ok(disclosureGet.includes("companyAlias"));
  assert.ok(disclosureGet.includes("candidateConsent"));
  assert.ok(disclosureGet.includes("item.requestedByUserId === item.presentation.candidateUserId"));
  assert.ok(!disclosureGet.includes("companyUserId: true"));
  assert.ok(!disclosureGet.includes("email: true"));
  assert.ok(nav.includes('permission: ["SECURE_CONTACTS_AUTHORIZE", "FACTURATION"]'));
  assert.ok(nav.includes("Array.isArray(item.permission)"));
  const secureContactsPage = read("app/espace/admin/contacts-securises/page.tsx");
  const secureContactsClient = read("app/espace/admin/contacts-securises/AdminSecureContactQueue.tsx");
  assert.ok(secureContactsPage.includes('hasPermission(userId, role, "SECURE_CONTACTS_AUTHORIZE")'));
  assert.ok(secureContactsPage.includes('hasPermission(userId, role, "FACTURATION")'));
  assert.ok(secureContactsClient.includes('action: "authorize"'));
  assert.ok(secureContactsClient.includes('action: "confirm_transfer"'));
  assert.ok(!secureContactsPage.includes("candidateId"));
  assert.ok(!secureContactsPage.includes("email"));
  assert.ok(!secureContactsClient.includes("candidateId"));
  assert.ok(!secureContactsClient.includes("email"));
  assert.ok(secureContactsClient.includes('candidateAlias: string | null'));
  assert.ok(secureContactsClient.includes('companyAlias: string | null'));
  const messagingPage = read("app/espace/messages/page.tsx");
  assert.ok(messagingPage.includes('hasPermission(session.user.id, role, "MESSAGING_CLIENTS_ENTERPRISE")'));
  assert.ok(messagingPage.includes("getMessageRecipientRoles(role, canMessageClients)"));
  const offerSourcingPage = read("app/espace/owner/sourcing/offres/page.tsx");
  const offerSourcingApi = read("app/api/sourcing/global-jobs/route.ts");
  assert.ok(offerSourcingPage.includes('hasPermission(userId, role, "ENTERPRISE_OFFER_SOURCING")'));
  assert.ok(offerSourcingApi.includes('hasPermission(userId, role, "ENTERPRISE_OFFER_SOURCING")'));
  assert.ok(!offerSourcingPage.includes("CandidateSourcingClient"));
  const depositPage = read("app/espace/admin/documents/depot/page.tsx");
  assert.ok(depositPage.includes('hasPermission(userId, role, "DOCUMENTS_DEPOSIT")'));
  assert.ok(!depositPage.includes("DOCUMENTS_VIEW"));
  assert.ok(depositPage.includes('allowSensitiveDocuments={role === "OWNER"}'));
  const depositForm = read("app/espace/admin/documents/depot/AdminDocumentDepositForm.tsx");
  assert.ok(depositForm.includes('allowSensitiveDocuments || value !== "CONTRAT"'));
  assert.equal((read("lib/i18n/dictionaries.ts").match(/"ws_owner_group_technology":/g) || []).length, 7);
});

test("enterprise navigation preserves the selected company when jumping between dashboard sections", () => {
  const nav = read("components/workspace/RoleWorkspaceNavigation.tsx");
  assert.ok(nav.includes("useSearchParams"));
  assert.ok(nav.includes('searchParams.get("companyId")'));
  assert.ok(nav.includes("encodeURIComponent(activeCompanyId)"));
  assert.ok(nav.includes("href={getHref(item.href)}"));
});

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import type { Permission } from "@/lib/auth/permissions";
import TechOwnerNavigation from "@/components/owner/TechOwnerNavigation";

type NavItem = { href: string; labelKey: string; permission: Permission | Permission[] };
type NavGroup = { titleKey: string; links: NavItem[] };

const groups: NavGroup[] = [
  {
    titleKey: "ws_owner_group_cv_documents",
    links: [
      { href: "/espace/owner/candidats", labelKey: "ws_owner_candidates", permission: ["CANDIDATES_VIEW", "CANDIDATES_MANAGE"] },
      { href: "/espace/owner/cv-intake", labelKey: "ws_owner_cv_intake", permission: "CV_INTAKE" },
      { href: "/espace/admin/documents/depot", labelKey: "ws_admin_document_deposit", permission: "DOCUMENTS_DEPOSIT" },
      { href: "/espace/documents", labelKey: "ws_owner_documents", permission: "DOCUMENTS_VIEW" },
      { href: "/espace/documents/cv-library", labelKey: "ws_owner_cv_library", permission: "CV_LIBRARY" },
      { href: "/espace/owner/cv-matching", labelKey: "ws_owner_matching", permission: "CV_MATCHING" },
    ],
  },
  {
    titleKey: "ws_owner_group_research_sourcing",
    links: [
      { href: "/espace/owner/metiers", labelKey: "ws_owner_jobs_taxonomy", permission: "METIERS_DOSSIERS" },
      { href: "/espace/owner/sourcing", labelKey: "ws_owner_sourcing", permission: "SOURCING" },
      { href: "/espace/owner/offres-vivier", labelKey: "ws_owner_offer_pool", permission: "OFFRES_VIVIER" },
      { href: "/espace/owner/sourcing/offres", labelKey: "ws_admin_enterprise_offer_sourcing", permission: "ENTERPRISE_OFFER_SOURCING" },
    ],
  },
  {
    titleKey: "ws_owner_group_companies_offers",
    links: [
      { href: "/espace/admin#entreprises", labelKey: "ws_owner_companies", permission: "COMPANIES_MANAGE" },
      { href: "/espace/admin#offres", labelKey: "ws_owner_offers", permission: "JOBS_MANAGE" },
      { href: "/espace/owner/crm", labelKey: "ws_owner_companies", permission: "CRM" },
      { href: "/espace/owner/crm/carte", labelKey: "ws_owner_world_map", permission: "CRM" },
    ],
  },
  {
    titleKey: "ws_owner_group_partners_finance",
    links: [
      { href: "/espace/admin/partenaires", labelKey: "ws_owner_partners_sources", permission: "PARTNERS_MANAGE" },
    ],
  },
  {
    titleKey: "ws_admin_group_communication",
    links: [
      { href: "/espace/messages", labelKey: "ws_admin_enterprise_messaging", permission: "MESSAGING_CLIENTS_ENTERPRISE" },
      { href: "/espace/admin/contacts-securises", labelKey: "ws_admin_secure_contacts", permission: ["SECURE_CONTACTS_AUTHORIZE", "FACTURATION"] },
      { href: "/espace/presentations", labelKey: "ws_admin_presentations", permission: "PRESENTATIONS_MANAGE" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href.includes("#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminWorkspaceNavigation({ permissions }: { permissions: Permission[] }) {
  const { t } = useI18n();
  const pathname = usePathname() || "/espace/admin";
  const isTechRoute = pathname.startsWith("/espace/owner/solutions-tech") || pathname.startsWith("/espace/tech");
  if (isTechRoute) {
    return permissions.includes("TECH_SOLUTIONS_MANAGE")
      ? <TechOwnerNavigation role="ADMIN" />
      : <section aria-label="Navigation Pôle 2 restreinte" className="border-b border-white/10 bg-[#0e1115] p-4 text-sm text-white/60">Accès Pôle 2 non autorisé.</section>;
  }
  const allowed = new Set(permissions);
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      links: group.links.filter((item) =>
        (Array.isArray(item.permission) ? item.permission : [item.permission]).some((permission) => allowed.has(permission)),
      ),
    }))
    .filter((group) => group.links.length > 0);
  const isDeepAdminRoute = visibleGroups.some((group) => group.links.some((item) => isActive(pathname, item.href)));

  return (
    <section
      aria-label="Navigation ADMIN autorisée"
      className="border-b border-white/10 bg-[#0e1115] shadow-[0_8px_24px_rgba(0,0,0,0.14)]"
    >
      <div className="mx-auto w-[min(1280px,calc(100%-32px))] py-4 sm:w-[min(1280px,calc(100%-48px))] lg:w-[min(1280px,calc(100%-64px))]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f1ce8b]">Espace Administration</p>
            <p className="mt-1 text-sm text-white/55">Fonctionnalités affichées selon les permissions persistées.</p>
          </div>
          <Link
            href="/espace/admin"
            className="inline-flex min-h-10 items-center rounded-md border border-white/15 px-3 py-2 text-sm text-white/75 hover:border-[#c7a15a]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Retour au cockpit ADMIN
          </Link>
        </div>

        <nav aria-label="Accès rapides ADMIN" className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/espace/admin"
            aria-current={pathname === "/espace/admin" ? "page" : undefined}
            className={pathname === "/espace/admin"
              ? "inline-flex min-h-10 items-center rounded-md border border-[#c7a15a]/60 bg-[#c7a15a]/15 px-3 py-2 text-sm font-semibold text-[#f1ce8b]"
              : "inline-flex min-h-10 items-center rounded-md border border-white/10 px-3 py-2 text-sm text-white/75 hover:border-[#c7a15a]/50"}
          >
            Cockpit ADMIN
          </Link>
          <Link
            href="/espace/admin/autorisations"
            aria-current={pathname === "/espace/admin/autorisations" ? "page" : undefined}
            className="inline-flex min-h-10 items-center rounded-md border border-white/10 px-3 py-2 text-sm text-white/75 hover:border-[#c7a15a]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Mes autorisations
          </Link>
        </nav>

        {visibleGroups.length > 0 ? (
          <details open={isDeepAdminRoute || undefined} className="mt-3 rounded-lg border border-white/10 bg-black/20">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-3 py-2 text-sm font-medium text-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f1ce8b]">
              <span>Fonctions autorisées</span>
              <span aria-hidden="true" className="text-xs text-[#f1ce8b]">Ouvrir / fermer</span>
            </summary>
            <div className="grid gap-4 border-t border-white/10 p-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleGroups.map((group) => {
                const groupTitle = t(group.titleKey);
                return (
                  <section key={group.titleKey} aria-label={groupTitle} className="min-w-0">
                    <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#f1ce8b]">{groupTitle}</h2>
                    <nav aria-label={groupTitle} className="flex flex-col items-start gap-1.5">
                      {group.links.map((item) => {
                        const active = isActive(pathname, item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={active
                              ? "w-full rounded px-2.5 py-2 text-sm font-semibold text-[#f1ce8b] underline decoration-[#c7a15a] underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
                              : "w-full rounded px-2.5 py-2 text-sm text-white/70 hover:bg-white/[0.04] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"}
                          >
                            {t(item.labelKey)}
                          </Link>
                        );
                      })}
                    </nav>
                  </section>
                );
              })}
            </div>
          </details>
        ) : null}

        {permissions.includes("TECH_SOLUTIONS_MANAGE") ? (
          <section aria-label="Accès indépendant au Pôle 2" className="mt-4 flex flex-col gap-3 border border-[#c7a15a]/30 bg-[#c7a15a]/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f1ce8b]">Pôle 2 · Solutions technologiques & plateformes sur mesure</p>
              <p className="mt-1 text-xs text-white/50">Espace autonome, distinct des fonctions Recrutement Privé · Pôle 1.</p>
            </div>
            <Link href="/espace/owner/solutions-tech" className="inline-flex min-h-10 shrink-0 items-center border border-[#c7a15a]/60 px-4 py-2 text-xs font-semibold text-[#f1ce8b] hover:bg-[#c7a15a]/10">
              Entrer dans le Pôle 2 →
            </Link>
          </section>
        ) : null}
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/espace/owner/solutions-tech", label: "Vue d'ensemble" },
  { href: "/espace/owner/solutions-tech/crm", label: "CRM technologique" },
  { href: "/espace/owner/solutions-tech/sourcing", label: "Sourcing technologique" },
  { href: "/espace/tech", label: "Projets & prestations" },
];

export default function TechOwnerNavigation({ role = "OWNER" }: { role?: "OWNER" | "ADMIN" | "CONSULTANT" }) {
  const pathname = usePathname() || "/espace/owner/solutions-tech";
  return (
    <section aria-label={`Navigation ${role} — Pôle 2`} className="border-b border-white/10 bg-[#0e1115] shadow-[0_8px_24px_rgba(0,0,0,0.14)]">
      <div className="mx-auto w-[min(1280px,calc(100%-32px))] py-4 sm:w-[min(1280px,calc(100%-48px))] lg:w-[min(1280px,calc(100%-64px))]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#f1ce8b]">Pôle 2 · Solutions technologiques</p>
            <p className="mt-1 text-sm text-white/55">Sites, plateformes, logiciels, intégrations et prestations numériques</p>
          </div>
          <Link href={role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace/owner"} className="inline-flex min-h-10 items-center rounded-md border border-white/15 px-3 py-2 text-sm text-white/75 hover:border-[#c7a15a]/50 hover:text-white">
            Retour au cockpit {role}
          </Link>
        </div>
        <nav aria-label="Navigation du Pôle 2" className="mt-4 flex flex-wrap gap-2">
          {links.map((item) => {
            const active = pathname === item.href || (item.href !== "/espace/owner/solutions-tech" && pathname.startsWith(`${item.href}/`));
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={active
                ? "inline-flex min-h-10 items-center rounded-md border border-[#c7a15a]/60 bg-[#c7a15a]/15 px-3 py-2 text-sm font-semibold text-[#f1ce8b]"
                : "inline-flex min-h-10 items-center rounded-md border border-white/10 px-3 py-2 text-sm text-white/75 transition hover:border-[#c7a15a]/50 hover:text-white"}>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
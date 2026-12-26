import type { ReactNode } from "react";
import Link from "next/link";
import { auth } from "@/auth";
import { CollaboratorActivityTracker } from "@/components/activity/CollaboratorActivityTracker";
import AdminWorkspaceNavigation from "@/components/admin/AdminWorkspaceNavigation";
import ContextBackButton from "@/components/navigation/ContextBackButton";
import OwnerWorkspaceNavigation from "@/components/owner/OwnerWorkspaceNavigation";
import RoleWorkspaceNavigation from "@/components/workspace/RoleWorkspaceNavigation";
import WorkspaceAssistant from "@/components/workspace/WorkspaceAssistant";
import InesAssistant from "@/components/owner/InesAssistant";
import NewRegistrationsAlert from "@/components/owner/NewRegistrationsAlert";
import QuarantineAlert from "@/components/owner/QuarantineAlert";
import { countUnreadRegistrationAlerts } from "@/lib/owner/registration-alerts";
import { getUserPermissions, type Permission } from "@/lib/auth/permissions";
import ReturnToSiteLink from "@/components/navigation/ReturnToSiteLink";

export default async function EspaceLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  const role = session?.user?.role;
  // Read the persisted permission set once. A missing/unavailable record yields
  // an empty list, so ADMIN navigation fails closed without changing any rights.
  const adminPermissions: Permission[] =
    role === "ADMIN" && session?.user?.id
      ? (await getUserPermissions(session.user.id)) ?? []
      : [];
  const consultantPermissions: Permission[] =
    role === "CONSULTANT" && session?.user?.id
      ? (await getUserPermissions(session.user.id)) ?? []
      : [];
  const workspaceRole =
    role === "CANDIDAT" || role === "ENTREPRISE" || role === "CONSULTANT"
      ? role
      : null;
  const newRegistrationsCount = role === "OWNER" ? await countUnreadRegistrationAlerts().catch(() => 0) : 0;
  const assistantRole =
    role === "OWNER" || role === "ADMIN" || role === "CONSULTANT" || role === "ENTREPRISE" || role === "CANDIDAT"
      ? role
      : null;

  return (
    <main className="min-h-screen bg-[#0b0b0b] text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex min-h-20 w-[min(1180px,calc(100%-40px))] items-center justify-between gap-8 md:w-[min(1180px,calc(100%-72px))]">
          <Link href="/" className="font-serif text-xl tracking-[0.22em]">RP</Link>
          <nav aria-label="Navigation générale" className="flex flex-wrap items-center justify-end gap-4 text-[10px] uppercase tracking-[0.2em] text-white/60">
            {role === "OWNER" || role === "ADMIN" || role === "CONSULTANT" ? <Link href="/espace/help" className="hover:text-[#f1ce8b]">Centre d’aide</Link> : null}
            {role === "OWNER" || role === "ADMIN" || role === "CONSULTANT" ? <Link href="/espace/mailings" className="hover:text-[#f1ce8b]">Bibliothèque de mailings</Link> : null}
            <ReturnToSiteLink />
          </nav>
        </div>
      </header>
      <CollaboratorActivityTracker />
      {role === "OWNER" ? <><QuarantineAlert /><NewRegistrationsAlert /><OwnerWorkspaceNavigation newRegistrationsCount={newRegistrationsCount} /></> : null}
      {role === "ADMIN" ? <AdminWorkspaceNavigation permissions={adminPermissions} /> : null}
      {workspaceRole ? <RoleWorkspaceNavigation role={workspaceRole} techSolutionsAllowed={consultantPermissions.includes("TECH_SOLUTIONS_MANAGE")} /> : null}
      <ContextBackButton />
      {children}
      {role === "OWNER" ? <InesAssistant /> : assistantRole ? <WorkspaceAssistant role={assistantRole} /> : null}
    </main>
  );
}

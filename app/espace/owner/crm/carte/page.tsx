import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { RecruitmentWorldMap } from "../RecruitmentWorldMap";

export const dynamic = "force-dynamic";

export default async function RecruitmentWorldMapPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role) redirect("/connexion");
  if (!["OWNER", "ADMIN", "CONSULTANT"].includes(role)) redirect("/espace");
  if (!(await hasPermission(userId, role, "CRM"))) {
    redirect(role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace");
  }

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-8 text-[#F8FAFC]">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[.2em] text-[#c7a15a]">Recrutement Privé · Pôle 1</p>
            <h1 className="mt-2 font-serif text-3xl">Cartographie mondiale des opportunités</h1>
            <p className="mt-2 max-w-3xl text-sm text-white/60">
              Explorez les entreprises, offres publiées, signaux sourcés, partenaires et viviers candidats agrégés auxquels vos permissions donnent accès.
              Les profils candidats ne sont représentés qu’en groupes anonymes par pays.
            </p>
          </div>
          <Link href="/espace/owner/crm" className="w-fit border border-white/20 px-3.5 py-2 text-xs text-white/75 hover:border-[#c7a15a] hover:text-[#c7a15a]">
            ← Retour au CRM Pôle 1
          </Link>
        </header>
        <RecruitmentWorldMap />
      </div>
    </main>
  );
}

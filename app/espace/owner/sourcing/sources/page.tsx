import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getConfiguredSourcesAsync, hasExplicitConfiguredSources } from "@/lib/sourcing/global";
import SourcingSourcesManager from "@/components/owner/SourcingSourcesManager";

export default async function SourcingSourcesPage(){
  const session=await auth();
  if(!session?.user?.id||!["OWNER","ADMIN","CONSULTANT"].includes(session.user.role||"")) redirect("/connexion");
  const fallback=session.user.role==="ADMIN"?"/espace/admin":session.user.role==="CONSULTANT"?"/espace/consultant":"/espace";
  if(!(await hasPermission(session.user.id,session.user.role,"SOURCING"))) redirect(fallback);
  const [candidateSources,jobSources]=await Promise.all([
    getConfiguredSourcesAsync("RP_GLOBAL_CANDIDATE_SOURCES"),
    getConfiguredSourcesAsync("RP_GLOBAL_JOB_SOURCES"),
  ]);
  return <main className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:py-20">
    <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">01 · Sources</p>
    <h1 className="mt-3 font-serif text-4xl text-white">Sources autorisées</h1>
    <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">Consultez et configurez les origines réellement utilisées par Recrutement Privé. Les changements sont contrôlés contre les accès privés et journalisés. Une variable d’environnement explicite reste prioritaire et rend sa liste non modifiable depuis cette page.</p>
    <SourcingSourcesManager candidateSources={candidateSources} jobSources={jobSources} candidateManagedByEnvironment={hasExplicitConfiguredSources("RP_GLOBAL_CANDIDATE_SOURCES")} jobManagedByEnvironment={hasExplicitConfiguredSources("RP_GLOBAL_JOB_SOURCES")}/>
    <p className="mt-6 border border-white/10 bg-[#0b0f14] p-4 text-xs leading-6 text-white/40">Enregistrer une liste vide désactive volontairement la collecte externe correspondante. Les limites de rotation et de volume par passage restent inchangées.</p>
  </main>;
}

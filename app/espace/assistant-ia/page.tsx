import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ASSISTANT_IA_ROLE } from "@/lib/auth/assistant-ia";

export const dynamic = "force-dynamic";

// Espace ASSISTANT_IA_TECHNIQUE : lecture et préparation uniquement, sous
// validation OWNER. Garde serveur revérifiée en base (rôle + statut actif) ;
// chaque accès est journalisé dans l'audit visible par l'OWNER seul.
export default async function AssistantIaPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, status: true },
  }).catch(() => null);
  if (!user || user.role !== ASSISTANT_IA_ROLE || user.status !== "ACTIVE") redirect("/espace");

  await prisma.auditLog.create({
    data: { actorUserId: user.id, actorRole: ASSISTANT_IA_ROLE, action: "ASSISTANT_IA_VIEW_WORKSPACE", targetType: "WORKSPACE" },
  }).catch(() => null);

  const [candidates, offers, companies] = await Promise.all([
    prisma.candidateProfile.findMany({
      orderBy: { updatedAt: "desc" }, take: 20,
      select: { id: true, headline: true, status: true, updatedAt: true, user: { select: { name: true } } },
    }).catch(() => []),
    prisma.job.findMany({
      orderBy: { updatedAt: "desc" }, take: 20,
      select: { id: true, title: true, status: true, updatedAt: true },
    }).catch(() => []),
    prisma.company.count().catch(() => 0),
  ]);

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))]">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Assistant IA technique — sous validation OWNER</p>
      <h1 className="mt-4 font-serif text-4xl">Lecture et préparation</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/60">
        Candidats, vivier, offres et entreprises en lecture. Toute action sensible (envoi, présentation,
        publication) demande la validation de l'OWNER avant exécution. Aucun accès finance, permissions,
        sécurité ni secrets. Chaque accès est journalisé pour l'OWNER.
      </p>
      <p className="mt-6 text-sm text-white/70">Entreprises : {companies}</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded border border-white/10 p-6">
          <h2 className="text-xs uppercase tracking-[0.25em] text-[#c7a15a]">Candidats récents</h2>
          <ul className="mt-4 space-y-2 text-sm text-white/65">
            {candidates.map((c) => <li key={c.id}>{c.user?.name || "Profil"} — {c.headline || "sans titre"} — {c.status}</li>)}
            {!candidates.length ? <li>Aucun candidat lisible pour le moment.</li> : null}
          </ul>
        </div>
        <div className="rounded border border-white/10 p-6">
          <h2 className="text-xs uppercase tracking-[0.25em] text-[#c7a15a]">Offres récentes</h2>
          <ul className="mt-4 space-y-2 text-sm text-white/65">
            {offers.map((o) => <li key={o.id}>{o.title} — {o.status}</li>)}
            {!offers.length ? <li>Aucune offre lisible pour le moment.</li> : null}
          </ul>
        </div>
      </div>
    </section>
  );
}

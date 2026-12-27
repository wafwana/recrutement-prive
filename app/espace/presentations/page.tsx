import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import PresentationDisclosureQueue from "@/components/admin/PresentationDisclosureQueue";

function asRecord(v: unknown): Record<string, unknown> { return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {}; }

export default async function PresentationDisclosurePage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || (role !== "OWNER" && role !== "ADMIN")) redirect("/connexion");
  if (!(await hasPermission(userId, role, "PRESENTATIONS_MANAGE"))) {
    redirect(role === "ADMIN" ? "/espace/admin" : "/espace/owner");
  }

  const presentations = await prisma.missionPresentation.findMany({
    orderBy: { presentedAt: "desc" }, take: 100,
    select: {
      id: true, state: true, candidateAlias: true, companyAlias: true,
      presentedAt: true, unlockedAt: true, completedAt: true, securityDetails: true,
      mission: { select: { title: true, location: true } },
      company: { select: { name: true } },
    },
  }).catch(() => []);

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))] md:py-20">
      <p className="text-[10px] uppercase tracking-[0.3em] text-[#F97316]">Présentations candidats</p>
      <h1 className="mt-3 font-serif text-4xl text-white">📨 Présentations, réponses et levées d’anonymat</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-white/60">
        Toutes les propositions anonymisées envoyées ou enregistrées sont listées ici, même quand aucune levée
        d’anonymat n’est en attente. Trois candidats anonymisés à la fois, un seul choisi à la fois, garantie remplacement.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">🔔 Dossiers en cours →</Link>
        <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">✅ Nouvelles propositions →</Link>
        <Link href="/espace/owner/offres-vivier" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📂 Vivier des offres →</Link>
      </div>

      <section className="mt-8 border border-white/10 p-5 md:p-8">
        <h2 className="font-serif text-2xl text-white">Présentations ({presentations.length})</h2>
        {presentations.length ? (
          <ul className="mt-4 space-y-3">
            {presentations.map((pr) => {
              const sec = asRecord(pr.securityDetails);
              return (
                <li key={pr.id} className="border border-white/10 bg-[#0d1117] p-4 text-sm text-white/80">
                  <strong className="text-white">{pr.candidateAlias || "Candidat anonymisé"}</strong>
                  {" → "}{pr.mission.title} · {pr.company.name}{pr.mission.location ? ` · ${pr.mission.location}` : ""}
                  <span className="block mt-1 text-white/55">
                    État {pr.state} · présenté le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(pr.presentedAt)}
                    {pr.unlockedAt ? " · identité débloquée" : " · identité protégée"}
                  </span>
                  {typeof sec.status === "string" ? (
                    <span className="block mt-1 text-emerald-200">
                      {sec.status === "MAIL_ENVOYE_ATTENTE_REPONSE" ? "Mail déjà envoyé, en attente de réponse — ne pas renvoyer" : sec.status}
                      {typeof sec.reference === "string" ? ` · réf. ${sec.reference}` : ""}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 border border-white/10 bg-[#111] p-5 text-sm text-white/65">
            <p>Aucune présentation pour le moment. Ce n’est pas un cul-de-sac :</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link href="/espace/owner/ines/trouvailles" className="inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2 text-sm font-bold text-white">Accepter une offre trouvée →</Link>
              <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Matcher et proposer →</Link>
            </div>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl text-white">Levées d’anonymat à décider</h2>
        <p className="mt-2 text-sm text-white/55">Si cette file est vide, aucune entreprise n’a encore demandé l’identité d’un candidat : les présentations ci-dessus restent suivies en attente de réponse.</p>
        <div className="mt-4"><PresentationDisclosureQueue /></div>
      </section>
    </section>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";
import { acceptQuarantinedDocument, refuseQuarantinedDocument } from "./actions";

export const dynamic = "force-dynamic";

// CV/pièces en attente de contrôle antivirus : acceptation en un clic,
// retour explicite, aucune impasse. Jamais partagé avant acceptation OWNER.
export default async function CvEnAttentePage({
  searchParams,
}: {
  searchParams: Promise<{ resultat?: string; erreur?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const params = await searchParams;
  const docs = await prisma.candidateDocument.findMany({
    where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true, name: true, docType: true, createdAt: true,
      candidate: { select: { user: { select: { name: true, email: true } } } },
    },
  });
  return (
    <section className="mx-auto w-[min(1000px,calc(100%-40px))] py-12">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Owner · Sécurité</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">CV en attente de contrôle</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/60">
        Ces documents sont en quarantaine antivirus : ils ne sont ni consultables, ni partagés, ni analysés.
        « Accepter » relance le scan : propre = activé. Si le scan est indisponible, vous pouvez accepter par
        décision OWNER tracée, en connaissance de cause. Refus motivé = candidat prévenu.
      </p>
      {params.resultat === "accepte" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ Document accepté et activé, candidat prévenu.</p>}
      {params.resultat === "refuse" && <p role="status" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">Document refusé, candidat prévenu avec le motif.</p>}
      {params.resultat === "infecte" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">⛔ Fichier infecté : contenu supprimé définitivement, candidat prévenu.</p>}
      {params.erreur === "scan-indisponible" && <p role="alert" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">⚠️ Scan antivirus indisponible : le document reste en quarantaine. Vous pouvez attendre le service, ou accepter par décision OWNER tracée avec le bouton orange ci-dessous.</p>}
      {params.erreur === "dossier-incomplet" && <p role="alert" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">⚠️ Dossier incomplet : validation seulement quand l&apos;espace est complet (CV + attestation de formation ; diplôme scolaire non obligatoire). Le candidat a été prévenu du document manquant, nommé précisément.</p>}
      {params.erreur === "motif-requis" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">Écrivez le motif du refus, le candidat le recevra.</p>}
      {docs.length === 0 ? (
        <p className="mt-10 border border-white/10 p-6 text-white/70">✅ Aucun CV en attente de contrôle. Tout est à jour.</p>
      ) : (
        <ul className="mt-10 grid gap-5">
          {docs.map((doc) => (
            <li key={doc.id} id={`doc-${doc.id}`} className="border-2 border-[#F97316]/60 bg-[#111] p-6">
              <p className="text-lg font-semibold text-white">{doc.candidate.user.name} — {doc.docType}</p>
              <p className="mt-1 text-sm text-white/60">{doc.name} · reçu le {doc.createdAt.toLocaleDateString("fr-FR")} · {doc.candidate.user.email}</p>
              <div className="mt-5 flex flex-wrap items-start gap-3">
                <form action={acceptQuarantinedDocument}>
                  <input type="hidden" name="documentId" value={doc.id} />
                  <button className="min-h-11 bg-emerald-600 px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-white hover:bg-emerald-500">✅ Accepter (scan d&apos;abord)</button>
                </form>
                <form action={acceptQuarantinedDocument}>
                  <input type="hidden" name="documentId" value={doc.id} />
                  <input type="hidden" name="force" value="1" />
                  <button className="min-h-11 bg-[#F97316] px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-white hover:bg-[#e85b0b]">⚠️ Accepter malgré scan indisponible (décision tracée)</button>
                </form>
                <form action={refuseQuarantinedDocument} className="flex flex-wrap gap-2">
                  <input type="hidden" name="documentId" value={doc.id} />
                  <input name="reason" required placeholder="Motif du refus (envoyé au candidat)" className="min-h-11 w-72 border border-white/20 bg-transparent px-3 text-sm text-white" />
                  <button className="min-h-11 border border-red-400 px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-red-300 hover:bg-red-400/10">Refuser</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/espace/owner/antivirus" className="mt-8 inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-sm text-white/80">État antivirus</Link>
    </section>
  );
}

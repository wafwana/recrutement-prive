import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";
import { candidateCompleteness } from "@/lib/candidate/completeness";
import { acceptQuarantinedDocument, refuseQuarantinedDocument } from "./actions";
import SubmitButton from "./SubmitButton";

export const dynamic = "force-dynamic";

// CV/pièces en attente de contrôle antivirus : acceptation en un clic,
// retour explicite, aucune impasse. Jamais partagé avant acceptation OWNER.
// Accepter un document ≠ valider l'espace complet : l'OWNER n'est jamais
// bloqué pour accepter un CV, même si l'attestation de formation manque
// encore ; la candidate est prévenue du document manquant.
export default async function CvEnAttentePage({
  searchParams,
}: {
  searchParams: Promise<{ resultat?: string; erreur?: string; manquant?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const params = await searchParams;
  const docs = await prisma.candidateDocument.findMany({
    where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true, name: true, docType: true, createdAt: true,
      candidate: { select: { user: { select: { name: true, email: true } }, documents: { select: { docType: true, fileData: true } } } },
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
        Accepter un CV ne valide pas encore l&apos;espace complet : si l&apos;attestation de formation manque,
        le candidat est prévenu de l&apos;ajouter plus tard, son espace reste ouvert et la validation complète se fera ensuite.
      </p>
      <div id="resultat">
      {params.resultat === "accepte" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ Document accepté et activé, candidat prévenu. La carte a disparu de la liste ci-dessous.</p>}
      {params.resultat === "accepte-incomplet" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ Document accepté et activé, candidat prévenu. ⚠️ Dossier encore incomplet : il manque {params.manquant ?? "un document obligatoire"} — le candidat a reçu une relance douce pour l&apos;ajouter plus tard, son espace est ouvert ; validation complète ensuite (diplôme scolaire non obligatoire).</p>}
      {params.resultat === "refuse" && <p role="status" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">Document refusé, candidat prévenu avec le motif.</p>}
      {params.resultat === "infecte" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">⛔ Fichier infecté : contenu supprimé définitivement, candidat prévenu.</p>}
      {params.erreur === "scan-indisponible" && <p role="alert" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">⚠️ Scan antivirus indisponible : le document reste en quarantaine, rien n&apos;a été accepté. Cliquez le bouton orange « Accepter malgré scan indisponible » sur la carte ci-dessous pour accepter par décision OWNER tracée.</p>}
      {params.erreur === "introuvable" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">⚠️ Document introuvable ou déjà traité : la liste ci-dessous est à jour.</p>}
      {params.erreur === "motif-requis" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">Écrivez le motif du refus, le candidat le recevra.</p>}
      </div>
      {docs.length === 0 ? (
        <p className="mt-10 border border-white/10 p-6 text-white/70">✅ Aucun CV en attente de contrôle. Tout est à jour.</p>
      ) : (
        <ul className="mt-10 grid gap-5">
          {docs.map((doc) => {
            const completeness = candidateCompleteness(doc.candidate.documents.filter((d) => d.fileData).map((d) => d.docType));
            return (
            <li key={doc.id} id={`doc-${doc.id}`} className="border-2 border-[#F97316]/60 bg-[#111] p-6">
              <p className="text-lg font-semibold text-white">{doc.candidate.user.name} — {doc.docType}</p>
              <p className="mt-1 text-sm text-white/60">{doc.name} · reçu le {doc.createdAt.toLocaleDateString("fr-FR")} · {doc.candidate.user.email}</p>
              {!completeness.complete && (
                <p className="mt-3 border border-[#F97316]/60 bg-[#F97316]/10 p-3 text-sm font-semibold text-white">
                  ⚠️ Dossier incomplet : il manque {completeness.missing.map((m) => m.label).join(", ")}.
                  Vous pouvez quand même accepter ce document maintenant ; le candidat sera prévenu du document
                  manquant à ajouter plus tard ; son espace reste ouvert, validation complète ensuite.
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-start gap-3">
                <form action={acceptQuarantinedDocument}>
                  <input type="hidden" name="documentId" value={doc.id} />
                  <SubmitButton label="✅ Accepter (scan d'abord)" pendingLabel="⏳ Scan et acceptation en cours…" className="min-h-11 bg-emerald-600 px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-white hover:bg-emerald-500" />
                </form>
                <form action={acceptQuarantinedDocument}>
                  <input type="hidden" name="documentId" value={doc.id} />
                  <input type="hidden" name="force" value="1" />
                  <SubmitButton label="⚠️ Accepter malgré scan indisponible (décision tracée)" pendingLabel="⏳ Acceptation en cours…" className="min-h-11 bg-[#F97316] px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-white hover:bg-[#e85b0b]" />
                </form>
                <form action={refuseQuarantinedDocument} className="flex flex-wrap gap-2">
                  <input type="hidden" name="documentId" value={doc.id} />
                  <input name="reason" required placeholder="Motif du refus (envoyé au candidat)" className="min-h-11 w-72 border border-white/20 bg-transparent px-3 text-sm text-white" />
                  <SubmitButton label="Refuser" pendingLabel="⏳ Refus en cours…" className="min-h-11 border border-red-400 px-5 py-2 text-sm font-bold uppercase tracking-[0.1em] text-red-300 hover:bg-red-400/10" />
                </form>
              </div>
            </li>
            );
          })}
        </ul>
      )}
      <Link href="/espace/owner/antivirus" className="mt-8 inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-sm text-white/80">État antivirus</Link>
    </section>
  );
}

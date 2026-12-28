import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { QUARANTINE_FOLDER } from "@/lib/security/document-quarantine";
import { candidateCompleteness } from "@/lib/candidate/completeness";
import { acceptAllQuarantinedDocuments, acceptQuarantinedDocument, refuseQuarantinedDocument } from "./actions";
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
  searchParams: Promise<{ resultat?: string; erreur?: string; manquant?: string; nombre?: string; infectes?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const params = await searchParams;
  const docs = await prisma.candidateDocument.findMany({
    where: { folderPath: { startsWith: QUARANTINE_FOLDER }, fileData: { not: null } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true, name: true, docType: true, type: true, createdAt: true,
      candidate: { select: {
        id: true, headline: true, location: true, country: true, phone: true,
        experienceYears: true, skills: true, status: true, createdAt: true,
        user: { select: { name: true, email: true } },
        documents: { where: { fileData: { not: null } }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, docType: true, type: true, folderPath: true, createdAt: true } },
      } },
    },
  });
  return (
    <section className="mx-auto w-[min(1000px,calc(100%-40px))] py-12">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Owner · Sécurité</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">CV en attente de contrôle</h1>
      <p className="mt-4 max-w-3xl text-sm leading-7 text-white/60">
        Ces documents sont en quarantaine antivirus : jamais partagés ni analysés avant votre acceptation. Vous, OWNER, pouvez vérifier chaque candidat, sa fiche complète et ouvrir le document en aperçu journalisé avant de décider.
        Un seul clic sur le gros bouton vert « Valider ce CV » : le scan est relancé, et si l&apos;antivirus
        est indisponible, votre validation OWNER tracée active le document quand même. Refus motivé = candidat prévenu.
        Accepter un CV ne valide pas encore l&apos;espace complet : si l&apos;attestation de formation manque,
        le candidat est prévenu de l&apos;ajouter plus tard, son espace reste ouvert et la validation complète se fera ensuite.
      </p>
      <div id="resultat">
      {params.resultat === "accepte" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ Document accepté et activé, candidat prévenu. La carte a disparu de la liste ci-dessous.</p>}
      {params.resultat === "accepte-incomplet" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ Document accepté et activé, candidat prévenu. ⚠️ Dossier encore incomplet : il manque {params.manquant ?? "un document obligatoire"} — le candidat a reçu une relance douce pour l&apos;ajouter plus tard, son espace est ouvert ; validation complète ensuite (diplôme scolaire non obligatoire).</p>}
      {params.resultat === "tout-accepte" && <p role="status" className="mt-6 border-2 border-emerald-500 bg-emerald-500/10 p-4 font-semibold text-white">✅ {params.nombre ?? "0"} document(s) validé(s) et activé(s), candidats prévenus.{Number(params.infectes ?? 0) > 0 ? ` ⛔ ${params.infectes} fichier(s) infecté(s) supprimé(s).` : ""}</p>}
      {params.resultat === "refuse" && <p role="status" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">Document refusé, candidat prévenu avec le motif.</p>}
      {params.resultat === "infecte" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">⛔ Fichier infecté : contenu supprimé définitivement, candidat prévenu.</p>}
      {params.erreur === "scan-indisponible" && <p role="alert" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-4 font-semibold text-white">⚠️ Scan antivirus indisponible : le document reste en quarantaine, rien n&apos;a été accepté. Cliquez le bouton orange « Accepter malgré scan indisponible » sur la carte ci-dessous pour accepter par décision OWNER tracée.</p>}
      {params.erreur === "introuvable" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">⚠️ Document introuvable ou déjà traité : la liste ci-dessous est à jour.</p>}
      {params.erreur === "motif-requis" && <p role="alert" className="mt-6 border-2 border-red-400 bg-red-400/10 p-4 font-semibold text-white">Écrivez le motif du refus, le candidat le recevra.</p>}
      </div>
      {docs.length === 0 ? (
        <p className="mt-10 border border-white/10 p-6 text-white/70">✅ Aucun CV en attente de contrôle. Tout est à jour.</p>
      ) : (
        <>
        <form action={acceptAllQuarantinedDocuments} className="mt-8">
          <SubmitButton label={`✅ Tout valider (${docs.length} document${docs.length > 1 ? "s" : ""}) en un clic`} pendingLabel="⏳ Validation de tous les documents en cours…" className="min-h-12 w-full bg-emerald-600 px-6 py-3 text-base font-bold uppercase tracking-[0.1em] text-white hover:bg-emerald-500" />
        </form>
        <ul className="mt-6 grid gap-5">
          {docs.map((doc) => {
            const completeness = candidateCompleteness(doc.candidate.documents.map((d) => d.docType));
            return (
            <li key={doc.id} id={`doc-${doc.id}`} className="border-2 border-[#F97316]/60 bg-[#111] p-6">
              <Link href={`/espace/owner/candidats/${doc.candidate.id}`} className="text-lg font-semibold text-white underline decoration-[#F97316] decoration-2 underline-offset-4 hover:text-[#F97316]">
                👤 {doc.candidate.user.name} — {doc.docType} · ouvrir la fiche complète →
              </Link>
              <p className="mt-2 text-sm text-white/70">
                {doc.candidate.headline || "Fonction non renseignée"}
                {[doc.candidate.location, doc.candidate.country].filter(Boolean).length ? ` · ${[doc.candidate.location, doc.candidate.country].filter(Boolean).join(", ")}` : ""}
                {doc.candidate.experienceYears != null ? ` · ${doc.candidate.experienceYears} an(s) d'expérience` : ""}
                {` · inscrit le ${doc.candidate.createdAt.toLocaleDateString("fr-FR")}`}
              </p>
              <p className="mt-1 text-sm text-white/60">{doc.name} · reçu le {doc.createdAt.toLocaleDateString("fr-FR")} · {doc.candidate.user.email}{doc.candidate.phone ? ` · ${doc.candidate.phone}` : ""}</p>
              <div className="mt-4 border border-white/15 bg-black/30 p-4">
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#c7a15a]">Documents du candidat ({doc.candidate.documents.length}) — vérifiez avant de décider</p>
                <ul className="mt-3 grid gap-2">
                  {doc.candidate.documents.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-3 text-sm text-white/75">
                      <span>{d.docType} · {d.name} · {d.createdAt.toLocaleDateString("fr-FR")}{d.folderPath.startsWith(QUARANTINE_FOLDER) ? " · ⏳ en attente de votre validation" : " · ✅ accepté"}</span>
                      <Link href={`/api/candidats/documents/${d.id}`} target="_blank" rel="noreferrer" className="font-bold text-[#F97316] underline">👁️ Aperçu</Link>
                      <Link href={`/api/candidats/documents/${d.id}?download=true`} className="font-bold text-white/80 underline">⬇️ Télécharger</Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-white/45">Aperçu réservé OWNER et journalisé. Le document reste en quarantaine pour tous les autres rôles tant que vous ne l&apos;avez pas accepté.</p>
              </div>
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
                  <input type="hidden" name="force" value="1" />
                  <SubmitButton label="✅ Valider ce CV" pendingLabel="⏳ Scan et validation en cours…" className="min-h-12 bg-emerald-600 px-8 py-3 text-base font-bold uppercase tracking-[0.1em] text-white hover:bg-emerald-500" />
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
        </>
      )}
      <Link href="/espace/owner/antivirus" className="mt-8 inline-flex min-h-10 items-center border border-white/20 px-4 py-2 text-sm text-white/80">État antivirus</Link>
    </section>
  );
}

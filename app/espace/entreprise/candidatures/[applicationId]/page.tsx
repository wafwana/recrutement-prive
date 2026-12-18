import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireCompanyAccess } from "@/lib/company-access";
import { loadCompanyApplicationDetail } from "@/lib/company/application-decision";
import {
  APPLICATION_STATUS_LABELS,
  REJECTION_REASON_LABELS,
  isApplicationStatus,
} from "@/lib/company/application-pipeline";
import ApplicationStatusForm from "../../ApplicationStatusForm";

function statusLabel(value: string | null) {
  return value && isApplicationStatus(value) ? APPLICATION_STATUS_LABELS[value] : value ?? "";
}

export default async function CompanyApplicationPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ENTREPRISE") redirect("/connexion");
  const { applicationId } = await params;

  const owner = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { job: { select: { companyId: true } } },
  });
  if (!owner) notFound();
  let access;
  try {
    access = await requireCompanyAccess(owner.job.companyId);
  } catch {
    notFound();
  }
  const detail = await loadCompanyApplicationDetail(applicationId, access.companyId);
  if (!detail) notFound();

  const { candidate, job, matching } = detail;
  const unlocked = detail.presentation.unlocked;

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-24">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap gap-4 text-[10px] uppercase tracking-[0.2em]">
        <Link href="/espace/entreprise#candidatures" className="text-[#c7a15a] hover:underline">
          ← Pipeline candidatures
        </Link>
        <Link href={`/espace/entreprise/offres/${job.id}`} className="text-white/50 hover:text-[#c7a15a]">
          Offre : {job.title}
        </Link>
      </nav>

      <header className="mt-8 border border-white/10 bg-[#111] p-8">
        <p className="text-[10px] uppercase tracking-[0.35em] text-white/35">
          Candidature présentée · {job.title}
        </p>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl sm:text-5xl">{candidate.displayName}</h1>
            <p className="mt-2 text-sm text-white/50">{candidate.headline || "Profil professionnel"}</p>
          </div>
          <span className="border border-[#c7a15a]/40 bg-[#c7a15a]/10 px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">
            {detail.statusLabel}
          </span>
        </div>
        {!unlocked && (
          <p className="mt-5 border-l-2 border-[#c7a15a] bg-white/5 p-4 text-xs leading-6 text-white/60">
            Identité, coordonnées et documents restent protégés par Recrutement Privé tant que les
            conditions de mise en relation ne sont pas réunies. Vos décisions sont transmises au
            candidat sans vos coordonnées directes.
          </p>
        )}
        {unlocked && (candidate.email || candidate.phone) && (
          <p className="mt-5 text-sm text-white/60">
            {candidate.email && <span>{candidate.email}</span>}
            {candidate.phone && (
              <span>
                {candidate.email ? " · " : ""}
                {candidate.phonePrefix ? `${candidate.phonePrefix} ` : ""}
                {candidate.phone}
              </span>
            )}
          </p>
        )}
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_.72fr]">
        <div className="space-y-8">
          <section aria-labelledby="profil-anonymise" className="border border-white/10 p-8">
            <h2 id="profil-anonymise" className="font-serif text-2xl">
              {unlocked ? "Profil du candidat" : "Profil anonymisé"}
            </h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-white/65">
              {candidate.bio || "Aucune biographie renseignée pour ce profil."}
            </p>
            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[10px] uppercase tracking-[0.16em] text-white/35">Localisation</dt>
                <dd className="mt-1 text-white/70">
                  {[candidate.location, candidate.country].filter(Boolean).join(", ") || "Non précisée"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.16em] text-white/35">Expérience</dt>
                <dd className="mt-1 text-white/70">
                  {candidate.experienceYears !== null ? `${candidate.experienceYears} an(s)` : "Non précisée"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.16em] text-white/35">Présentée le</dt>
                <dd className="mt-1 text-white/70">
                  {new Date(detail.presentation.presentedAt).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            </dl>
            <h3 className="mt-6 text-[10px] uppercase tracking-[0.16em] text-white/35">Compétences</h3>
            {candidate.skills.length === 0 ? (
              <p className="mt-2 text-sm text-white/45">Aucune compétence structurée renseignée.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {candidate.skills.map((skill) => (
                  <li key={skill} className="border border-white/10 px-3 py-1.5 text-xs text-white/65">
                    {skill}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-6 text-[10px] uppercase tracking-[0.16em] text-white/35">Documents</h3>
            {!unlocked ? (
              <p className="mt-2 text-sm text-white/45">
                Documents conservés par Recrutement Privé jusqu&apos;au déblocage autorisé de l&apos;identité.
              </p>
            ) : candidate.documents.length === 0 ? (
              <p className="mt-2 text-sm text-white/45">Aucun document partagé pour ce dossier.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {candidate.documents.map((doc) => (
                  <li key={doc.id}>
                    <a
                      href={`/api/candidats/documents/${doc.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#c7a15a] underline"
                    >
                      {doc.name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="matching-explique" className="border border-white/10 p-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <h2 id="matching-explique" className="font-serif text-2xl">
                Matching expliqué
              </h2>
              <p className="text-sm text-white/55">
                Score indicatif : <strong className="text-[#c7a15a]">{matching.score}/100</strong>
                <span className="text-white/35"> · couverture des critères {matching.criteriaCoverage}%</span>
              </p>
            </div>
            <p className="mt-3 text-xs leading-6 text-white/45">{matching.disclaimer}</p>
            {matching.reasons.length > 0 && (
              <ul className="mt-5 space-y-2 text-sm leading-6 text-white/65">
                {matching.reasons.map((reason) => (
                  <li key={reason} className="border-l border-[#c7a15a]/50 pl-4">
                    {reason}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-[10px] uppercase tracking-[0.16em] text-white/35">
                  Compétences communes
                </h3>
                <p className="mt-2 text-sm text-white/65">
                  {matching.matchedSkills.length ? matching.matchedSkills.join(", ") : "Aucune détectée."}
                </p>
              </div>
              <div>
                <h3 className="text-[10px] uppercase tracking-[0.16em] text-white/35">
                  Écarts à vérifier
                </h3>
                <p className="mt-2 text-sm text-white/65">
                  {matching.missingSkills.length ? matching.missingSkills.join(", ") : "Aucun écart de compétence détecté."}
                </p>
              </div>
            </div>
            {matching.absentCriteria.length > 0 && (
              <p className="mt-5 text-xs text-white/40">
                Critères absents de l&apos;offre, non évalués : {matching.absentCriteria.join(", ")}.
              </p>
            )}
          </section>
        </div>

        <div className="space-y-8">
          <section aria-labelledby="decision" className="border border-[#c7a15a]/25 bg-[#111] p-8">
            <h2 id="decision" className="font-serif text-2xl">
              Votre décision
            </h2>
            <p className="mt-3 text-xs leading-6 text-white/50">
              Faites avancer la candidature étape par étape. Aucune décision n&apos;est prise
              automatiquement ; chaque changement est journalisé et le candidat est informé.
            </p>
            <ApplicationStatusForm
              applicationId={detail.id}
              currentStatus={detail.status}
              currentNotes={detail.notes}
            />
          </section>

          <section aria-labelledby="historique" className="border border-white/10 p-8">
            <h2 id="historique" className="font-serif text-2xl">
              Historique des statuts
            </h2>
            {detail.history.length === 0 ? (
              <p className="mt-4 text-sm text-white/45">Aucun événement enregistré pour ce dossier.</p>
            ) : (
              <ol className="mt-6 space-y-4">
                {detail.history.map((item) => (
                  <li key={item.id} className="border-l border-white/10 pl-4">
                    <p className="text-xs text-white/70">
                      {item.fromStatus && item.toStatus && item.fromStatus !== item.toStatus
                        ? `${statusLabel(item.fromStatus)} → ${statusLabel(item.toStatus)}`
                        : item.action === "APPLICATION_UPDATED"
                          ? "Notes de suivi mises à jour"
                          : statusLabel(item.toStatus) || item.action}
                    </p>
                    {item.rejectionReason && (
                      <p className="mt-1 text-[11px] text-white/45">
                        Motif interne : {REJECTION_REASON_LABELS[item.rejectionReason]}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-white/30">
                      {new Date(item.createdAt).toLocaleString("fr-FR")}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

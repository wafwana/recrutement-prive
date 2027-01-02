import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isCandidateIntelligenceEnabled } from "@/lib/intelligence/feature-flags";
import { collectCandidateOpportunityMatches } from "@/lib/intelligence/candidate-exploration";
import CandidateMatchOutreach from "./CandidateMatchOutreach";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : null;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (typeof value === "string") return value.split(/[,;\n|]/).map((item) => item.trim()).filter(Boolean);
  if (value && typeof value === "object") return Object.values(value).filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return [];
}

function displayValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(", ");
  if (value && typeof value === "object") {
    return Object.entries(value as JsonRecord)
      .filter(([, item]) => typeof item === "string" || typeof item === "number" || typeof item === "boolean")
      .map(([key, item]) => `${key}: ${String(item)}`)
      .join(" · ");
  }
  return "";
}

function categoryName(value: unknown): string {
  if (typeof value === "string") return value;
  const record = asRecord(value);
  return typeof record?.fr === "string" ? record.fr : "—";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-white/10 bg-[#111] p-6">
      <h2 className="font-serif text-2xl">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function OwnerCandidateDossierPage({
  params,
}: {
  params: Promise<{ candidateId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "OWNER") redirect("/connexion");
  const { candidateId } = await params;

  const candidate = await prisma.candidateProfile.findFirst({
    where: { OR: [{ id: candidateId }, { userId: candidateId }] },
    select: {
      id: true,
      headline: true,
      bio: true,
      location: true,
      country: true,
      skills: true,
      experienceYears: true,
      preferences: true,
      subCategoryIds: true,
      createdAt: true,
      updatedAt: true,
      primaryCategory: { select: { id: true, code: true, name: true } },
      user: { select: { id: true, role: true, name: true, email: true, createdAt: true } },
      documents: {
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, type: true, docType: true, folderPath: true, analysis: true, analyzedAt: true, createdAt: true },
      },
      cvIntakes: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { status: true, matching: true, createdAt: true },
      },
      applications: {
        orderBy: { updatedAt: "desc" },
        take: 100,
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          history: { orderBy: { createdAt: "desc" }, take: 20, select: { action: true, fromStatus: true, toStatus: true, createdAt: true } },
          job: { select: { id: true, title: true, status: true, company: { select: { id: true, name: true } } } },
        },
      },
      presentations: {
        orderBy: { presentedAt: "desc" },
        take: 100,
        select: {
          id: true,
          state: true,
          presentedAt: true,
          conditionConfirmedAt: true,
          unlockedAt: true,
          completedAt: true,
          mission: { select: { id: true, title: true, status: true } },
          company: { select: { id: true, name: true } },
        },
      },
      contactMeetings: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, status: true, scheduledAt: true, decisionStatus: true, createdAt: true, company: { select: { id: true, name: true } } },
      },
    },
  });
  if (!candidate) notFound();
  // OWNER accès partout sans limite, journalisé ; cloisonnement autres rôles inchangé.
  // CANDIDATES_VIEW / DOCUMENTS_VIEW restent les permissions des rôles délégués ailleurs.
  await prisma.auditLog.create({
    data: { actorUserId: session.user.id, actorRole: "OWNER", action: "OWNER_CANDIDATE_FICHE_VIEWED", targetType: "CANDIDATE_PROFILE", targetId: candidate.id, details: { access: "OWNER_FULL", permissions: ["CANDIDATES_VIEW", "DOCUMENTS_VIEW"] } },
  }).catch(() => null);
  const candidateIntelligenceEnabled = isCandidateIntelligenceEnabled() && candidate.user.role === "CANDIDAT";

  const intelligenceSearches = candidateIntelligenceEnabled
    ? await prisma.candidateIntelligenceSearch.findMany({
        where: { candidateProfileId: candidate.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          evaluatedCount: true,
          potentialCount: true,
          negativeCount: true,
          sourceSummary: true,
          createdAt: true,
          results: {
            orderBy: [{ score: "desc" }, { observedAt: "desc" }],
            take: 20,
            select: {
              id: true,
              resultStatus: true,
              score: true,
              sourceClass: true,
              sourceName: true,
              sourceUrl: true,
              sourceCollectedAt: true,
              companyNameSnapshot: true,
              titleSnapshot: true,
              locationSnapshot: true,
            },
          },
        },
      })
    : [];
  const exploration = candidateIntelligenceEnabled
    ? await collectCandidateOpportunityMatches(candidate.id)
    : null;
  if (candidateIntelligenceEnabled && !exploration) notFound();
  const matches = exploration?.matches.filter((match) => match.resultStatus === "POTENTIAL_MATCH").slice(0, 40) ?? [];
  const relations = matches.length
    ? await prisma.candidateIntelligenceRelation.findMany({
        where: { relationKey: { in: matches.map((match) => match.relationKey) } },
        select: { id: true, relationKey: true, reviewStatus: true, reviewNote: true },
      })
    : [];
  const relationByKey = new Map(relations.map((relation) => [relation.relationKey, relation]));

  const skills = asStringList(candidate.skills);
  const preferences = asRecord(candidate.preferences);
  const preferenceList = asStringList(candidate.preferences);
  const documentsWithAnalysis = candidate.documents.filter((document) => asRecord(document.analysis));
  const consentRecords = candidate.cvIntakes.map((intake) => {
    const consent = asRecord(asRecord(intake.matching)?.consent);
    return {
      status: typeof consent?.status === "string" ? consent.status : "PENDING",
      evidence: typeof consent?.evidence === "string" ? consent.evidence : null,
      verifiedAt: typeof consent?.verifiedAt === "string" ? consent.verifiedAt : null,
      createdAt: intake.createdAt,
    };
  });

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] space-y-6 py-10 md:w-[min(1180px,calc(100%-72px))] md:py-16">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">{candidate.user.role === "OWNER" ? "Owner · Dossier professionnel personnel" : "Owner · Dossier candidat"}</p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl">{candidate.user.name || "Nom non renseigné"}</h1>
          <p className="mt-3 text-sm text-white/55">{candidate.headline || "Fonction non renseignée"} · {[candidate.location, candidate.country].filter(Boolean).join(", ") || "Mobilité/localisation à préciser"}</p>
        </div>
        <Link href="/espace/owner/candidats" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65 hover:border-[#c7a15a] hover:text-[#c7a15a]">
          ← Répertoire candidats
        </Link>
      </div>

      <section aria-label="Que faire maintenant" className="border-2 border-[#F97316] bg-[#F97316]/10 p-5">
        <h2 className="font-serif text-2xl text-white">👉 Que faire maintenant ? Fiche candidat complète</h2>
        <p className="mt-2 text-sm leading-6 text-white/80">Complétude du dossier : {candidate.documents.length} document(s), {candidate.applications.length} candidature(s), {candidate.presentations.length} proposition(s) anonymisées. Identité jamais exposée aux entreprises avant votre validation.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">✅ Proposer via le matching</Link>
          <Link href="/espace/owner/offres-vivier" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">💼 Offres et dossiers</Link>
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📨 Propositions anonymisées</Link>
          <Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📑 Préparer contrat et prix →</Link>
          <Link href="/espace/owner/sourcing/qualification" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔎 Chercher / qualifier des profils adaptés →</Link>
          <Link href="/espace/owner/cv-en-attente" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📄 Documents à contrôler</Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Section title="Profil & préférences">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-[10px] uppercase tracking-wider text-white/35">Identité / contact</dt><dd className="mt-2 text-sm text-white/75">{candidate.user.name || "Nom non renseigné"}<br />{candidate.user.email}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-white/35">Métier / secteur</dt><dd className="mt-2 text-sm text-white/75">{candidate.headline || "Non renseigné"}<br />{categoryName(candidate.primaryCategory?.name)}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-white/35">Expérience</dt><dd className="mt-2 text-sm text-white/75">{candidate.experienceYears == null ? "Non renseignée" : `${candidate.experienceYears} an(s)`}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-white/35">Profil créé / actualisé</dt><dd className="mt-2 text-sm text-white/75">{candidate.user.createdAt.toLocaleDateString("fr-FR")} / {candidate.updatedAt.toLocaleDateString("fr-FR")}</dd></div>
          </dl>
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Compétences déclarées</p>
            {skills.length ? <div className="mt-3 flex flex-wrap gap-2">{skills.map((skill) => <span key={skill} className="border border-white/15 px-2 py-1 text-xs text-white/70">{skill}</span>)}</div> : <p className="mt-2 text-sm text-white/45">Non renseignées</p>}
          </div>
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Résumé</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/65">{candidate.bio || "Aucun résumé renseigné."}</p>
          </div>
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Préférences déclarées</p>
            {preferenceList.length ? <div className="mt-3 flex flex-wrap gap-2">{preferenceList.map((value) => <span key={value} className="border border-white/15 px-2 py-1 text-xs text-white/70">{value}</span>)}</div> : preferences && Object.keys(preferences).length ? <dl className="mt-3 grid gap-2 sm:grid-cols-2">{Object.entries(preferences).map(([key, value]) => <div key={key} className="text-xs text-white/60"><dt className="text-white/35">{key}</dt><dd className="mt-1">{displayValue(value) || "Non renseigné"}</dd></div>)}</dl> : <p className="mt-2 text-sm text-white/45">Aucune préférence enregistrée.</p>}
          </div>
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Consentement documenté pour les CV importés</p>
            {consentRecords.length ? <div className="mt-3 space-y-2">{consentRecords.map((record, index) => <p key={`${record.createdAt.toISOString()}:${index}`} className="text-xs text-white/60">{record.status} · vérifié {record.verifiedAt ? new Date(record.verifiedAt).toLocaleDateString("fr-FR") : "date non renseignée"}{record.evidence ? ` · preuve : ${record.evidence}` : ""}</p>)}</div> : <p className="mt-2 text-sm text-white/45">Aucune preuve de consentement d’une intake CV n’est liée au dossier ; cela ne permet pas de conclure sur d’autres consentements.</p>}
          </div>
        </Section>

        <Section title={`Documents (${candidate.documents.length})`}>
          {candidate.documents.length ? <div className="space-y-3">{candidate.documents.map((document) => {
            const analysis = asRecord(document.analysis);
            return <article key={document.id} className="border border-white/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-sm text-white/80">{document.name}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-white/35">{document.docType} · {document.folderPath} · {document.createdAt.toLocaleDateString("fr-FR")}</p></div>
                <Link href={`/api/candidats/documents/${document.id}`} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-wider text-[#c7a15a] hover:underline">Ouvrir ↗</Link>
              </div>
              {analysis ? <div className="mt-3 border-t border-white/10 pt-3 text-xs text-white/55">
                {document.analyzedAt ? <p>Analyse locale : {document.analyzedAt.toLocaleDateString("fr-FR")}</p> : <p>Analyse non datée</p>}
                {Array.isArray(analysis.skills) ? <p className="mt-1">Compétences détectées : {asStringList(analysis.skills).join(", ") || "aucune donnée exploitable"}</p> : null}
                {typeof analysis.summary === "string" ? <p className="mt-2">Synthèse enregistrée (à vérifier) : {analysis.summary}</p> : null}
                {Array.isArray(analysis.experiences) ? <div className="mt-2"><p className="text-white/35">Expériences extraites — à vérifier</p><ul className="mt-1 space-y-1">{analysis.experiences.map((item, index) => {
                  const experience = asRecord(item);
                  return experience ? <li key={`${String(experience.title || "experience")}:${index}`}>{[experience.title, experience.company, experience.start, experience.end].filter((value): value is string => typeof value === "string").join(" · ") || "Détail d’expérience non disponible"}</li> : null;
                })}</ul></div> : null}
                {["education", "certifications", "languages"].map((key) => {
                  const values = asStringList(analysis[key]);
                  return values.length ? <p key={key} className="mt-2">{key === "education" ? "Formation" : key === "certifications" ? "Certifications" : "Langues"} : {values.join(", ")}</p> : null;
                })}
              </div> : <p className="mt-3 text-xs text-white/40">Aucune analyse structurée enregistrée.</p>}
            </article>;
          })}</div> : <p className="text-sm text-white/45">Aucun document rattaché à ce dossier.</p>}
          {documentsWithAnalysis.length === 0 && candidate.documents.length > 0 ? <p className="mt-4 text-xs text-white/35">Les documents sont conservés dans le module CVthèque ; aucune analyse n’est inventée ici.</p> : null}
        </Section>
      </div>

      {candidateIntelligenceEnabled && candidate.user.role === "CANDIDAT" ? <Section title={`Rapprochements disponibles (${matches.length})`}>
        <p className="mb-5 text-xs leading-5 text-white/45">Calcul déterministe avec le moteur de matching existant sur les offres ouvertes de la plateforme et les signaux externes qualifiés ayant une source et une date de collecte. Les scores expliquent une adéquation indicative, pas un besoin confirmé. Aucun contact n’est déclenché ; les signaux externes restent à vérifier auprès de leur source.</p>
        <form action={`/api/owner/candidates/${candidate.id}/exploration`} method="post" className="mb-6 flex flex-col gap-3 border border-[#c7a15a]/25 bg-[#c7a15a]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-white/55">Enregistre les résultats positifs et négatifs, leur provenance, les critères non sensibles et le score explicable. Maximum : 100 offres internes et 100 signaux sourcés par recherche.</p>
          <button type="submit" className="shrink-0 border border-[#c7a15a] px-4 py-3 text-[10px] uppercase tracking-wider text-[#c7a15a] hover:bg-[#c7a15a] hover:text-black">Enregistrer cette recherche</button>
        </form>
        {matches.length ? <div className="grid gap-4 lg:grid-cols-2">{matches.map((match) => <article key={match.relationKey} className="border border-white/10 bg-black/20 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-[9px] uppercase tracking-wider ${match.sourceClass === "PUBLISHED_PLATFORM_JOB" ? "text-emerald-300" : "text-amber-200"}`}>{match.sourceClass === "PUBLISHED_PLATFORM_JOB" ? "Offre publiée · statut ouvert vérifié" : `Signal sourcé · ${match.evidence.sourceStatus} · à vérifier`}</p>
              <h3 className="mt-2 text-lg text-white">{match.title}</h3>
              <p className="mt-1 text-sm text-white/60">{match.companyName || "Entreprise non identifiée"}</p>
              <p className="mt-1 text-xs text-white/40">{match.location}</p>
            </div>
            <div className="shrink-0 text-right"><p className="text-2xl text-[#c7a15a]">{match.score}%</p><p className="text-[9px] uppercase tracking-wider text-white/35">adéquation indicative</p></div>
          </div>
          <p className="mt-3 text-[10px] text-white/35">{match.sourceClass === "PUBLISHED_PLATFORM_JOB" ? "Dernière mise à jour" : `Source : ${match.sourceName || "non renseignée"} · collectée`} {match.updatedAt.toLocaleDateString("fr-FR")}</p>
          {match.sourceClass === "SOURCED_RECRUITMENT_SIGNAL" && match.sourceUrl ? <a href={match.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-[#c7a15a] hover:underline">Consulter la source ↗</a> : null}
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Compétences correspondantes</p>
            <p className="mt-2 text-xs text-emerald-200/75">{match.evidence.matchedSkills.length ? match.evidence.matchedSkills.join(", ") : "Aucune compétence confirmée"}</p>
            {match.evidence.missingSkills.length ? <p className="mt-2 text-xs text-amber-100/65">À vérifier : {match.evidence.missingSkills.join(", ")}</p> : null}
            <ul className="mt-3 space-y-1">{match.evidence.reasons.map((reason) => <li key={reason} className="text-xs leading-5 text-white/50">• {reason}</li>)}</ul>
          </div>
          <Link href={match.href} className="mt-4 inline-block text-[10px] uppercase tracking-wider text-[#c7a15a] hover:underline">{match.sourceClass === "PUBLISHED_PLATFORM_JOB" ? "Ouvrir le matching" : "Ouvrir l’offre du vivier"} →</Link>
          {(() => {
            const relation = relationByKey.get(match.relationKey);
            return relation ? (
              <div className="mt-4 border-t border-white/10 pt-3">
                <p className="text-[10px] uppercase tracking-wider text-white/40">Revue OWNER : {relation.reviewStatus}{relation.reviewNote ? ` · ${relation.reviewNote}` : ""}</p>
                <p className="mt-2 text-[10px] text-white/35">Valider la correspondance ne confirme pas un besoin RH et n’autorise aucun contact.</p>
                {relation.reviewStatus === "UNREVIEWED" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {(["CONFIRMED", "REJECTED"] as const).map((reviewStatus) => (
                      <form key={reviewStatus} action={`/api/owner/candidate-intelligence/relations/${relation.id}`} method="post" className="space-y-2">
                        <input type="hidden" name="reviewStatus" value={reviewStatus} />
                        <textarea required minLength={10} maxLength={500} name="reviewNote" placeholder="Justification (10 à 500 caractères)" className="min-h-16 w-full border border-white/10 bg-[#111] p-2 text-xs text-white" />
                        <button type="submit" className={`border px-3 py-2 text-[9px] uppercase tracking-wider ${reviewStatus === "CONFIRMED" ? "border-emerald-500/40 text-emerald-200" : "border-rose-500/40 text-rose-200"}`}>{reviewStatus === "CONFIRMED" ? "Valider la correspondance" : "Refuser la correspondance"}</button>
                      </form>
                    ))}
                  </div>
                ) : null}
                {relation.reviewStatus === "CONFIRMED" && match.sourceClass === "PUBLISHED_PLATFORM_JOB" && match.jobId && match.companyId ? (
                  <CandidateMatchOutreach
                    candidateId={candidate.id}
                    jobId={match.jobId}
                    jobTitle={match.title}
                    companyName={match.companyName || "Entreprise"}
                  />
                ) : relation.reviewStatus !== "CONFIRMED" ? (
                  <p className="mt-3 text-[10px] text-white/35">Confirme d’abord cette correspondance pour préparer un message au candidat ou une proposition anonymisée à l’entreprise.</p>
                ) : null}
              </div>
            ) : <p className="mt-3 text-[10px] text-white/35">Enregistre la recherche pour historiser puis valider ou refuser cette correspondance.</p>;
          })()}
        </article>)}</div> : <p className="text-sm text-white/45">Aucune opportunité ne dépasse le seuil d’adéquation (25/100) lors de ce calcul. Enregistre la recherche pour conserver également ce résultat négatif.</p>}
        <div className="mt-6 border-t border-white/10 pt-5">
          <h3 className="text-[10px] uppercase tracking-wider text-white/40">Historique des recherches (10 plus récentes)</h3>
          {intelligenceSearches.length ? <div className="mt-3 space-y-2">{intelligenceSearches.map((search) => <div key={search.id} className="flex flex-col gap-1 border border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-white/60">Recherche enregistrée le {search.createdAt.toLocaleString("fr-FR")} · {search.evaluatedCount} évaluées · {search.potentialCount} correspondances potentielles · {search.negativeCount} résultats négatifs</p>
            <details className="mt-2 w-full">
              <summary className="cursor-pointer text-[10px] uppercase tracking-wider text-[#c7a15a]">Voir les résultats historiques ({Math.min(search.evaluatedCount, 20)} sur {search.evaluatedCount})</summary>
              <div className="mt-3 space-y-2">
                {search.results.map((result) => <article key={result.id} className="border border-white/10 px-3 py-2">
                  <p className="text-xs text-white/75">{result.titleSnapshot || "Opportunité sans titre"} · {result.companyNameSnapshot || "Entreprise non identifiée"} · {result.score}%</p>
                  <p className="mt-1 text-[10px] text-white/40">{result.locationSnapshot || "Localisation non renseignée"} · {result.sourceClass === "PUBLISHED_PLATFORM_JOB" ? "Offre publiée" : `Signal sourcé${result.sourceName ? ` · ${result.sourceName}` : ""}`} · {result.resultStatus === "POTENTIAL_MATCH" ? "correspondance potentielle" : "pas de correspondance"}</p>
                  {result.sourceCollectedAt ? <p className="mt-1 text-[10px] text-white/35">Collecté le {result.sourceCollectedAt.toLocaleDateString("fr-FR")}</p> : null}
                  {result.sourceUrl ? <a href={result.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-[#c7a15a] hover:underline">Consulter la source ↗</a> : null}
                </article>)}
              </div>
            </details>
          </div>)}</div> : <p className="mt-2 text-sm text-white/45">Aucune recherche n’a encore été enregistrée.</p>}
        </div>
      </Section> : <Section title="Intelligence de recrutement">
        <p className="text-sm leading-6 text-white/55">Cette fonctionnalité est temporairement désactivée dans cet environnement. Elle sera disponible après préparation du stockage de Preview et activation de <code>CANDIDATE_INTELLIGENCE_ENABLED</code>.</p>
      </Section>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={`Candidatures (${candidate.applications.length})`}>
          {candidate.applications.length ? <div className="space-y-3">{candidate.applications.map((application) => <article key={application.id} className="border border-white/10 p-4">
            <p className="text-sm text-white/80">{application.job.title}</p>
            <p className="mt-1 text-xs text-white/45">{application.job.company.name} · {application.status} · mise à jour {application.updatedAt.toLocaleDateString("fr-FR")}</p>
            {application.history.length ? <ul className="mt-3 space-y-1 border-t border-white/10 pt-3">{application.history.map((event) => <li key={`${event.action}:${event.createdAt.toISOString()}`} className="text-xs text-white/40">{event.createdAt.toLocaleDateString("fr-FR")} · {event.action}{event.toStatus ? ` · ${event.fromStatus || "—"} → ${event.toStatus}` : ""}</li>)}</ul> : null}
          </article>)}</div> : <p className="text-sm text-white/45">Aucune candidature enregistrée.</p>}
        </Section>
        <Section title={`Entretiens, propositions & missions (${candidate.presentations.length + candidate.contactMeetings.length})`}>
          {candidate.presentations.length || candidate.contactMeetings.length ? <div className="space-y-3">
            {candidate.presentations.map((presentation) => <article key={presentation.id} className="border border-white/10 p-4">
              <p className="text-sm text-white/80">{presentation.mission.title}</p><p className="mt-1 text-xs text-white/45">{presentation.company.name} · {presentation.state} · présenté le {presentation.presentedAt.toLocaleDateString("fr-FR")}</p>
              <p className="mt-2 text-[10px] text-white/35">Condition financière : {presentation.conditionConfirmedAt ? "confirmée" : "à confirmer"} · Identité : {presentation.unlockedAt ? "débloquée selon le parcours de confiance" : "protégée"}</p>
            </article>)}
            {candidate.contactMeetings.map((meeting) => <article key={meeting.id} className="border border-white/10 p-4">
              <p className="text-sm text-white/80">Entretien · {meeting.company.name}</p><p className="mt-1 text-xs text-white/45">{meeting.status} · décision {meeting.decisionStatus} · {meeting.scheduledAt?.toLocaleDateString("fr-FR") || "date non planifiée"}</p>
            </article>)}
          </div> : <p className="text-sm text-white/45">Aucune présentation ou rencontre enregistrée.</p>}
        </Section>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-white/10 pt-5">
        <Link href="/espace/owner/matching" className="border border-[#c7a15a]/50 px-4 py-3 text-[10px] uppercase tracking-wider text-[#c7a15a]">Matching candidats ↔ offres</Link>
        <Link href="/espace/owner/recherche-proactive" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-wider text-white/60">Recherche proactive</Link>
        <Link href="/espace/owner/crm" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-wider text-white/60">CRM</Link>
      </div>
    </section>
  );
}

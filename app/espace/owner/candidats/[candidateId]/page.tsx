import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";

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

function safeSourceUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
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
    where: { id: candidateId, status: "ACTIVE", user: { role: "CANDIDAT", status: "ACTIVE" } },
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
      user: { select: { name: true, email: true, createdAt: true } },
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

  const categoryIds = Array.isArray(candidate.subCategoryIds)
    ? candidate.subCategoryIds.filter((value): value is string => typeof value === "string")
    : [];
  const [subcategoryRows, jobs, sourcedOffers] = await Promise.all([
    categoryIds.length
      ? prisma.jobCategory.findMany({ where: { id: { in: categoryIds } }, select: { code: true } })
      : Promise.resolve([]),
    prisma.job.findMany({
      where: { status: "OPEN", company: { status: "ACTIVE" } },
      orderBy: { updatedAt: "desc" },
      take: 300,
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        requiredSkills: true,
        requiredExperienceYears: true,
        jobCategory: { select: { code: true } },
        subCategory: { select: { code: true } },
        company: { select: { id: true, name: true, country: true } },
        updatedAt: true,
      },
    }),
    prisma.externalJobOpportunity.findMany({
      where: {
        status: { in: ["QUALIFIED", "MATCHING"] },
        sourceUrl: { not: null },
        sourceCollectedAt: { not: null },
        OR: [{ closingAt: null }, { closingAt: { gte: new Date() } }],
      },
      orderBy: { sourceCollectedAt: "desc" },
      take: 300,
      select: {
        id: true,
        title: true,
        description: true,
        country: true,
        city: true,
        skills: true,
        experienceYears: true,
        categoryCode: true,
        subCategoryCode: true,
        companyName: true,
        source: true,
        sourceUrl: true,
        sourceCollectedAt: true,
        status: true,
        closingAt: true,
      },
    }),
  ]);

  const latestCvAnalysis = asRecord(candidate.documents.find((document) => document.docType === "CV")?.analysis);
  const matchingCandidate = {
    headline: candidate.headline || (typeof latestCvAnalysis?.headline === "string"
      ? latestCvAnalysis.headline
      : null),
    bio: [
      candidate.bio,
      latestCvAnalysis?.summary,
    ].filter((value): value is string => typeof value === "string").join(" "),
    skills: [...new Set([
      ...asStringList(candidate.skills),
      ...asStringList(latestCvAnalysis?.skills),
    ])],
    experienceYears: candidate.experienceYears ?? (
      typeof latestCvAnalysis?.experienceYears === "number"
        ? latestCvAnalysis.experienceYears
        : null
    ),
    location: candidate.location,
    country: candidate.country,
    primaryCategoryCode: candidate.primaryCategory?.code ?? (
      typeof latestCvAnalysis?.primaryCategoryCode === "string"
        ? latestCvAnalysis.primaryCategoryCode
        : null
    ),
    subCategoryCodes: [...new Set([
      ...subcategoryRows.map((row) => row.code),
      ...asStringList(latestCvAnalysis?.subCategoryCodes),
    ])],
  };
  const matches = [
    ...jobs.map((job) => {
      const result = matchCandidateToJob(matchingCandidate, {
        title: job.title,
        description: job.description,
        requiredSkills: job.requiredSkills,
        requiredExperienceYears: job.requiredExperienceYears,
        location: job.location,
        country: job.company.country,
        categoryCode: job.jobCategory?.code ?? null,
        subCategoryCode: job.subCategory?.code ?? null,
      });
      return {
        id: `job:${job.id}`,
        kind: "PLATFORM" as const,
        title: job.title,
        company: job.company.name,
        location: job.location || job.company.country || "Localisation non renseignée",
        score: result.score,
        reasons: result.reasons,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        updatedAt: job.updatedAt,
        href: `/espace/owner/matching`,
      };
    }),
    ...sourcedOffers.map((offer) => {
      const result = matchCandidateToJob(matchingCandidate, {
        title: offer.title,
        description: offer.description,
        requiredSkills: offer.skills,
        requiredExperienceYears: offer.experienceYears,
        location: [offer.city, offer.country].filter(Boolean).join(", "),
        country: offer.country,
        categoryCode: offer.categoryCode,
        subCategoryCode: offer.subCategoryCode,
      });
      return {
        id: `source:${offer.id}`,
        kind: "SOURCED" as const,
        title: offer.title,
        company: offer.companyName || "Entreprise non identifiée",
        location: [offer.city, offer.country].filter(Boolean).join(", ") || "Localisation non renseignée",
        score: result.score,
        reasons: result.reasons,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        updatedAt: offer.sourceCollectedAt!,
        source: offer.source,
        sourceStatus: offer.status,
        sourceUrl: safeSourceUrl(offer.sourceUrl),
        href: `/espace/owner/offres-vivier/${offer.id}`,
      };
    }),
  ].filter((match) => match.score >= 25)
    .sort((a, b) => b.score - a.score || b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 40);

  const skills = asStringList(candidate.skills);
  const preferences = asRecord(candidate.preferences);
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
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Dossier candidat</p>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl">{candidate.user.name || "Nom non renseigné"}</h1>
          <p className="mt-3 text-sm text-white/55">{candidate.headline || "Fonction non renseignée"} · {[candidate.location, candidate.country].filter(Boolean).join(", ") || "Mobilité/localisation à préciser"}</p>
        </div>
        <Link href="/espace/owner/candidats" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65 hover:border-[#c7a15a] hover:text-[#c7a15a]">
          ← Répertoire candidats
        </Link>
      </div>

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
            {preferences && Object.keys(preferences).length ? <dl className="mt-3 grid gap-2 sm:grid-cols-2">{Object.entries(preferences).map(([key, value]) => <div key={key} className="text-xs text-white/60"><dt className="text-white/35">{key}</dt><dd className="mt-1">{displayValue(value) || "Non renseigné"}</dd></div>)}</dl> : <p className="mt-2 text-sm text-white/45">Aucune préférence enregistrée.</p>}
          </div>
          <div className="mt-5 border-t border-white/10 pt-5">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Consentement documenté pour les CV importés</p>
            {consentRecords.length ? <div className="mt-3 space-y-2">{consentRecords.map((record, index) => <p key={`${record.createdAt.toISOString()}:${index}`} className="text-xs text-white/60">{record.status} · vérifié {record.verifiedAt ? new Date(record.verifiedAt).toLocaleDateString("fr-FR") : "date non renseignée"}{record.evidence ? ` · preuve : ${record.evidence}` : ""}</p>)}</div> : <p className="mt-2 text-sm text-white/45">Aucune preuve de consentement d’une intake CV n’est liée au dossier ; cela ne permet pas de conclure sur d’autres consentements.</p>}
          </div>
        </Section>

        <Section title="CV & documents">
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

      <Section title={`Rapprochements disponibles (${matches.length})`}>
        <p className="mb-5 text-xs leading-5 text-white/45">Calcul déterministe à partir des offres ouvertes de la plateforme et des offres externes qualifiées avec source et date de collecte. Le score est explicable et ne vaut ni validation de besoin ni décision de recrutement. Aucun contact n’est déclenché. Les résultats externes restent à vérifier auprès de leur source.</p>
        {matches.length ? <div className="grid gap-4 lg:grid-cols-2">{matches.map((match) => <article key={match.id} className="border border-white/10 bg-black/20 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className={`text-[9px] uppercase tracking-wider ${match.kind === "PLATFORM" ? "text-emerald-300" : "text-amber-200"}`}>{match.kind === "PLATFORM" ? "Offre publiée sur la plateforme" : `Signal sourcé · ${match.sourceStatus} · à vérifier`}</p>
              <h3 className="mt-2 text-lg text-white">{match.title}</h3>
              <p className="mt-1 text-sm text-white/60">{match.company}</p>
              <p className="mt-1 text-xs text-white/40">{match.location}</p>
            </div>
            <div className="shrink-0 text-right"><p className="text-2xl text-[#c7a15a]">{match.score}%</p><p className="text-[9px] uppercase tracking-wider text-white/35">adéquation indicative</p></div>
          </div>
          <p className="mt-3 text-[10px] text-white/35">{match.kind === "PLATFORM" ? "Offre actualisée" : `Source : ${match.source} · collectée`} {match.updatedAt.toLocaleDateString("fr-FR")}</p>
          {match.kind === "SOURCED" && match.sourceUrl ? <a href={match.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-[#c7a15a] hover:underline">Consulter la source ↗</a> : null}
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="text-[10px] uppercase tracking-wider text-white/35">Compétences correspondantes</p>
            <p className="mt-2 text-xs text-emerald-200/75">{match.matchedSkills.length ? match.matchedSkills.join(", ") : "Aucune compétence confirmée"}</p>
            {match.missingSkills.length ? <p className="mt-2 text-xs text-amber-100/65">À vérifier : {match.missingSkills.join(", ")}</p> : null}
            <ul className="mt-3 space-y-1">{match.reasons.map((reason) => <li key={reason} className="text-xs leading-5 text-white/50">• {reason}</li>)}</ul>
          </div>
          <Link href={match.href} className="mt-4 inline-block text-[10px] uppercase tracking-wider text-[#c7a15a] hover:underline">{match.kind === "PLATFORM" ? "Ouvrir le matching" : "Ouvrir l’offre du vivier"} →</Link>
        </article>)}</div> : <p className="text-sm text-white/45">Aucune offre ouverte ne dépasse le seuil d’adéquation (25/100) avec les données actuellement renseignées.</p>}
        <p className="mt-5 border-t border-white/10 pt-4 text-xs text-white/35">Les recherches et résultats négatifs ne sont pas encore historisés par ce parcours ; ce calcul est relancé à chaque ouverture du dossier.</p>
      </Section>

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

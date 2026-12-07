import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";

type RouteParams = { params: Promise<{ id: string }> };
type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (value && typeof value === "object") return Object.values(value).filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (typeof value === "string") return value.split(/[,;\n|]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

export async function POST(_request: Request, { params }: RouteParams) {
  const session = getActiveSessionContext() || (await auth());
  const userId = typeof session?.user?.id === "string" ? session.user.id : null;
  const role = session?.user?.role || "";
  if (!userId || role !== "OWNER") {
    return NextResponse.json({ error: "Le matching des CV importés est réservé à l’OWNER." }, { status: 403 });
  }
  if (!(await hasPermission(userId, role, "CV_INTAKE"))) {
    return NextResponse.json({ error: "Permission CV_INTAKE non accordée." }, { status: 403 });
  }

  const { id } = await params;
  if (!id || id.length > 128) return NextResponse.json({ error: "Référence de CV invalide." }, { status: 400 });

  const intake = await prisma.cvIntake.findUnique({
    where: { id },
    select: { id: true, status: true, candidateId: true, analysis: true, matching: true, updatedAt: true },
  });
  if (!intake) return NextResponse.json({ error: "CV introuvable." }, { status: 404 });
  if (intake.candidateId) return NextResponse.json({ error: "Ce CV est déjà rattaché à un compte candidat. Utilise le dossier candidat pour recalculer son matching." }, { status: 409 });
  if (intake.status !== "ANALYSE_OK") return NextResponse.json({ error: "Le CV doit avoir une analyse locale terminée avant le matching." }, { status: 409 });

  const matching = asRecord(intake.matching);
  const consent = asRecord(matching.consent);
  if (consent.status !== "AUTHORIZED" || typeof consent.evidence !== "string" || consent.evidence.trim().length < 10) {
    return NextResponse.json({ error: "Le matching est bloqué : une autorisation d’exploitation vérifiée et documentée est nécessaire." }, { status: 409 });
  }
  const provenance = asRecord(matching.provenance);
  if (
    typeof provenance.sourceType !== "string" ||
    typeof provenance.sourceReference !== "string" ||
    provenance.sourceReference.trim().length < 10 ||
    typeof provenance.sourceCollectedAt !== "string" ||
    Number.isNaN(new Date(provenance.sourceCollectedAt).getTime())
  ) {
    return NextResponse.json({ error: "La provenance et la date de collecte du CV doivent être vérifiées et enregistrées avant le matching." }, { status: 409 });
  }
  const analysis = asRecord(intake.analysis);
  const jobs = await prisma.job.findMany({
    where: { status: "OPEN", company: { status: "ACTIVE" } },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: 501,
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
    },
  });
  const truncated = jobs.length > 500;
  const evaluatedJobs = jobs.slice(0, 500);
  const candidate = {
    skills: asStringList(analysis.skills).length ? asStringList(analysis.skills) : asStringList(analysis.explicitSkills),
    experienceYears: typeof analysis.experienceYears === "number" && Number.isFinite(analysis.experienceYears) ? analysis.experienceYears : null,
    headline: typeof analysis.headline === "string" ? analysis.headline : null,
    bio: typeof analysis.improvedSummary === "string" ? analysis.improvedSummary : typeof analysis.summary === "string" ? analysis.summary : null,
    location: typeof analysis.location === "string" ? analysis.location : null,
    country: typeof analysis.country === "string" ? analysis.country : null,
    primaryCategoryCode: typeof analysis.primaryCategoryCode === "string" ? analysis.primaryCategoryCode : null,
    subCategoryCodes: asStringList(analysis.subCategoryCodes),
    education: asStringList(analysis.education),
    certifications: asStringList(analysis.certifications),
    languages: asStringList(analysis.languages),
  };

  const matches = evaluatedJobs.map((job) => {
    const result = matchCandidateToJob(candidate, {
      requiredSkills: job.requiredSkills,
      requiredExperienceYears: job.requiredExperienceYears,
      title: job.title,
      description: job.description,
      location: job.location,
      country: job.company.country,
      categoryCode: job.jobCategory?.code,
      subCategoryCode: job.subCategory?.code,
    });
    return {
      jobId: job.id,
      companyId: job.company.id,
      title: job.title,
      companyName: job.company.name,
      location: job.location || "Localisation non renseignée",
      score: result.score,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      reasons: result.reasons,
      strengths: result.strengths,
      risksAndReserves: result.risksAndReserves,
      evaluatedAt: result.calculatedAt,
    };
  }).filter((item) => item.score >= 25)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "fr"))
    .slice(0, 40);

  const calculatedAt = new Date();
  const nextMatching: JsonRecord = {
    ...matching,
    internalJobMatches: matches,
    internalMatchMeta: {
      evaluatedCount: evaluatedJobs.length,
      potentialCount: matches.length,
      truncated,
      threshold: 25,
      calculatedAt: calculatedAt.toISOString(),
      method: "DETERMINISTIC_INTERNAL_JOB_MATCHING",
    },
  };

  const updated = await prisma.$transaction(async (tx) => {
    const locked = await tx.cvIntake.updateMany({
      where: {
        id,
        candidateId: null,
        status: "ANALYSE_OK",
        matching: { path: ["consent", "status"], equals: "AUTHORIZED" },
      },
      data: { updatedAt: calculatedAt },
    });
    if (!locked.count) return null;
    const latest = await tx.cvIntake.findUnique({ where: { id }, select: { matching: true } });
    const latestMatching = asRecord(latest?.matching);
    const latestConsent = asRecord(latestMatching.consent);
    if (latestConsent.status !== "AUTHORIZED" || latestConsent.evidence !== consent.evidence) return null;
    const latestData: JsonRecord = {
      ...latestMatching,
      internalJobMatches: matches,
      internalMatchMeta: nextMatching.internalMatchMeta,
    };
    const saved = await tx.cvIntake.update({
      where: { id },
      data: { matching: latestData as Prisma.InputJsonValue },
      select: { id: true, updatedAt: true },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        actorRole: "OWNER",
        action: "CV_INTAKE_INTERNAL_MATCHED",
        targetType: "CV_INTAKE",
        targetId: id,
        details: {
          evaluatedCount: evaluatedJobs.length,
          potentialCount: matches.length,
          truncated,
          threshold: 25,
          method: "DETERMINISTIC_INTERNAL_JOB_MATCHING",
          consentEvidenceRecorded: true,
          noCandidateAccountCreated: true,
          noEmailSent: true,
        },
      },
    });
    return saved;
  });

  if (!updated) return NextResponse.json({ error: "Le CV a changé ou son autorisation a été révoquée pendant le matching. Relance le calcul après vérification." }, { status: 409 });

  return NextResponse.json({
    ok: true,
    intakeId: id,
    matches,
    evaluatedCount: evaluatedJobs.length,
    potentialCount: matches.length,
    truncated,
    calculatedAt: calculatedAt.toISOString(),
    message: "Matching interne calculé. Aucun compte candidat ni e-mail n’a été créé.",
  }, { headers: { "Cache-Control": "no-store" } });
}

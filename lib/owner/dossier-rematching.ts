import { prisma } from "@/lib/prisma";
import { matchCandidateToJob } from "@/lib/matching/candidate-job";
import { propositionsPrepareesFromMatches, prochaineActionDossier } from "@/lib/owner/dossier-processus";
import { createOwnerAlert } from "@/lib/owner/alertes-ines";

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
}

// Acceptation OWNER = processus lancé : rematching immédiat sur la CVthèque
// et les profils sourcés consentants, propositions anonymisées préparées
// (validation OWNER avant tout envoi), statut de l'offre préservé, aucun
// contact automatique. Zéro candidat = rebond recherche, jamais cul-de-sac.
export async function runDossierRematching(offerId: string, actorUserId: string) {
  const offer = await prisma.externalJobOpportunity.findUnique({ where: { id: offerId } });
  if (!offer) return { evaluated: 0, matches: 0, propositionsPreparees: 0 };
  const skills = Array.isArray(offer.skills) ? offer.skills.filter((s): s is string => typeof s === "string") : [];
  const [candidates, sourcedCandidates, categoryRows] = await Promise.all([
    prisma.candidateProfile.findMany({ where: { status: "ACTIVE" }, include: { primaryCategory: { select: { code: true } } }, take: 250 }),
    prisma.sourcedCandidate.findMany({
      where: { status: { not: "REJECTED" }, OR: [{ source: { not: "PLATFORM_CV_INTAKE" } }, { consentStatus: "AUTHORIZED" }] },
      take: 250,
    }),
    prisma.jobCategory.findMany({ select: { id: true, code: true } }),
  ]);
  const codes = new Map(categoryRows.map((r) => [r.id, r.code]));
  const job = {
    requiredSkills: skills, requiredExperienceYears: offer.experienceYears,
    title: offer.title, description: offer.description,
    location: [offer.city, offer.country].filter(Boolean).join(", ") || null,
    categoryCode: offer.categoryCode, subCategoryCode: offer.subCategoryCode,
  };
  const scored = [
    ...candidates.map((c) => {
      const r = matchCandidateToJob({
        skills: c.skills, experienceYears: c.experienceYears, headline: c.headline, bio: c.bio,
        location: c.location, country: c.country, primaryCategoryCode: c.primaryCategory?.code,
        subCategoryCodes: Array.isArray(c.subCategoryIds) ? c.subCategoryIds.filter((v): v is string => typeof v === "string").map((v) => codes.get(v) || v) : [],
      }, job);
      return { candidateId: c.id, candidateType: "PLATFORM_CANDIDATE", score: r.score, matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, categoryMatchLevel: r.categoryMatchLevel, reasons: r.reasons };
    }),
    ...sourcedCandidates.map((c) => {
      const r = matchCandidateToJob({ skills: c.skills, experienceYears: c.experienceYears, headline: c.headline, location: c.location }, job);
      return { candidateId: c.id, candidateType: "SOURCED_CANDIDATE", score: r.score, matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, categoryMatchLevel: r.categoryMatchLevel, reasons: r.reasons };
    }),
  ].sort((a, b) => b.score - a.score);
  // Rapprochés dès 25/100 ; sinon les plus proches restent visibles comme
  // pistes éloignées à vérifier, jamais un zéro sans rebond.
  const rapproches = scored.filter((m) => m.score >= 25).slice(0, 20);
  const topMatches = rapproches.length ? rapproches : scored.slice(0, 3);
  const propositionsPreparees = propositionsPrepareesFromMatches(rapproches as unknown as Record<string, unknown>[]);
  const raw = asRecord(offer.rawData);
  const suivi = asRecord(raw.dossierSuivi);
  await prisma.externalJobOpportunity.update({
    where: { id: offer.id },
    data: {
      rawData: {
        ...raw,
        matching: {
          matchedAt: new Date().toISOString(),
          totalCandidatesEvaluated: candidates.length + sourcedCandidates.length,
          matchCount: rapproches.length,
          topMatches, humanValidated: false, lanceParAcceptationOwner: true,
        },
        propositionsPreparees,
        dossierSuivi: {
          ...suivi,
          prochaineAction: prochaineActionDossier({
            presentations: 0, propositionsPreparees: propositionsPreparees.length,
            candidatsRapproches: rapproches.length,
            suiviStatut: typeof suivi.statut === "string" ? suivi.statut : null,
          }),
          rematchingAt: new Date().toISOString(),
        },
      },
    },
  });
  await prisma.auditLog.create({
    data: {
      actorUserId, actorRole: "OWNER", action: "DOSSIER_REMATCHING_ACCEPTATION",
      targetType: "EXTERNAL_JOB_OPPORTUNITY", targetId: offer.id,
      details: { evaluated: candidates.length + sourcedCandidates.length, matches: rapproches.length, propositionsPreparees: propositionsPreparees.length, contactsCreated: 0 },
    },
  }).catch(() => undefined);
  await createOwnerAlert(
    "MATCHING",
    `Rematching lancé : ${offer.title} — ${offer.companyName || "entreprise à vérifier"}`,
    propositionsPreparees.length
      ? `${propositionsPreparees.length} proposition(s) anonymisée(s) préparée(s) dans le dossier, à valider avant envoi. Aucun contact automatique.`
      : "Aucun candidat rapproché pour l’instant : recherche élargie relancée, Ines continue et vous alerte dès qu’un profil arrive.",
    offer.id,
  ).catch(() => undefined);
  return { evaluated: candidates.length + sourcedCandidates.length, matches: rapproches.length, propositionsPreparees: propositionsPreparees.length };
}

import { matchCandidateToJob as matchUnified, type MatchingCandidate, type MatchingJob } from "./matching/candidate-job";

/**
 * Adaptateur historique de l'espace consultant.
 *
 * Aucune logique de score divergente : le calcul est entièrement délégué au
 * moteur unique et explicable `lib/matching/candidate-job`. Cet adaptateur ne
 * fait que projeter le résultat dans la forme attendue par les vues
 * consultant existantes (score, compétences correspondantes, expérience).
 */
export function matchCandidateToJob(candidate: MatchingCandidate, job: MatchingJob) {
  const result = matchUnified(candidate, job);
  const requiredSkills = result.matchedSkills.length + result.missingSkills.length;
  return {
    ...result,
    skillMatches: result.matchedSkills.length,
    requiredSkills,
    experienceYears: candidate.experienceYears ?? null,
    requiredExperienceYears: job.requiredExperienceYears ?? null,
  };
}

export type { MatchingCandidate, MatchingJob, MatchingResult, CriterionDetail } from "./matching/candidate-job";
export { MATCHING_WEIGHTS, MATCHING_DISPLAY_THRESHOLD } from "./matching/candidate-job";

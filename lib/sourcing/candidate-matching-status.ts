export type SourcedCandidateMatchStatus = "DETECTED" | "MATCHED";

export function getInitialSourcedCandidateMatchStatus(score: number | null): SourcedCandidateMatchStatus {
  return score !== null && score >= 25 ? "MATCHED" : "DETECTED";
}

export function getBestSourcedCandidateMatchScore(matches: readonly { score: number }[]): number | null {
  return matches[0]?.score ?? null;
}

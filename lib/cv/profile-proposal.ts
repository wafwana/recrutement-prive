import type { CvAnalysis } from "./analyzer";

/**
 * Proposition d'intégration au profil issue de l'analyse d'un CV.
 *
 * L'extraction ne modifie jamais le profil directement : elle produit une
 * proposition `PENDING_VALIDATION` que le candidat relit, corrige puis
 * valide ou rejette. Seule la validation explicite du candidat applique les
 * informations au profil (fin de la fusion automatique silencieuse).
 */

export type CvProfileProposalStatus = "PENDING_VALIDATION" | "VALIDATED" | "REJECTED";

export type CvProfileProposal = {
  status: CvProfileProposalStatus;
  createdAt: string;
  decidedAt: string | null;
  headline: string | null;
  summary: string | null;
  skills: string[];
  experienceYears: number | null;
  experiences: CvAnalysis["experiences"];
  education: string[];
  certifications: string[];
  languages: string[];
  location: string | null;
  country: string | null;
  primaryCategoryCode: string | null;
  subCategoryCodes: string[];
  confidenceLevel: CvAnalysis["confidenceLevel"];
  analysisLimits: string | null;
};

export function buildCvProfileProposal(analysis: CvAnalysis, now = new Date()): CvProfileProposal {
  return {
    status: "PENDING_VALIDATION",
    createdAt: now.toISOString(),
    decidedAt: null,
    headline: analysis.headline,
    summary: analysis.summary,
    skills: [...new Set(analysis.skills.map((skill) => skill.trim()).filter(Boolean))].slice(0, 60),
    experienceYears: analysis.experienceYears,
    experiences: analysis.experiences.slice(0, 20),
    education: analysis.education.slice(0, 20),
    certifications: analysis.certifications.slice(0, 20),
    languages: analysis.languages.slice(0, 20),
    location: analysis.location,
    country: analysis.country,
    primaryCategoryCode: analysis.primaryCategoryCode,
    subCategoryCodes: analysis.subCategoryCodes.slice(0, 10),
    confidenceLevel: analysis.confidenceLevel,
    analysisLimits: analysis.analysisLimits,
  };
}

export function parseCvProfileProposal(value: unknown): CvProfileProposal | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const proposal = record.profileProposal;
  if (!proposal || typeof proposal !== "object") return null;
  const p = proposal as Record<string, unknown>;
  if (p.status !== "PENDING_VALIDATION" && p.status !== "VALIDATED" && p.status !== "REJECTED") return null;
  const strings = (input: unknown) =>
    Array.isArray(input) ? input.filter((v): v is string => typeof v === "string") : [];
  return {
    status: p.status,
    createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date(0).toISOString(),
    decidedAt: typeof p.decidedAt === "string" ? p.decidedAt : null,
    headline: typeof p.headline === "string" ? p.headline : null,
    summary: typeof p.summary === "string" ? p.summary : null,
    skills: strings(p.skills),
    experienceYears: typeof p.experienceYears === "number" ? p.experienceYears : null,
    experiences: Array.isArray(p.experiences) ? (p.experiences as CvProfileProposal["experiences"]) : [],
    education: strings(p.education),
    certifications: strings(p.certifications),
    languages: strings(p.languages),
    location: typeof p.location === "string" ? p.location : null,
    country: typeof p.country === "string" ? p.country : null,
    primaryCategoryCode: typeof p.primaryCategoryCode === "string" ? p.primaryCategoryCode : null,
    subCategoryCodes: strings(p.subCategoryCodes),
    confidenceLevel: p.confidenceLevel === "HIGH" || p.confidenceLevel === "MEDIUM" ? p.confidenceLevel : "LOW",
    analysisLimits: typeof p.analysisLimits === "string" ? p.analysisLimits : null,
  };
}

export type CandidateProfileSnapshot = {
  headline: string | null;
  bio: string | null;
  location: string | null;
  country: string | null;
  skills: string[];
  experienceYears: number | null;
};

export type ProposalCorrections = {
  headline?: string | null;
  skills?: string[];
  experienceYears?: number | null;
};

/**
 * Fusion validée par le candidat : les corrections du candidat priment sur
 * l'extraction, les champs déjà remplis du profil ne sont pas écrasés par
 * des valeurs vides, les compétences sont unionnées sans doublon.
 */
export function applyValidatedProposal(
  profile: CandidateProfileSnapshot,
  proposal: CvProfileProposal,
  corrections: ProposalCorrections = {},
): CandidateProfileSnapshot {
  const correctedSkills = corrections.skills?.map((skill) => skill.trim()).filter(Boolean);
  return {
    headline: corrections.headline?.trim() || profile.headline || proposal.headline,
    bio: profile.bio || proposal.summary,
    location: profile.location || proposal.location,
    country: profile.country || proposal.country,
    skills: [...new Set([...profile.skills, ...(correctedSkills ?? proposal.skills)])].slice(0, 80),
    experienceYears: corrections.experienceYears ?? profile.experienceYears ?? proposal.experienceYears,
  };
}

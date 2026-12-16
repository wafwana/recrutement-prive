import { z } from "zod";

export const applicationStatusSchema = z.enum([
  "SUBMITTED",
  "REVIEWING",
  "INTERVIEW",
  "SHORTLISTED",
  "REJECTED",
  "HIRED",
]);

export const jobStatusSchema = z.enum(["DRAFT", "OPEN", "PAUSED", "CLOSED", "ARCHIVED"]);

export const candidateProfileSchema = z.object({
  headline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  phonePrefix: z.string().trim().regex(/^\+\d{1,4}$/).optional(),
  phone: z.string().trim().max(40).optional(),
  skills: z.union([z.array(z.string().trim().min(1).max(80)), z.string().trim().max(1500)]).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).nullable().optional(),
  preferences: z.union([z.array(z.string().trim().min(1).max(80)), z.string().trim().max(1000)]).optional(),
  primaryCategoryCode: z.string().trim().nullable().optional(),
  subCategoryCodes: z.union([z.array(z.string().trim()), z.string().trim()]).nullable().optional(),
});

export type ApplicationStatusValue = z.infer<typeof applicationStatusSchema>;
export type JobStatusValue = z.infer<typeof jobStatusSchema>;

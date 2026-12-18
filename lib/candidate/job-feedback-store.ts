import { prisma } from "@/lib/prisma";
import type { DismissedOffer, JobFeedbackStore } from "./job-search";

/**
 * Persistance du feedback matching candidat via le mécanisme clé-valeur
 * existant `SystemSetting` (même principe que les préférences/anti-spam de
 * lib/notifications/service.ts) : aucune migration, aucune nouvelle table.
 * Une clé par candidat, dérivée uniquement du userId de session côté serveur.
 */
const feedbackKey = (userId: string) => `candidate:job-feedback:${userId}`;

export const systemSettingJobFeedbackStore: JobFeedbackStore = {
  async read(userId: string): Promise<unknown> {
    try {
      const record = await prisma.systemSetting.findUnique({
        where: { key: feedbackKey(userId) },
        select: { value: true },
      });
      return record?.value ?? null;
    } catch {
      return null;
    }
  },
  async write(userId: string, dismissed: DismissedOffer[]): Promise<void> {
    const value = { dismissed } as never;
    await prisma.systemSetting.upsert({
      where: { key: feedbackKey(userId) },
      create: { key: feedbackKey(userId), value },
      update: { value },
    });
  },
};

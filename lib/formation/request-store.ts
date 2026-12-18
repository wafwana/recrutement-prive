import { prisma } from "@/lib/prisma";

// Stockage sans migration, même pattern que le feedback candidat (lot A) :
// un enregistrement SystemSetting versionné. Une migration dédiée pourra
// remplacer ce stockage lorsque le modèle formateur/sessions sera arbitré.
export const TRAINING_STORE_KEY = "pole3:training-requests:v1";
export type TrainingRecord = {
  id: string;
  kind: "ENTREPRISE" | "FORMATEUR";
  userId: string;
  companyId: string | null;
  status: string;
  payload: Record<string, unknown>;
  history: { status: string; actorUserId: string; at: string }[];
  createdAt: string;
  updatedAt: string;
};
export async function listTrainingRecords(): Promise<TrainingRecord[]> {
  const row = await prisma.systemSetting.findUnique({ where: { key: TRAINING_STORE_KEY }, select: { value: true } });
  if (!row || !Array.isArray(row.value)) return [];
  return row.value as unknown as TrainingRecord[];
}
export async function saveTrainingRecords(records: TrainingRecord[]): Promise<void> {
  const value = records.slice(0, 2000) as unknown as object;
  await prisma.systemSetting.upsert({
    where: { key: TRAINING_STORE_KEY },
    update: { value },
    create: { key: TRAINING_STORE_KEY, value },
  });
}

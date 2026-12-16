import { prisma } from "@/lib/prisma";
import { validateTaxonomyCodeSelection } from "./rp-taxonomy";

/**
 * Résolution serveur codes taxonomiques -> lignes JobCategory.
 * Les identifiants de base de données ne quittent jamais le serveur :
 * les formulaires et API échangent des codes, la persistance interne
 * continue d'utiliser les clés étrangères existantes (aucune migration).
 */
export type ResolvedTaxonomySelection = {
  primaryCategoryId: string | null;
  subCategoryIds: string[];
};

export async function resolveTaxonomyCodes(
  sectorCode: string | null | undefined,
  subcategoryCodes: readonly string[] = [],
): Promise<{ ok: true; value: ResolvedTaxonomySelection } | { ok: false; error: string }> {
  const validation = validateTaxonomyCodeSelection(sectorCode, subcategoryCodes);
  if (!validation.ok) return validation;
  if (!sectorCode) return { ok: true, value: { primaryCategoryId: null, subCategoryIds: [] } };

  const parent = await prisma.jobCategory.findUnique({
    where: { code: sectorCode },
    select: { id: true, isActive: true, parentId: true },
  });
  if (!parent || !parent.isActive || parent.parentId !== null) {
    return { ok: false, error: "La catégorie métier sélectionnée est invalide ou inactive." };
  }
  if (subcategoryCodes.length === 0) {
    return { ok: true, value: { primaryCategoryId: parent.id, subCategoryIds: [] } };
  }
  const subs = await prisma.jobCategory.findMany({
    where: { code: { in: [...subcategoryCodes] }, isActive: true, parentId: parent.id },
    select: { id: true, code: true },
  });
  if (subs.length !== subcategoryCodes.length) {
    return { ok: false, error: "Une ou plusieurs sous-catégories sélectionnées sont invalides." };
  }
  const byCode = new Map(subs.map((sub) => [sub.code, sub.id]));
  return {
    ok: true,
    value: {
      primaryCategoryId: parent.id,
      subCategoryIds: subcategoryCodes.map((code) => byCode.get(code)!),
    },
  };
}

/** Codes d'une sélection déjà persistée (IDs internes -> codes publics). */
export async function taxonomyCodesForIds(ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await prisma.jobCategory.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, code: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row.code]));
  return ids.map((id) => byId.get(id)).filter((code): code is string => Boolean(code));
}

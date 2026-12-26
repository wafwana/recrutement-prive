export type TaxonomyPairRow = { id: string; code: string; parentId: string | null };

export type NormalizedTaxonomyPair = {
  categoryCode: string | null;
  subCategoryCode: string | null;
  categoryId: string | null;
  subCategoryId: string | null;
  corrected: boolean;
};

/**
 * Une paire catégorie/sous-catégorie doit toujours être cohérente :
 * la sous-catégorie (la plus précise) détermine sa catégorie parente.
 * Ex. OPERATIONS (sous SERVICES) + SUPPLY_CHAIN (sous LOGISTIQUE)
 * devient LOGISTIQUE / SUPPLY_CHAIN, au lieu de bloquer l'acceptation.
 */
export function normalizeTaxonomyPair(
  rows: TaxonomyPairRow[],
  categoryCode: string | null | undefined,
  subCategoryCode: string | null | undefined,
): NormalizedTaxonomyPair {
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const category = categoryCode ? byCode.get(categoryCode) : undefined;
  const subCategory = subCategoryCode ? byCode.get(subCategoryCode) : undefined;

  let resolvedCategory: TaxonomyPairRow | undefined;
  let resolvedSub: TaxonomyPairRow | undefined;

  if (subCategory?.parentId) {
    resolvedSub = subCategory;
    resolvedCategory = byId.get(subCategory.parentId);
  } else if (category?.parentId) {
    resolvedSub = category;
    resolvedCategory = byId.get(category.parentId);
  } else if (category) {
    resolvedCategory = category;
  } else if (subCategory) {
    resolvedCategory = subCategory;
  }

  const result = {
    categoryCode: resolvedCategory?.code ?? null,
    subCategoryCode: resolvedSub?.code ?? null,
    categoryId: resolvedCategory?.id ?? null,
    subCategoryId: resolvedSub?.id ?? null,
  };
  return {
    ...result,
    corrected:
      result.categoryCode !== (categoryCode ?? null) ||
      result.subCategoryCode !== (subCategoryCode ?? null),
  };
}

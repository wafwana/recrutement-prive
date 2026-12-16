/**
 * Résolution des identifiants de sous-catégories stockés sur le profil
 * candidat (`subCategoryIds`, identifiants de base) en codes taxonomie,
 * seule forme comprise par le moteur de matching. Un identifiant inconnu
 * est écarté plutôt que transmis tel quel, ce qui produisait silencieusement
 * une absence de correspondance de catégorie.
 */
export function resolveSubCategoryCodes(
  subCategoryIds: unknown,
  categories: Array<{ id: string; code: string }>,
): string[] {
  if (!Array.isArray(subCategoryIds)) return [];
  const codeById = new Map(categories.map((category) => [category.id, category.code]));
  return subCategoryIds
    .filter((value): value is string => typeof value === "string")
    .map((id) => codeById.get(id))
    .filter((code): code is string => Boolean(code));
}

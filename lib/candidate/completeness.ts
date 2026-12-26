// Complétude espace candidat (règles OWNER 26/12/2026) :
// CV obligatoire, attestation de formation obligatoire, diplôme scolaire
// NON obligatoire (beaucoup ne l'ont plus). Niveau d'études + domaine
// obligatoires, vérifiés avec le CV, incohérence signalée sans bloquer.
export const REQUIRED_DOCS = [
  { docType: "CV", label: "CV" },
  { docType: "ATTESTATION", label: "attestation de formation" },
] as const;
export const OPTIONAL_DOCS = [{ docType: "DIPLOME", label: "diplôme scolaire (non obligatoire)" }] as const;

export function candidateCompleteness(docTypes: string[]) {
  const present = new Set(docTypes);
  const missing = REQUIRED_DOCS.filter((d) => !present.has(d.docType));
  return { complete: missing.length === 0, missing };
}

export function educationFromPreferences(preferences: unknown): { level: string; field: string } {
  const p = (preferences ?? {}) as { educationLevel?: unknown; educationField?: unknown };
  return {
    level: typeof p.educationLevel === "string" ? p.educationLevel : "",
    field: typeof p.educationField === "string" ? p.educationField : "",
  };
}

// Cohérence domaine déclaré / texte CV : signal seulement, jamais blocage.
export function educationFieldInCv(field: string, cvText: string | null): boolean | null {
  if (!field.trim() || !cvText) return null;
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const tokens = norm(field).split(/[^a-z0-9]+/).filter((t) => t.length >= 4);
  if (tokens.length === 0) return null;
  const text = norm(cvText);
  return tokens.some((t) => text.includes(t));
}

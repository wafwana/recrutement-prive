export type CandidateGeographyPreferences = {
  destinations: string[];
  workModes: Array<"ONSITE" | "HYBRID" | "REMOTE">;
  mobility: Array<"LOCAL" | "NATIONAL" | "INTERNATIONAL" | "RELOCATION">;
  travel: boolean;
  radiusKm: number | null;
  maxTravelMinutes: number | null;
  relocation: "NO" | "MAYBE" | "YES" | "INTERNATIONAL";
};

const PREFIX = "__RP_GEO__:";
const MAX_DESTINATIONS = 20;
const normalizeList = (value: unknown, allowed?: readonly string[]) =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => item && (!allowed || allowed.includes(item))))].slice(0, MAX_DESTINATIONS)
    : [];

export function parseCandidateGeographyPreferences(value: unknown): CandidateGeographyPreferences {
  const marker = Array.isArray(value) ? value.find((item) => typeof item === "string" && item.startsWith(PREFIX)) : null;
  if (typeof marker !== "string") return { destinations: [], workModes: [], mobility: [], travel: false, radiusKm: null, maxTravelMinutes: null, relocation: "NO" };
  try {
    const parsed = JSON.parse(marker.slice(PREFIX.length)) as Record<string, unknown>;
    return {
      destinations: normalizeList(parsed.destinations),
      workModes: normalizeList(parsed.workModes, ["ONSITE", "HYBRID", "REMOTE"]) as CandidateGeographyPreferences["workModes"],
      mobility: normalizeList(parsed.mobility, ["LOCAL", "NATIONAL", "INTERNATIONAL", "RELOCATION"]) as CandidateGeographyPreferences["mobility"],
      travel: parsed.travel === true,
      radiusKm: typeof parsed.radiusKm === "number" && Number.isInteger(parsed.radiusKm) && parsed.radiusKm >= 1 && parsed.radiusKm <= 500 ? parsed.radiusKm : null,
      maxTravelMinutes: typeof parsed.maxTravelMinutes === "number" && Number.isInteger(parsed.maxTravelMinutes) && parsed.maxTravelMinutes >= 5 && parsed.maxTravelMinutes <= 240 ? parsed.maxTravelMinutes : null,
      relocation: parsed.relocation === "MAYBE" || parsed.relocation === "YES" || parsed.relocation === "INTERNATIONAL" ? parsed.relocation : "NO",
    };
  } catch {
    return { destinations: [], workModes: [], mobility: [], travel: false, radiusKm: null, maxTravelMinutes: null, relocation: "NO" };
  }
}

export function mergeCandidatePreferences(keywords: string[], geography: CandidateGeographyPreferences): string[] {
  const cleanKeywords = keywords.map((item) => item.trim()).filter(Boolean).slice(0, 40);
  return [...cleanKeywords, `${PREFIX}${JSON.stringify({
    destinations: normalizeList(geography.destinations),
    workModes: normalizeList(geography.workModes, ["ONSITE", "HYBRID", "REMOTE"]),
    mobility: normalizeList(geography.mobility, ["LOCAL", "NATIONAL", "INTERNATIONAL", "RELOCATION"]),
    travel: geography.travel === true,
    radiusKm: geography.radiusKm ?? null,
    maxTravelMinutes: geography.maxTravelMinutes ?? null,
    relocation: geography.relocation,
  })}`];
}

export function candidateMatchesJobGeography(
  preferences: CandidateGeographyPreferences,
  jobLocation: string | null | undefined,
  jobWorkMode?: string | null,
): boolean | null {
  const hasCriteria = preferences.destinations.length > 0 || preferences.workModes.length > 0 || preferences.mobility.length > 0;
  if (!hasCriteria) return null;
  const location = (jobLocation ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const destinationMatch = preferences.destinations.some((destination) => {
    const normalized = destination.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return location.includes(normalized) || normalized.includes(location) && location.length > 2;
  });
  const remoteMatch = preferences.workModes.includes("REMOTE") && /remote|teletravail|à distance/i.test(jobWorkMode ?? jobLocation ?? "");
  if (remoteMatch || destinationMatch) return true;
  if (preferences.destinations.length === 0 || preferences.mobility.includes("INTERNATIONAL") || preferences.mobility.includes("NATIONAL") || preferences.mobility.includes("RELOCATION") || preferences.travel) return null;
  return false;
}

export type GlobalJobItem = {
  externalId: string; source: string; sourceUrl?: string; title: string; companyName?: string;
  country?: string; city?: string; categoryCode?: string; subCategoryCode?: string;
  skills?: string[]; experienceYears?: number; language?: string; salary?: string;
  publishedAt?: string; closingAt?: string; description?: string; raw?: unknown;
  /** Provenance kind of the feed this offer came from (see describeJobSource). */
  sourceKind?: string;
};

export type GlobalCandidateItem = {
  externalId: string; source: string; sourceProfileUrl?: string; name?: string; headline?: string;
  location?: string; country?: string; skills?: string[]; experienceYears?: number; raw?: unknown;
};

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

const identifier = (value: unknown): string | undefined => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  return undefined;
};

const number = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
  return undefined;
};

const skills = (value: unknown): string[] | undefined => {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean);
  if (typeof value === "string") return value.split(/[,;|\n]/).map((v) => v.trim()).filter(Boolean);
  return undefined;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function nestedText(value: unknown, ...keys: string[]): string | undefined {
  let current: unknown = value;
  for (const key of keys) {
    const record = asRecord(current);
    if (!record) return undefined;
    current = record[key];
  }
  return text(current);
}

function parseLocation(location: string | undefined): { city?: string; country?: string } {
  if (!location) return {};
  const parts = location.split(",").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return {};
  const cleanCity = (value: string) => value.replace(/^\d{2,5}\s*-\s*/, "").replace(/\s*\(\d{2,5}\)\s*$/, "").trim() || undefined;
  const last = parts[parts.length - 1];
  if (parts.length > 1 && isKnownCountry(last)) {
    return { city: cleanCity(parts.slice(0, -1).join(", ")), country: normalizeCountry(last) ?? undefined };
  }
  if (parts.length === 1 && isKnownCountry(last)) return { country: normalizeCountry(last) ?? undefined };
  return { city: cleanCity(parts.join(", ")) };
}

function parseExperienceYears(value: unknown): number | undefined {
  const direct = number(value);
  if (direct !== undefined) return direct;
  const label = text(value);
  const match = label?.match(/(\d+)\s*(?:ans|années|years?)/i);
  return match ? Number(match[1]) : undefined;
}

function parsePublishedAt(value: unknown): string | undefined {
  const direct = text(value);
  if (direct) return direct;
  // Arbeitnow publishes created_at as epoch seconds.
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value > 1e12 ? value : value * 1000;
    const date = new Date(ms);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return undefined;
}

function stableExternalId(source: string, title: string, companyName?: string, sourceUrl?: string): string {
  const fingerprint = [title, companyName ?? "", sourceUrl ?? ""].join("|").toLowerCase();
  return `${source}:sha256:${createHash("sha256").update(fingerprint).digest("hex").slice(0, 32)}`;
}

function normalizeJob(value: unknown, source: string, index: number): GlobalJobItem | null {
  const r = asRecord(value);
  if (!r) return null;
  // Generic feeds use title/company; France Travail uses intitule/entreprise.nom.
  const title = text(r.title ?? r.name ?? r.intitule);
  if (!title) return null;
  const companyName = text(r.companyName ?? r.company ?? r.employer ?? r.company_name) ?? nestedText(r, "entreprise", "nom");
  const sourceUrl = text(r.sourceUrl ?? r.url ?? r.link) ?? nestedText(r, "origineOffre", "urlOrigine");
  const location = parseLocation(
    text(r.location) ?? nestedText(r, "lieuTravail", "libelle") ?? text(r.lieu),
  );
  const explicitCountry = text(r.country ?? r.pays);
  const isFranceTravailItem = typeof r.intitule === "string";
  const country = normalizeCountry(explicitCountry) ?? location.country ?? (isFranceTravailItem ? "France" : undefined);
  const competences = Array.isArray(r.competences)
    ? r.competences.flatMap((entry) => {
        const label = nestedText(entry, "libelle") ?? text(entry);
        return label ? [label] : [];
      })
    : undefined;
  return {
    externalId: identifier(r.externalId ?? r.id ?? r.guid ?? r.slug) ?? stableExternalId(source, title, companyName, sourceUrl),
    source, sourceUrl, title,
    companyName,
    country: country ?? undefined,
    city: text(r.city ?? r.ville) ?? location.city,
    categoryCode: text(r.categoryCode ?? r.category),
    subCategoryCode: text(r.subCategoryCode ?? r.subCategory),
    skills: skills(r.skills ?? r.requiredSkills ?? r.tags) ?? (competences?.length ? competences : undefined),
    experienceYears: parseExperienceYears(r.experienceYears ?? r.requiredExperienceYears ?? r.experienceLibelle),
    language: text(r.language) ?? (isFranceTravailItem ? "fr" : undefined),
    salary: text(r.salary) ?? nestedText(r, "salaire", "libelle"),
    publishedAt: parsePublishedAt(r.publishedAt ?? r.published ?? r.datePublished ?? r.dateCreation ?? r.createdAt ?? r.created_at),
    closingAt: text(r.closingAt ?? r.deadline ?? r.dateClosing),
    description: text(r.description ?? r.summary),
    raw: value,
    sourceKind: describeJobSource(source).kind,
  };
  void index;
}

/** Deduplicate a fetched batch by source identity, canonical URL and content fingerprint. */
export function dedupeGlobalJobs(items: GlobalJobItem[]): { items: GlobalJobItem[]; duplicates: number } {
  const seen = new Set<string>();
  const kept: GlobalJobItem[] = [];
  let duplicates = 0;
  const norm = (value?: string) => (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  for (const item of items) {
    const keys = [
      `id:${item.source}|${item.externalId}`,
      ...(item.sourceUrl ? [`url:${item.sourceUrl.trim().toLowerCase()}`] : []),
      `fp:${norm(item.title)}|${norm(item.companyName)}|${norm(item.city)}`,
    ];
    if (keys.some((key) => seen.has(key))) { duplicates++; continue; }
    keys.forEach((key) => seen.add(key));
    kept.push(item);
  }
  return { items: kept, duplicates };
}

export type JobSourceDescriptor = { kind: string; label: string; defaultCountry?: string };

/**
 * Provenance registry for known job feeds. Unknown configured feeds stay
 * generic: no country is invented for them.
 */
export function describeJobSource(sourceUrl: string): JobSourceDescriptor {
  let host = "";
  try { host = new URL(sourceUrl).hostname.toLowerCase(); } catch { /* generic */ }
  if (host.includes("francetravail")) return { kind: "FRANCE_TRAVAIL", label: "France Travail (API officielle, identifiants requis)", defaultCountry: "France" };
  if (host.endsWith("arbeitnow.co.uk")) return { kind: "ARBEITNOW_UK", label: "Arbeitnow Royaume-Uni", defaultCountry: "Royaume-Uni" };
  if (host.endsWith("arbeitnow.com")) return { kind: "ARBEITNOW_DE", label: "Arbeitnow Allemagne", defaultCountry: "Allemagne" };
  if (host.endsWith(".fr")) return { kind: "FLUX_FR_CONFIGURE", label: "Flux français configuré par l'OWNER", defaultCountry: "France" };
  return { kind: "FLUX_CONFIGURE", label: "Flux configuré par l'OWNER" };
}

function normalizeCandidate(value: unknown, source: string, index: number): GlobalCandidateItem | null {
  const r = asRecord(value);
  if (!r || r.type === "Organization") return null;
  return {
    externalId: identifier(r.externalId ?? r.id ?? r.profileId ?? r.user_id) ?? source + ":" + index,
    source,
    sourceProfileUrl: text(r.sourceProfileUrl ?? r.profileUrl ?? r.html_url ?? r.link ?? r.url),
    name: text(r.name ?? r.login ?? r.display_name),
    headline: text(r.headline ?? r.title ?? r.bio ?? r.about_me),
    location: text(r.location),
    country: text(r.country),
    skills: skills(r.skills ?? r.tags),
    experienceYears: number(r.experienceYears),
    raw: value,
  };
}

function parseXmlItems(xml: string, source: string): GlobalJobItem[] {
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  return blocks.flatMap((block, index) => {
    const pick = (tag: string) => {
      const m = block.match(new RegExp(`<${tag}(?:[^>]*)>([\\s\\S]*?)<\\/${tag}>`, "i"));
      return m?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").trim();
    };
    const link = block.match(/<link(?:[^>]*href=["']([^"']+)["'][^>]*)\/?\s*>/i)?.[1] ?? pick("link");
    return normalizeJob({ id: pick("guid") ?? pick("id"), title: pick("title"), description: pick("description") ?? pick("summary"), url: link, publishedAt: pick("pubDate") ?? pick("published") }, source, index);
  }).filter((item): item is GlobalJobItem => Boolean(item));
}

/** Parse un corps de flux (JSON générique, France Travail `resultats`, RSS/Atom). */
export function parseGlobalJobsPayload(body: string, contentType: string, sourceUrl: string): GlobalJobItem[] {
  if (contentType.includes("json") || /^[\s]*[\[{]/.test(body)) {
    const parsed = JSON.parse(body) as unknown;
    const root = asRecord(parsed);
    const items = Array.isArray(parsed) ? parsed : (root?.items ?? root?.jobs ?? root?.data ?? root?.resultats ?? []);
    return Array.isArray(items) ? items.map((item, i) => normalizeJob(item, sourceUrl, i)).filter((x): x is GlobalJobItem => Boolean(x)) : [];
  }
  return parseXmlItems(body, sourceUrl);
}

export async function fetchGlobalJobs(sourceUrl: string, requester?: PinnedSourceRequester, extraHeaders?: Record<string, string>): Promise<GlobalJobItem[]> {
  const response = await fetchSafeSource(sourceUrl, { headers: { accept: "application/json, application/rss+xml, application/atom+xml, text/xml", ...extraHeaders }, cache: "no-store" }, requester);
  if (!response.ok) throw new Error(`Source jobs inaccessible: HTTP ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  const body = await response.text();
  return parseGlobalJobsPayload(body, contentType, sourceUrl);
}

export function shouldFallbackToInternalCandidatePool(results: Array<{ error?: string }>): boolean {
  return results.length > 0 && results.every((result) => Boolean(result.error));
}

export async function fetchGlobalCandidates(sourceUrl: string, requester?: PinnedSourceRequester): Promise<GlobalCandidateItem[]> {
  const response = await fetchSafeSource(sourceUrl, { headers: { accept: "application/json", "user-agent": "RecrutementPriveSourcing/1.0 (https://www.recrutement-prive.com)", "x-github-api-version": "2022-11-28" }, cache: "no-store" }, requester);
  if (!response.ok) throw new Error(`Source candidates inaccessible: HTTP ${response.status}`);
  const parsed = JSON.parse(await response.text()) as unknown;
  const root = asRecord(parsed);
  const items = Array.isArray(parsed) ? parsed : (root?.items ?? root?.candidates ?? []);
  return Array.isArray(items) ? items.map((item, i) => normalizeCandidate(item, sourceUrl, i)).filter((x): x is GlobalCandidateItem => Boolean(x)) : [];
}

const DEFAULT_FREE_JOB_SOURCES = [
  "https://www.arbeitnow.com/api/job-board-api",
  "https://www.arbeitnow.co.uk/api/job-board-api",
] as const;

// Aucun profil public non consentant par défaut (GitHub / Stack Overflow retirés) :
// sans source externe explicitement configurée par l'OWNER, le sourcing candidat
// retombe sur la CVthèque interne. Une source externe configurée ne produit que
// des signaux non contactables, sans consentement, à rétention limitée (voir ingest).
const DEFAULT_FREE_CANDIDATE_SOURCES: readonly string[] = [];

import { prisma } from "@/lib/prisma";
import { request as httpsRequest } from "node:https";
import { createHash } from "node:crypto";
import { assertPublicDnsHost, isSafeHttpsUrl } from "@/lib/security/ssrf";
import { isKnownCountry, normalizeCountry } from "@/lib/offers/country";

async function requestPinnedHttps(url: URL, init: RequestInit, address: string, family: number): Promise<Response> {
  return new Promise((resolve, reject) => {
    const headers = new Headers(init.headers);
    const request = httpsRequest(url, {
      method: init.method ?? "GET",
      headers: Object.fromEntries(headers.entries()),
      servername: url.hostname,
      lookup: (_hostname, options, callback) => {
        if (options && typeof options === "object" && "all" in options && options.all) {
          callback(null, [{ address, family }]);
        } else {
          callback(null, address, family);
        }
      },
    }, (incoming) => {
      const chunks: Buffer[] = [];
      incoming.on("data", (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
      incoming.on("end", () => {
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          if (Array.isArray(value)) value.forEach((entry) => responseHeaders.append(name, entry));
          else if (typeof value === "string") responseHeaders.set(name, value);
        }
        resolve(new Response(Buffer.concat(chunks), { status: incoming.statusCode ?? 502, statusText: incoming.statusMessage, headers: responseHeaders }));
      });
    });
    request.setTimeout(15000, () => request.destroy(new Error("Source request timed out.")));
    request.on("error", reject);
    if (typeof init.body === "string" && init.body) request.write(init.body);
    request.end();
  });
}

type PinnedSourceRequester = (url: URL, init: RequestInit, address: string, family: number) => Promise<Response>;

async function fetchSafeSource(input: string, init: RequestInit, requester: PinnedSourceRequester = requestPinnedHttps): Promise<Response> {
  let current = input;
  for (let redirects = 0; redirects <= 5; redirects++) {
    const checked = isSafeHttpsUrl(current);
    if (!checked.safe || !checked.url) throw new Error(`Source URL rejected: ${checked.reason ?? "invalid URL"}`);
    const url = new URL(checked.url);
    const resolved = await assertPublicDnsHost(url.hostname);
    const response = await requester(url, init, resolved.address, resolved.family);
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    if (!location) return response;
    if (redirects === 5) throw new Error("Source redirect limit exceeded.");
    current = new URL(location, checked.url).toString();
  }
  throw new Error("Source redirect limit exceeded.");
}


/**
 * France Travail — API officielle "Offres d'emploi v2".
 * Aucun accès sans clé n'existe : l'activation exige des identifiants OAuth2
 * (client_credentials) obtenus par l'OWNER sur francetravail.io et fournis
 * uniquement via l'environnement serveur. Sans identifiants, le connecteur
 * est inactif ; aucun scraping n'est effectué.
 */
export function isFranceTravailConfigured(): boolean {
  return Boolean(process.env.FRANCE_TRAVAIL_CLIENT_ID?.trim() && process.env.FRANCE_TRAVAIL_CLIENT_SECRET?.trim());
}

export const FRANCE_TRAVAIL_SOURCE_LABEL = "france-travail:offres-emploi-v2";

export async function fetchFranceTravailJobs(requester?: PinnedSourceRequester): Promise<GlobalJobItem[] | null> {
  const clientId = process.env.FRANCE_TRAVAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.FRANCE_TRAVAIL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const tokenUrl = process.env.FRANCE_TRAVAIL_TOKEN_URL?.trim()
    || "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=/partenaire";
  const searchUrl = process.env.FRANCE_TRAVAIL_SEARCH_URL?.trim()
    || "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search?range=0-49";
  const tokenResponse = await fetchSafeSource(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      scope: "api_offresdemploiv2 o2dsoffre",
    }).toString(),
    cache: "no-store",
  }, requester);
  if (!tokenResponse.ok) throw new Error(`France Travail token inaccessible: HTTP ${tokenResponse.status}`);
  const tokenBody = await tokenResponse.json() as { access_token?: unknown };
  const accessToken = text(tokenBody.access_token);
  if (!accessToken) throw new Error("France Travail token manquant dans la réponse.");
  const items = await fetchGlobalJobs(searchUrl, requester, { authorization: `Bearer ${accessToken}` });
  return items.map((item) => ({
    ...item,
    source: FRANCE_TRAVAIL_SOURCE_LABEL,
    sourceKind: "FRANCE_TRAVAIL",
    country: item.country ?? "France",
    language: item.language ?? "fr",
  }));
}

function parseEnvironmentSources(envName: string): string[] | null {
  const raw = process.env[envName];
  if (!raw?.trim()) return null;
  try {
    const parsed = raw.trim().startsWith("[")
      ? JSON.parse(raw) as unknown
      : raw.split(/[,;\n]/);
    const configured = Array.isArray(parsed)
      ? parsed
          .map((value) => (typeof value === "string" ? value.trim() : ""))
          .filter((value): value is string => Boolean(value) && value.toLowerCase().startsWith("https://"))
      : [];
    return configured.length > 0 ? configured : null;
  } catch {
    return null;
  }
}

function defaultSources(envName: string): string[] {
  if (envName === "RP_GLOBAL_JOB_SOURCES") return [...DEFAULT_FREE_JOB_SOURCES];
  if (envName === "RP_GLOBAL_CANDIDATE_SOURCES") return [...DEFAULT_FREE_CANDIDATE_SOURCES];
  return [];
}

/** True only when valid sources are explicitly pinned in the server environment. */
export function hasExplicitConfiguredSources(envName: string): boolean {
  return parseEnvironmentSources(envName) !== null;
}

/** Return environment sources or the existing free-source fallback. */
export function configuredSources(envName: string): string[] {
  return parseEnvironmentSources(envName) ?? defaultSources(envName);
}

/**
 * Resolve effective sources in this order:
 * explicit server environment > persisted candidate configuration > free-source defaults.
 * An existing empty database list is intentional and disables external candidate sources.
 */
export async function getConfiguredSourcesAsync(envName: string): Promise<string[]> {
  const envSources = parseEnvironmentSources(envName);
  if (envSources) return envSources;

  const settingKey =
    envName === "RP_GLOBAL_CANDIDATE_SOURCES" ? "sourcing:candidate_sources" :
    envName === "RP_GLOBAL_JOB_SOURCES" ? "sourcing:job_sources" :
    null;

  if (settingKey && process.env.DATABASE_URL) {
    try {
      const record = await prisma.systemSetting.findUnique({
        where: { key: settingKey },
        select: { value: true },
      });
      if (record) {
        if (!Array.isArray(record.value)) return [];
        const safeSources = record.value.flatMap((value) => {
          if (typeof value !== "string") return [];
          const checked = isSafeHttpsUrl(value);
          return checked.safe && checked.url ? [checked.url] : [];
        });
        return [...new Set(safeSources)];
      }
    } catch (err) {
      console.warn(`[getConfiguredSourcesAsync] Failed to fetch ${settingKey}:`, err instanceof Error ? err.name : "UnknownError");
    }
  }

  return defaultSources(envName);
}

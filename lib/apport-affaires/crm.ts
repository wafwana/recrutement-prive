import { NETWORK_KINDS, SOURCE_TYPES, normalizeCompanyName, normalizeSiren } from "./business";

// Pôle 4 écosystème : CRM relances/tâches, diagnostic entreprise outillé,
// sourcing commercial par import gouverné, assistant conversationnel local.
// Passerelles sur le socle Pôle 1 (notifications, taxonomie, géographie),
// aucune donnée mélangée, aucune coordonnée inventée, aucun envoi automatique.

export const DIAGNOSTIC_STEPS = [
  { code: "DIAGNOSTIC_INITIAL", label: "Diagnostic initial" },
  { code: "COLLECTE", label: "Collecte des informations" },
  { code: "ACTIVITE", label: "Analyse de l'activité" },
  { code: "COUTS_MARGES_STOCKS", label: "Analyse coûts, marges et stocks" },
  { code: "DIFFICULTES", label: "Identification des difficultés" },
  { code: "RECOMMANDATIONS", label: "Recommandations" },
  { code: "SOLUTIONS", label: "Recherche de solutions" },
  { code: "PARTENAIRES", label: "Mobilisation des partenaires" },
  { code: "PILOTAGE", label: "Pilotage des actions" },
  { code: "MESURE", label: "Mesure des résultats" },
] as const;
export type DiagnosticStepCode = (typeof DIAGNOSTIC_STEPS)[number]["code"];
export type DiagnosticState = {
  steps: Record<string, { done: boolean; basis: string; note: string }>;
  updatedAt: string;
};
const BASES = ["CONSTATE", "DECLARE", "ESTIME", "OBJECTIF"];

export function parseDiagnosticState(value: unknown): DiagnosticState {
  const steps: DiagnosticState["steps"] = {};
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const rawSteps = (raw.steps && typeof raw.steps === "object" ? raw.steps : {}) as Record<string, unknown>;
  for (const step of DIAGNOSTIC_STEPS) {
    const item = (rawSteps[step.code] && typeof rawSteps[step.code] === "object"
      ? rawSteps[step.code] : {}) as Record<string, unknown>;
    steps[step.code] = {
      done: item.done === true,
      basis: typeof item.basis === "string" && BASES.includes(item.basis) ? item.basis : "DECLARE",
      note: typeof item.note === "string" ? item.note.trim().slice(0, 1000) : "",
    };
  }
  return { steps, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date(0).toISOString() };
}
export function diagnosticProgress(state: DiagnosticState): {
  done: number; total: number; percent: number; nextStep: string | null;
} {
  const done = DIAGNOSTIC_STEPS.filter((s) => state.steps[s.code]?.done).length;
  const next = DIAGNOSTIC_STEPS.find((s) => !state.steps[s.code]?.done);
  return { done, total: DIAGNOSTIC_STEPS.length, percent: Math.round((done / DIAGNOSTIC_STEPS.length) * 100), nextStep: next?.label ?? null };
}

export type AgendaItem = {
  id: string; opportunityId: string; reference: string; title: string;
  kind: string; dueAt: string | null; bucket: "EN_RETARD" | "AUJOURD_HUI" | "CETTE_SEMAINE" | "PLUS_TARD" | "SANS_ECHEANCE";
  daysLate: number;
};
export function buildAgenda(
  exchanges: { id: string; opportunityId: string; kind: string; title: string; status: string; dueAt?: Date | string | null }[],
  references: Map<string, string>,
  now = new Date(),
): AgendaItem[] {
  const startToday = new Date(now); startToday.setHours(0, 0, 0, 0);
  const endToday = new Date(startToday); endToday.setDate(endToday.getDate() + 1);
  const endWeek = new Date(startToday); endWeek.setDate(endWeek.getDate() + 7);
  return exchanges
    .filter((e) => e.status === "A_FAIRE")
    .map((e) => {
      const due = e.dueAt ? new Date(e.dueAt) : null;
      const bucket: AgendaItem["bucket"] = !due || Number.isNaN(due.getTime()) ? "SANS_ECHEANCE"
        : due < startToday ? "EN_RETARD" : due < endToday ? "AUJOURD_HUI"
        : due < endWeek ? "CETTE_SEMAINE" : "PLUS_TARD";
      return {
        id: e.id, opportunityId: e.opportunityId,
        reference: references.get(e.opportunityId) ?? "—",
        title: e.title, kind: e.kind,
        dueAt: due && !Number.isNaN(due.getTime()) ? due.toISOString() : null,
        bucket,
        daysLate: bucket === "EN_RETARD" && due ? Math.max(1, Math.round((startToday.getTime() - new Date(due).setHours(0,0,0,0)) / 86400000)) : 0,
      };
    })
    .sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"));
}

// Sourcing commercial gouverné : import de lignes fournies par l'OWNER
// (fichier/CRM/partenaire), provenance obligatoire par lot, statut
// NON_VERIFIE par défaut, coordonnées conservées uniquement si fournies.
export type SourcingRow = {
  name: string; kind: string; sector: string | null; country: string | null;
  city: string | null; website: string | null; siren: string | null; sizeBand: string | null;
};
export function parseSourcingRows(body: Record<string, unknown> | null): {
  rows: SourcingRow[]; sourceType: string; sourceRef: string; rejected: number;
} | null {
  if (!body) return null;
  const sourceType = typeof body.sourceType === "string" && (SOURCE_TYPES as readonly string[]).includes(body.sourceType)
    ? body.sourceType : "SOURCING";
  const sourceRef = typeof body.sourceRef === "string" ? body.sourceRef.trim().slice(0, 500) : "";
  if (!sourceRef) return null; // provenance obligatoire, jamais inventée
  let rawRows: unknown[] = [];
  if (Array.isArray(body.rows)) rawRows = body.rows.slice(0, 200);
  else if (typeof body.csv === "string") rawRows = parseCsv(body.csv).slice(0, 200);
  else return null;
  const rows: SourcingRow[] = [];
  let rejected = 0;
  const seen = new Set<string>();
  for (const raw of rawRows) {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 300) : "";
    if (!name || !normalizeCompanyName(name)) { rejected += 1; continue; }
    const key = normalizeCompanyName(name);
    if (seen.has(key)) { rejected += 1; continue; }
    seen.add(key);
    const str = (v: unknown, max: number) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
    const website = str(item.website, 500);
    rows.push({
      name,
      kind: typeof item.kind === "string" && (NETWORK_KINDS as readonly string[]).includes(item.kind) ? item.kind : "CLIENT",
      sector: str(item.sector, 200), country: str(item.country, 100), city: str(item.city, 150),
      website: website && /^https?:\/\//i.test(website) ? website : null,
      siren: normalizeSiren(item.siren), sizeBand: str(item.sizeBand, 50),
    });
  }
  return { rows, sourceType, sourceRef, rejected };
}
export function parseCsv(csv: string): Record<string, string>[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim()).slice(0, 201);
  if (lines.length < 2) return [];
  const separator = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(separator).map((h) => h.trim().toLowerCase());
  const aliases: Record<string, string> = {
    nom: "name", entreprise: "name", name: "name", type: "kind", kind: "kind",
    secteur: "sector", sector: "sector", pays: "country", country: "country",
    ville: "city", city: "city", site: "website", website: "website", siren: "siren", taille: "sizeBand",
  };
  return lines.slice(1).map((line) => {
    const cells = line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { const key = aliases[h]; if (key && cells[i]) row[key] = cells[i]; });
    return row;
  });
}

// Assistant commercial conversationnel local : intentions fermées, réponses
// fondées sur les seuls compteurs fournis, refus des demandes sensibles.
export function commercialAssistantAnswer(
  message: string,
  snapshot: { opportunities: number; overdue: number; negotiations: number; commissionsToValidate: number; matches: number; countries: number },
  audience: "OWNER" | "APPORTEUR",
): { answer: string; refused: boolean } {
  const text = message.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/coordonne|email|telephone|contact direct|contacter/.test(text)) {
    return { refused: true, answer: "Je ne transmets aucune coordonnée et je ne contacte personne : chaque mise en relation exige la validation humaine de l'OWNER, tracée dans le cockpit." };
  }
  if (/commission|taux|tarif|honoraire/.test(text)) {
    return { refused: false, answer: audience === "OWNER"
      ? `${snapshot.commissionsToValidate} commission(s) en attente d'arbitrage. Aucun taux par défaut : les conditions sont contractualisées avant l'opération, puis validées dans le cockpit.`
      : "Vos commissions prévisionnelles et validées sont visibles dans votre espace. Aucun taux par défaut : les conditions sont contractualisées avant l'opération." };
  }
  if (/relance|tache|retard|agenda|jour/.test(text)) {
    return { refused: false, answer: `${snapshot.overdue} relance(s)/tâche(s) en retard sur ${snapshot.opportunities} dossier(s). L'agenda CRM les classe par échéance ; aucun envoi automatique.` };
  }
  if (/matching|rapprochement|correspondance/.test(text)) {
    return { refused: false, answer: `${snapshot.matches} rapprochement(s) proposé(s) par le matching expliqué. Lisez raisons et écarts, puis validez ou refusez : la mise en relation reste un geste humain tracé.` };
  }
  if (/carte|pays|international|implantation|zone/.test(text)) {
    return { refused: false, answer: `Implantation sur ${snapshot.countries} pays localisé(s) dans la carte mondiale. Renseignez le pays des dossiers et du réseau pour étendre les zones.` };
  }
  if (/negociation|contrat/.test(text)) {
    return { refused: false, answer: `${snapshot.negotiations} négociation(s) en cours. Préparez contrat et conditions financières avant signature.` };
  }
  return { refused: false, answer: `État du pipeline : ${snapshot.opportunities} dossier(s), ${snapshot.negotiations} négociation(s), ${snapshot.overdue} relance(s) en retard, ${snapshot.matches} rapprochement(s) proposé(s). Demandez-moi relances, matching, commissions, carte ou négociations.` };
}

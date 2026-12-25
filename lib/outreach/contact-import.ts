// Import OWNER de contacts classés (25/12/2026) : mise en file QUEUED par
// petits lots de 25 maximum, par pôle, aperçu exact, aucun envoi.
// Studio Event 59 est une plateforme séparée : ses contacts sont refusés ici.

export const CONTACT_IMPORT_MAX_LOT = 25;
export const CONTACT_IMPORT_CAMPAIGN_PREFIX = "contacts-owner-";

export type ContactDestination = "POLE1" | "POLE2" | "POLE3" | "POLE4";

export type ImportedContact = {
  name: string;
  company: string;
  role: string;
  email: string;
  destination: ContactDestination;
  campaignKey: string;
  subject: string;
  html: string;
};

export type ContactImportSkip = { line: number; reason: string };

const DESTINATION_LABEL: Record<ContactDestination, string> = {
  POLE1: "Pôle 1 — Recrutement",
  POLE2: "Pôle 2 — Solutions technologiques",
  POLE3: "Pôle 3 — Formation IA",
  POLE4: "Pôle 4 — Apporteur d'affaires",
};

export function destinationLabel(destination: ContactDestination) {
  return DESTINATION_LABEL[destination];
}

function esc(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function normalizeDestination(raw: string): ContactDestination | "STUDIO" | null {
  const value = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (value.includes("studio")) return "STUDIO";
  if (/(pole\s*1|recrutement|\brh\b)/.test(value)) return "POLE1";
  if (/(pole\s*2|technolog|digital|innovation)/.test(value)) return "POLE2";
  if (/(pole\s*3|formation)/.test(value)) return "POLE3";
  if (/(pole\s*4|apport|partenariat|direction)/.test(value)) return "POLE4";
  return null;
}

export function buildPoleProspectionEmail(
  destination: ContactDestination,
  name: string,
  company: string,
) {
  const greeting = name ? `Bonjour ${esc(name)},` : "Bonjour,";
  const safeCompany = company ? esc(company) : "votre organisation";
  const signature = `<p>Emery WAFWANA WA KALAMBA<br/>Fondateur — Recrutement Privé</p>`;
  const opposition = `<p style="font-size:12px;color:#64748b">Si vous ne souhaitez plus recevoir ce type de message, répondez simplement « désinscription » à cet e-mail : votre adresse sera retirée de nos envois de prospection.</p>`;
  const wrap = (body: string) =>
    `<div style="font-family:Arial,sans-serif;line-height:1.6;max-width:640px"><p>${greeting}</p>${body}${signature}${opposition}</div>`;

  switch (destination) {
    case "POLE1":
      return {
        subject: "Recrutement Privé — des profils qualifiés, présentés en toute discrétion",
        html: wrap(
          `<p>Recrutement Privé accompagne ${safeCompany} dans ses recrutements : sourcing, matching explicable et validation humaine, profils présentés de façon anonymisée avant toute mise en relation.</p><p>Chaque demande reçoit une réponse personnelle. Souhaitez-vous un échange sur vos besoins actuels ou à venir ?</p><p><a href="https://recrutement-prive.com/">Découvrir Recrutement Privé</a></p>`,
        ),
      };
    case "POLE2":
      return {
        subject: `Une plateforme ou un outil métier sur mesure pour ${company || "votre organisation"} ?`,
        html: wrap(
          `<p>Notre pôle solutions technologiques conçoit des plateformes et outils métier sur mesure. Vous pouvez déposer une demande qualifiée, sans engagement ; les conditions sont définies par devis, rien n'est promis à l'avance.</p><p><a href="https://recrutement-prive.com/solutions-technologiques">Découvrir les solutions technologiques</a></p>`,
        ),
      };
    case "POLE3":
      return {
        subject: "Former vos équipes à l'IA, à partir de vos usages réels",
        html: wrap(
          `<p>Notre pôle formation IA part de vos usages réels : diagnostic qualifié, formateurs vérifiés par notre équipe, parcours adaptés à vos équipes.</p><p><a href="https://recrutement-prive.com/formation-ia">Découvrir la formation IA</a></p>`,
        ),
      };
    case "POLE4":
      return {
        subject: "Développement commercial et partenariats — échange en toute discrétion",
        html: wrap(
          `<p>Notre pôle apporteur d'affaires développe des partenariats et des opportunités commerciales en toute discrétion : présentations anonymisées, conditions contractualisées avant toute opération, sans taux imposé.</p><p><a href="https://recrutement-prive.com/apport-affaires">Découvrir l'apport d'affaires</a></p>`,
        ),
      };
  }
}

// Parseur CSV minimal (guillemets, virgule ou point-virgule), sans dépendance.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const delimiter = text.split("\n", 1)[0]?.includes(";") ? ";" : ",";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      cell = "";
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

const HEADER_ALIASES: Record<string, string> = {
  nom: "name",
  name: "name",
  prenom_nom: "name",
  entreprise: "company",
  company: "company",
  fonction: "role",
  role: "role",
  email: "email",
  e_mail: "email",
  destination: "destination",
  pole: "destination",
  action: "action",
  statut: "status",
  statut_source: "status",
};

const EXCLUDED_PATTERN =
  /(deja contacte|déjà contacté|refus|opposition|desinscription|désinscription|ne pas (re)?contacter|sans e-?mail|pas d'email|a enrichir|à enrichir)/i;

export function planContactImport(
  csvText: string,
  campaignDate: string,
): { contacts: ImportedContact[]; skipped: ContactImportSkip[] } {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return { contacts: [], skipped: [{ line: 1, reason: "Fichier vide ou sans lignes." }] };
  const headers = rows[0].map((header) => {
    const key = header
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    return HEADER_ALIASES[key] || key;
  });
  const index = (field: string) => headers.indexOf(field);
  const skipped: ContactImportSkip[] = [];
  const seen = new Set<string>();
  const byDestination = new Map<ContactDestination, Omit<ImportedContact, "campaignKey">[]>();

  for (let i = 1; i < rows.length; i += 1) {
    const line = i + 1;
    const get = (field: string) => {
      const at = index(field);
      return at >= 0 ? (rows[i][at] || "").trim() : "";
    };
    const email = get("email").toLowerCase();
    const destination = normalizeDestination(get("destination"));
    if (destination === "STUDIO") {
      skipped.push({ line, reason: "Studio Event 59 : plateforme séparée, non importé ici." });
      continue;
    }
    if (!destination) {
      skipped.push({ line, reason: "Destination absente ou incertaine : décision OWNER requise." });
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skipped.push({ line, reason: "E-mail absent ou invalide : non contactable." });
      continue;
    }
    if (EXCLUDED_PATTERN.test(`${get("action")} ${get("status")}`)) {
      skipped.push({ line, reason: "Déjà contacté, refus, opposition ou sans canal : exclu." });
      continue;
    }
    if (seen.has(email)) {
      skipped.push({ line, reason: "Doublon e-mail dans le fichier." });
      continue;
    }
    seen.add(email);
    const name = get("name");
    const company = get("company");
    const message = buildPoleProspectionEmail(destination, name, company);
    const list = byDestination.get(destination) || [];
    list.push({
      name,
      company,
      role: get("role"),
      email,
      destination,
      subject: message.subject,
      html: message.html,
    });
    byDestination.set(destination, list);
  }

  const contacts: ImportedContact[] = [];
  for (const [destination, list] of byDestination) {
    list.forEach((contact, position) => {
      const lot = Math.floor(position / CONTACT_IMPORT_MAX_LOT) + 1;
      contacts.push({
        ...contact,
        campaignKey: `${CONTACT_IMPORT_CAMPAIGN_PREFIX}${campaignDate}-${destination.toLowerCase()}-lot-${String(lot).padStart(2, "0")}`,
      });
    });
  }
  return { contacts, skipped };
}

export function htmlToPreviewText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .trim();
}

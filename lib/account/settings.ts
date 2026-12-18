import {
  NOTIFICATION_CATEGORIES,
  isNotificationEnabled,
  type NotificationCategory,
  type NotificationPreferences,
} from "@/lib/notifications/service";

/**
 * Paramètres compte candidat / entreprise (Pôle 1, lot B).
 *
 * Réutilise le service de notifications existant (préférences stockées dans
 * SystemSetting, aucune migration) et le journal d'audit existant
 * (AuditLog + OwnerNotification pour le traitement humain des demandes
 * RGPD). Aucune suppression ni export automatique : une demande RGPD est
 * uniquement tracée et transmise à un traitement humain.
 */

export const ACCOUNT_SETTINGS_ROLES = ["CANDIDAT", "ENTREPRISE"] as const;
export type AccountSettingsRole = (typeof ACCOUNT_SETTINGS_ROLES)[number];

export function isAccountSettingsRole(role: string | null | undefined): role is AccountSettingsRole {
  return role === "CANDIDAT" || role === "ENTREPRISE";
}

/** Catégories réglables par l'utilisateur : l'inscription reste transactionnelle. */
export const EDITABLE_NOTIFICATION_CATEGORIES = NOTIFICATION_CATEGORIES.filter(
  (category): category is Exclude<NotificationCategory, "inscription"> => category !== "inscription",
);

export type EditableNotificationCategory = (typeof EDITABLE_NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_CATEGORY_LABELS: Record<
  NotificationCategory,
  { label: string; description: string; editable: boolean }
> = {
  inscription: {
    label: "Confirmation d'inscription",
    description:
      "Email transactionnel de confirmation de création de compte. Il reste toujours actif car il prouve l'ouverture de votre compte.",
    editable: false,
  },
  candidature: {
    label: "Candidatures",
    description: "Confirmation de réception d'une candidature et étapes importantes de son suivi.",
    editable: true,
  },
  matching: {
    label: "Correspondances avec votre profil",
    description:
      "Alerte lorsqu'une opportunité suivie par Recrutement Privé correspond à votre profil (au maximum une par jour).",
    editable: true,
  },
  presentation: {
    label: "Présentations confidentielles",
    description:
      "Alerte lorsqu'un profil anonyme est présenté, sans jamais révéler l'identité ni les coordonnées de l'autre partie.",
    editable: true,
  },
  decision: {
    label: "Décisions",
    description: "Mise à jour du statut d'une candidature (examen, entretien, présélection, décision).",
    editable: true,
  },
  message: {
    label: "Nouveaux messages",
    description: "Alerte de nouveau message dans votre messagerie, sans le contenu du message.",
    editable: true,
  },
  apport: {
    label: "Apport d'affaires",
    description: "Évolution de votre espace apporteur, sans coordonnée ni montant détaillé dans l'email.",
    editable: true,
  },
};

/** État effectif complet (défaut : activé, sauf choix explicite contraire). */
export function effectiveNotificationPreferences(
  preferences: NotificationPreferences | null | undefined,
): Record<NotificationCategory, boolean> {
  const effective = {} as Record<NotificationCategory, boolean>;
  for (const category of NOTIFICATION_CATEGORIES) {
    effective[category] = isNotificationEnabled(preferences, category);
  }
  return effective;
}

export type PreferenceUpdate = Partial<Record<EditableNotificationCategory, boolean>>;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validation en liste fermée d'une mise à jour de préférences.
 * Toute clé inconnue (y compris un userId visant un autre compte, ou la
 * catégorie transactionnelle « inscription ») est rejetée : fail-closed.
 */
export function parseNotificationPreferenceUpdate(input: unknown): ParseResult<PreferenceUpdate> {
  if (!isPlainObject(input)) return { ok: false, error: "Corps de requête invalide." };
  const keys = Object.keys(input);
  if (keys.length === 0) return { ok: false, error: "Aucune préférence à mettre à jour." };
  const update: PreferenceUpdate = {};
  for (const key of keys) {
    if (key === "inscription") {
      return {
        ok: false,
        error: "La confirmation d'inscription est transactionnelle et ne peut pas être désactivée.",
      };
    }
    if (!(EDITABLE_NOTIFICATION_CATEGORIES as readonly string[]).includes(key)) {
      return { ok: false, error: `Catégorie de notification inconnue : ${key}.` };
    }
    const value = input[key];
    if (typeof value !== "boolean") {
      return { ok: false, error: `La préférence « ${key} » doit être un booléen.` };
    }
    update[key as EditableNotificationCategory] = value;
  }
  return { ok: true, value: update };
}

export const RGPD_REQUEST_TYPES = ["export", "suppression"] as const;
export type RgpdRequestType = (typeof RGPD_REQUEST_TYPES)[number];

export const RGPD_AUDIT_ACTIONS: Record<RgpdRequestType, string> = {
  export: "RGPD_EXPORT_REQUESTED",
  suppression: "RGPD_DELETION_REQUESTED",
};

export type RgpdRequestInput = { type: RgpdRequestType; reason: string | null };

/** Une demande RGPD exige une confirmation explicite ; aucune autre clé admise. */
export function parseRgpdRequest(input: unknown): ParseResult<RgpdRequestInput> {
  if (!isPlainObject(input)) return { ok: false, error: "Corps de requête invalide." };
  for (const key of Object.keys(input)) {
    if (key !== "type" && key !== "confirmation" && key !== "reason") {
      return { ok: false, error: `Champ inconnu : ${key}.` };
    }
  }
  if (input.type !== "export" && input.type !== "suppression") {
    return { ok: false, error: "Type de demande invalide (export ou suppression)." };
  }
  if (input.confirmation !== true) {
    return { ok: false, error: "Confirmation explicite requise pour enregistrer la demande." };
  }
  let reason: string | null = null;
  if (input.reason !== undefined && input.reason !== null) {
    if (typeof input.reason !== "string") return { ok: false, error: "Le motif doit être un texte." };
    const trimmed = input.reason.trim();
    if (trimmed.length > 500) return { ok: false, error: "Le motif est limité à 500 caractères." };
    reason = trimmed || null;
  }
  return { ok: true, value: { type: input.type, reason } };
}

/** Masquage partiel pour l'affichage en lecture seule (jamais l'adresse complète en double). */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "adresse masquée";
  const visible = local.slice(0, 1);
  return `${visible}•••@${domain}`;
}

export type AccountSession = { userId: string; role: AccountSettingsRole };

export type RgpdRequestRecord = {
  id: string;
  type: RgpdRequestType;
  createdAt: string;
  alreadyRecorded: boolean;
};

/**
 * Port de persistance injecté : la route branche Prisma/le service existant,
 * les tests branchent un double en mémoire. Aucune méthode de suppression
 * de compte/données n'existe dans ce port, par construction.
 */
export interface AccountSettingsStore {
  getPreferences(userId: string): Promise<NotificationPreferences>;
  setPreference(
    userId: string,
    category: EditableNotificationCategory,
    enabled: boolean,
  ): Promise<NotificationPreferences>;
  recordAudit(entry: {
    actorUserId: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    details: Record<string, unknown>;
  }): Promise<void>;
  findRecentRgpdRequest(
    userId: string,
    type: RgpdRequestType,
    since: Date,
  ): Promise<{ id: string; createdAt: Date } | null>;
  createRgpdRequest(entry: {
    userId: string;
    role: AccountSettingsRole;
    type: RgpdRequestType;
    reason: string | null;
  }): Promise<{ id: string; createdAt: Date }>;
  listRgpdRequests(userId: string): Promise<Array<{ id: string; action: string; createdAt: Date }>>;
}

export const RGPD_DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type HandlerResult = { status: number; body: Record<string, unknown> };

function requireSession(session: AccountSession | null): HandlerResult | null {
  if (!session) return { status: 401, body: { error: "Authentification requise." } };
  return null;
}

export async function handleGetPreferences(
  session: AccountSession | null,
  store: AccountSettingsStore,
): Promise<HandlerResult> {
  const denied = requireSession(session);
  if (denied) return denied;
  const preferences = await store.getPreferences(session!.userId);
  return {
    status: 200,
    body: {
      preferences: effectiveNotificationPreferences(preferences),
      categories: NOTIFICATION_CATEGORIES.map((category) => ({
        category,
        ...NOTIFICATION_CATEGORY_LABELS[category],
      })),
    },
  };
}

export async function handlePatchPreferences(
  session: AccountSession | null,
  input: unknown,
  store: AccountSettingsStore,
): Promise<HandlerResult> {
  const denied = requireSession(session);
  if (denied) return denied;
  const parsed = parseNotificationPreferenceUpdate(input);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  // L'utilisateur visé vient uniquement de la session : aucun identifiant
  // fourni par le client ne peut désigner un autre compte.
  let preferences: NotificationPreferences = await store.getPreferences(session!.userId);
  for (const [category, enabled] of Object.entries(parsed.value) as Array<
    [EditableNotificationCategory, boolean]
  >) {
    preferences = await store.setPreference(session!.userId, category, enabled);
  }
  await store.recordAudit({
    actorUserId: session!.userId,
    actorRole: session!.role,
    action: "NOTIFICATION_PREFERENCES_UPDATED",
    targetType: "USER",
    targetId: session!.userId,
    details: { updates: parsed.value },
  });
  return { status: 200, body: { preferences: effectiveNotificationPreferences(preferences) } };
}

export async function handlePostRgpdRequest(
  session: AccountSession | null,
  input: unknown,
  store: AccountSettingsStore,
  now: Date = new Date(),
): Promise<HandlerResult> {
  const denied = requireSession(session);
  if (denied) return denied;
  const parsed = parseRgpdRequest(input);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  const recent = await store.findRecentRgpdRequest(
    session!.userId,
    parsed.value.type,
    new Date(now.getTime() - RGPD_DEDUPE_WINDOW_MS),
  );
  if (recent) {
    return {
      status: 200,
      body: {
        request: {
          id: recent.id,
          type: parsed.value.type,
          createdAt: recent.createdAt.toISOString(),
          alreadyRecorded: true,
        } satisfies RgpdRequestRecord,
        message:
          "Une demande identique a déjà été enregistrée récemment : elle est en cours de traitement humain, inutile de la renouveler.",
      },
    };
  }
  const created = await store.createRgpdRequest({
    userId: session!.userId,
    role: session!.role,
    type: parsed.value.type,
    reason: parsed.value.reason,
  });
  return {
    status: 201,
    body: {
      request: {
        id: created.id,
        type: parsed.value.type,
        createdAt: created.createdAt.toISOString(),
        alreadyRecorded: false,
      } satisfies RgpdRequestRecord,
      message:
        parsed.value.type === "export"
          ? "Demande d'export enregistrée. Elle sera traitée par notre équipe, qui vous transmettra vos données après vérification de votre identité, dans un délai cible d'un mois."
          : "Demande de suppression enregistrée. Aucune donnée n'est supprimée automatiquement : notre équipe traitera votre demande après vérification de votre identité, dans un délai cible d'un mois, en tenant compte des obligations légales de conservation.",
    },
  };
}

export async function handleGetRgpdRequests(
  session: AccountSession | null,
  store: AccountSettingsStore,
): Promise<HandlerResult> {
  const denied = requireSession(session);
  if (denied) return denied;
  const rows = await store.listRgpdRequests(session!.userId);
  return {
    status: 200,
    body: {
      requests: rows.map((row) => ({
        id: row.id,
        type: row.action === RGPD_AUDIT_ACTIONS.suppression ? "suppression" : "export",
        createdAt: row.createdAt.toISOString(),
      })),
    },
  };
}

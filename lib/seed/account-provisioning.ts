import { hashPassword, validatePassword } from "../password-crypto";

/**
 * Provisionnement du compte ADMIN par le seed (prisma/seed.ts) et garde de
gouvernance OWNER.
 *
 * Règles de sécurité (chantier P0 n°1) :
 * - Aucun identifiant ADMIN par défaut n'existe dans le code : l'adresse et le
 *   mot de passe ADMIN proviennent uniquement des variables d'environnement
 *   DEMO_ADMIN_EMAIL et DEMO_ADMIN_PASSWORD.
 * - Si les deux variables sont absentes, le provisionnement ADMIN est
 *   explicitement refusé/ignoré afin de permettre un seed limité à la
 *   taxonomie. Si une seule des
 *   deux est définie, le seed échoue avant toute écriture.
 * - Le seed ne modifie jamais le mot de passe ni le rôle d'un compte déjà
 *   existant : il crée le compte ADMIN uniquement s'il n'existe pas encore.
 * - Le seed ne crée ni ne modifie jamais de compte OWNER, dans aucun cas :
 *   la création du compte OWNER relève uniquement de l'OWNER humain via la
 *   procédure officielle de la plateforme. Toute variable de
 *   provisionnement OWNER présente dans l'environnement fait échouer le
 *   seed explicitement, avant toute écriture.
 */

export interface SeedAccountClient {
  user: {
    findUnique(args: {
      where: { email: string };
    }): Promise<{ email: string; role: string } | null>;
    create(args: {
      data: { name: string; email: string; passwordHash: string; role: "ADMIN" };
    }): Promise<unknown>;
    // Volontairement aucun upsert/update et aucune création OWNER : le seed
    // ne peut que créer le compte ADMIN absent, jamais modifier un compte
    // existant ni créer/modifier un compte OWNER.
  };
}

export interface SeedLogger {
  log(message: string): void;
  warn(message: string): void;
}

export type SeedEnv = Record<string, string | undefined>;

export type AdminProvisioningResult =
  | { status: "skipped" }
  | { status: "created"; email: string }
  | { status: "existing"; email: string; role: string };

export type OwnerProvisioningResult = { status: "skipped" };

interface AdminSeedConfig {
  email: string;
  password: string;
}

/**
 * Lit la configuration ADMIN depuis l'environnement.
 * Retourne null si aucune variable n'est définie (provisionnement refusé,
 * sans écriture). Lève une erreur si la configuration est incomplète ou
 * invalide, avant toute écriture.
 */
export function readAdminSeedConfig(env: SeedEnv): AdminSeedConfig | null {
  const email = env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.DEMO_ADMIN_PASSWORD;

  if (!email && !password) {
    return null;
  }

  if (!email || !password) {
    throw new Error(
      "Seed ADMIN refusé : DEMO_ADMIN_EMAIL et DEMO_ADMIN_PASSWORD doivent être définis ensemble. " +
        "Aucun identifiant par défaut n'est utilisé.",
    );
  }

  if (!email.includes("@")) {
    throw new Error(
      "Seed ADMIN refusé : DEMO_ADMIN_EMAIL ne contient pas une adresse e-mail valide.",
    );
  }

  return { email, password };
}

/**
 * Crée le compte ADMIN si, et seulement si, les variables requises sont
 * définies et qu'aucun compte n'existe déjà à cette adresse.
 * Un compte existant (quel que soit son rôle) est laissé strictement intact.
 */
export async function provisionSeedAdmin(
  client: SeedAccountClient,
  env: SeedEnv,
  logger: SeedLogger = console,
  hash: (password: string) => Promise<string> = hashPassword,
): Promise<AdminProvisioningResult> {
  const config = readAdminSeedConfig(env);

  if (!config) {
    logger.log(
      "Admin seed skipped: set DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD to provision the Admin account. " +
        "No default credentials are used.",
    );
    return { status: "skipped" };
  }

  const existing = await client.user.findUnique({ where: { email: config.email } });
  if (existing) {
    logger.warn(
      `Admin seed: an account already exists for ${config.email} (role ${existing.role}); ` +
        "left unchanged. Password and role were not modified.",
    );
    return { status: "existing", email: config.email, role: existing.role };
  }

  const validation = validatePassword(config.password);
  if (!validation.isValid) {
    throw new Error(
      `Seed ADMIN refusé : DEMO_ADMIN_PASSWORD ne respecte pas la politique de mot de passe (${validation.errors.join(" ")})`,
    );
  }

  const passwordHash = await hash(config.password);
  await client.user.create({
    data: {
      name: "Administrateur",
      email: config.email,
      passwordHash,
      role: "ADMIN",
    },
  });
  logger.log(`Admin created: ${config.email}`);
  return { status: "created", email: config.email };
}

/**
 * Garde de gouvernance OWNER : le seed ne crée ni ne modifie jamais de
 * compte OWNER, même si aucun OWNER n'existe encore. Aucun compte OWNER
 * provisoire, de secours ou automatique.
 *
 * Si une variable de provisionnement OWNER est présente, la tentative est
 * interrompue explicitement avant toute écriture. Si elles sont absentes,
 * aucune opération OWNER n'a lieu et le seed poursuit normalement.
 * Cette fonction ne touche jamais la base de données.
 */
export async function provisionSeedOwner(
  _client: SeedAccountClient,
  env: SeedEnv,
  logger: SeedLogger = console,
): Promise<OwnerProvisioningResult> {
  // La présence de OWNER_EMAIL ou de OWNER_PASSWORD suffit à déclencher le
  // refus, même si la valeur est vide ou composée uniquement d'espaces :
  // vérifier la présence stricte des variables, pas leur valeur.
  if (env.OWNER_EMAIL !== undefined || env.OWNER_PASSWORD !== undefined) {
    throw new Error(
      "Seed OWNER refusé : le seed ne crée ni ne modifie aucun compte OWNER. " +
        "La création du compte OWNER relève uniquement de l'OWNER humain via la procédure " +
        "officielle de la plateforme. Retirez OWNER_EMAIL/OWNER_PASSWORD de l'environnement " +
        "du seed. Aucune écriture n'a été effectuée.",
    );
  }

  logger.log("Owner seed skipped: the seed never creates or modifies an OWNER account.");
  return { status: "skipped" };
}

/**
 * Gardes du seed, dans l'ordre obligatoire, avant toute écriture :
 * 1. garde de gouvernance OWNER (toute tentative de provisionnement OWNER
 *    est explicitement bloquée en premier) ;
 * 2. validation de la configuration ADMIN (une configuration incomplète
 *    fait échouer le seed sans rien modifier).
 */
export async function assertSeedGuards(
  client: SeedAccountClient,
  env: SeedEnv,
  logger: SeedLogger = console,
): Promise<void> {
  await provisionSeedOwner(client, env, logger);
  readAdminSeedConfig(env);
}

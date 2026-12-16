import { hashPassword, validatePassword } from "../password-crypto";

/**
 * Provisionnement des comptes ADMIN et OWNER par le seed (prisma/seed.ts).
 *
 * Règles de sécurité (chantier P0 n°1) :
 * - Aucun identifiant ADMIN par défaut n'existe dans le code : l'adresse et le
 *   mot de passe ADMIN proviennent uniquement des variables d'environnement
 *   DEMO_ADMIN_EMAIL et DEMO_ADMIN_PASSWORD.
 * - Si les deux variables sont absentes, le provisionnement ADMIN est
 *   explicitement refusé/ignoré (même comportement que le provisionnement
 *   OWNER) afin de permettre un seed limité à la taxonomie. Si une seule des
 *   deux est définie, le seed échoue avant toute écriture.
 * - Le seed ne modifie jamais le mot de passe ni le rôle d'un compte déjà
 *   existant : il crée le compte ADMIN uniquement s'il n'existe pas encore.
 * - Le provisionnement OWNER conserve son comportement historique inchangé.
 */

export interface SeedAccountClient {
  user: {
    findUnique(args: {
      where: { email: string };
    }): Promise<{ email: string; role: string } | null>;
    findFirst(args: {
      where: { role: "OWNER" };
    }): Promise<{ email: string; role: string } | null>;
    create(args: {
      data: { name: string; email: string; passwordHash: string; role: "ADMIN" };
    }): Promise<unknown>;
    upsert(args: {
      where: { email: string };
      update: { name: string; passwordHash: string; role: "OWNER" };
      create: { name: string; email: string; passwordHash: string; role: "OWNER" };
    }): Promise<unknown>;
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

export type OwnerProvisioningResult =
  | { status: "skipped" }
  | { status: "ensured"; email: string };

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
 * Provisionnement OWNER : comportement historique du seed, inchangé.
 * Ignoré si OWNER_EMAIL/OWNER_PASSWORD sont absents ; refus de créer un
 * second OWNER ; sinon upsert du compte OWNER désigné par l'environnement.
 */
export async function provisionSeedOwner(
  client: SeedAccountClient,
  env: SeedEnv,
  logger: SeedLogger = console,
  hash: (password: string) => Promise<string> = hashPassword,
): Promise<OwnerProvisioningResult> {
  const ownerEmail = env.OWNER_EMAIL?.trim().toLowerCase();
  const ownerPassword = env.OWNER_PASSWORD;

  if (!ownerEmail || !ownerPassword) {
    logger.log("Owner seed skipped: set OWNER_EMAIL and OWNER_PASSWORD to provision the Owner account.");
    return { status: "skipped" };
  }

  const existingOwner = await client.user.findFirst({ where: { role: "OWNER" } });
  if (existingOwner && existingOwner.email !== ownerEmail) {
    throw new Error(`An OWNER already exists (${existingOwner.email}). Refusing to create a second OWNER.`);
  }

  const passwordHash = await hash(ownerPassword);
  await client.user.upsert({
    where: { email: ownerEmail },
    update: { name: env.OWNER_NAME ?? "Owner Recrutement Privé", passwordHash, role: "OWNER" },
    create: { name: env.OWNER_NAME ?? "Owner Recrutement Privé", email: ownerEmail, passwordHash, role: "OWNER" },
  });
  logger.log(`Owner ensured: ${ownerEmail}`);
  return { status: "ensured", email: ownerEmail };
}

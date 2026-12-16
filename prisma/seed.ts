import { prisma } from "@/lib/prisma";
import {
  assertSeedGuards,
  provisionSeedAdmin,
} from "@/lib/seed/account-provisioning";
import { RP_TAXONOMY } from "@/lib/taxonomy/rp-taxonomy";

const DEFAULT_CATEGORIES = RP_TAXONOMY;

async function seedCategories() {
  for (const cat of DEFAULT_CATEGORIES) {
    const parent = await prisma.jobCategory.upsert({
      where: { code: cat.code },
      update: { name: cat.name, isActive: true },
      create: { code: cat.code, name: cat.name },
    });

    for (const sub of cat.subcategories) {
      await prisma.jobCategory.upsert({
        where: { code: sub.code },
        update: { name: sub.name, parentId: parent.id, isActive: true },
        create: { code: sub.code, name: sub.name, parentId: parent.id },
      });
    }
  }
}

async function main() {
  // Gardes avant toute écriture, dans cet ordre : d'abord la garde de
  // gouvernance OWNER (le seed ne crée ni ne modifie jamais de compte
  // OWNER ; toute tentative est explicitement bloquée en premier), puis
  // la validation de la configuration ADMIN (aucun identifiant ADMIN par
  // défaut n'existe dans le code).
  await assertSeedGuards(prisma, process.env);

  await provisionSeedAdmin(prisma, process.env);

  await seedCategories();
  console.log("Taxonomy categories seeded.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

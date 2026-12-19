import { redirect } from "next/navigation";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import ParcoursActeur from "./ParcoursActeur";
import Pole4Guide from "@/app/apport-affaires/Pole4Guide";
import { getPole4CommercialEmail } from "@/lib/apport-affaires/contact";

export const dynamic = "force-dynamic";

// Parcours acteurs Pôle 4 : entreprise, fournisseur, investisseur, partenaire.
// Authentifié, OWNER/ADMIN vers leur cockpit, dossiers cloisonnés par compte.
export default async function ParcoursActeurPage() {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) redirect("/connexion");
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { role: true, status: true },
  }).catch(() => null);
  if (!user || user.status !== "ACTIVE") redirect("/connexion");
  if (user.role === "OWNER" || user.role === "ADMIN") redirect("/espace/owner/apport-affaires");
  return (<><ParcoursActeur commercialEmail={getPole4CommercialEmail()} /><Pole4Guide audience="ENTREPRISE" /></>);
}

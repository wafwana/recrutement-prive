import { redirect } from "next/navigation";
import { auth, getActiveSessionContext } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUserPermissions } from "@/lib/auth/permissions";
import { isPoleStaffRole, staffPoleAccess } from "@/lib/auth/pole-staff";
import PoleLogo from "@/app/components/PoleLogo";

export const dynamic = "force-dynamic";

// Hub ADMIN/CONSULTANT Pôles 2, 3 et 4 : seuls les modules couverts par les
// permissions attribuées par l'OWNER sont affichés. Aucun droit par défaut.
// Ines reste réservée à l'OWNER seul ; ici, assistant générique uniquement.
const POLES = [
  { key: "pole2", pole: 2, title: "Pôle 2 — Solutions technologiques", href: "/espace/owner/solutions-tech" },
  { key: "pole3", pole: 3, title: "Pôle 3 — Formation IA", href: "/formation-ia" },
  { key: "pole4", pole: 4, title: "Pôle 4 — Apporteur d'affaires", href: "/apport-affaires" },
] as const;

export default async function StaffPolesPage() {
  const session = getActiveSessionContext() || await auth().catch(() => null);
  const userId = session?.user?.id;
  if (!userId) redirect("/connexion");
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { id: true, role: true, status: true },
  });
  if (!user || user.status !== "ACTIVE" || !isPoleStaffRole(user.role)) redirect("/espace");
  const permissions = (await getUserPermissions(user.id)) ?? [];
  const access = staffPoleAccess(user.role, permissions);
  const visible = POLES.filter((pole) => access[pole.key].length > 0);
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl">Mes pôles autorisés</h1>
      <p className="mt-4 text-sm leading-7 opacity-70">
        Accès attribués par l&apos;OWNER. L&apos;assistant générique de cet espace est limité à ces
        permissions. Les affaires personnelles de l&apos;OWNER, l&apos;arbitrage des commissions et la
        vérification des justificatifs formateur restent réservés à l&apos;OWNER.
      </p>
      {visible.length === 0 ? (
        <p className="mt-8 border p-6 text-sm">Aucune permission Pôle 2, 3 ou 4 attribuée pour le moment. Demandez à l&apos;OWNER de vérifier vos droits.</p>
      ) : (
        <ul className="mt-8 grid gap-4">
          {visible.map((pole) => (
            <li key={pole.key} className="flex items-center gap-5 border p-6">
              <PoleLogo pole={pole.pole} className="h-20 w-20" />
              <div>
              <a href={pole.href} className="font-serif text-2xl underline">{pole.title}</a>
              <p className="mt-2 text-xs uppercase tracking-wider opacity-60">{access[pole.key].join(" · ")}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import AdminDocumentDepositForm from "./AdminDocumentDepositForm";

export default async function AdminDocumentDepositPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role || (role !== "OWNER" && role !== "ADMIN")) redirect("/connexion");
  if (role !== "OWNER" && !(await hasPermission(userId, role, "DOCUMENTS_DEPOSIT"))) {
    redirect("/espace/admin");
  }

  return (
    <main className="mx-auto w-[min(1000px,calc(100%-40px))] py-12 md:py-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Espace ADMIN · Documents</p>
          <h1 className="mt-3 font-serif text-4xl">Dépôt de documents</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
            Déposez un document sans ouvrir la bibliothèque ni consulter les pièces protégées. Le serveur applique les contrôles de dépôt et de confidentialité.
          </p>
        </div>
        <Link href="/espace/admin" className="border border-white/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/55">Retour ADMIN</Link>
      </div>
      <AdminDocumentDepositForm allowSensitiveDocuments={role === "OWNER"} />
    </main>
  );
}

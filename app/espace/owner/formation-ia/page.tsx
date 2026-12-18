import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listTrainingRecords } from "@/lib/formation/request-store";
import OwnerFormationBoard from "./OwnerFormationBoard";

export default async function OwnerFormationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  if (session.user.role !== "OWNER") redirect("/espace");
  const records = await listTrainingRecords();
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Cockpit OWNER · Pôle 3</p>
        <h1 className="mt-3 font-serif text-3xl">Formation & accompagnement IA</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Demandes entreprises à qualifier et candidatures formateurs à vérifier. Les transitions sont fermées,
          journalisées, et réservées à l&apos;OWNER. Aucune validation ne vaut reconnaissance officielle.
        </p>
        <p className="mt-5 text-sm text-white/55">
          Profils formateurs, justificatifs, missions et sessions :{" "}
          <a className="text-[#F97316] underline" href="/espace/owner/formation-ia/fondations">ouvrir les fondations Pôle 3</a>.
        </p>
        <section className="mt-8" aria-label="Demandes Pôle 3">
          <OwnerFormationBoard initial={records} />
        </section>
      </div>
    </main>
  );
}

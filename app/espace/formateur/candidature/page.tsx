import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listTrainingRecords } from "@/lib/formation/request-store";
import TrainerForm from "./TrainerForm";

export default async function TrainerApplicationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  const mine = (await listTrainingRecords()).filter((r) => r.kind === "FORMATEUR" && r.userId === session.user.id);
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Espace formateur</p>
        <h1 className="mt-3 font-serif text-3xl">Candidature formateur partenaire</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Formateurs indépendants, organismes, experts certifiés et formateurs internes peuvent se déclarer ici.
          La vérification des justificatifs et l&apos;accès aux missions suivent une validation du cabinet.
        </p>
        <p className="mt-5 text-sm text-white/55">
          Profil complémentaire, justificatifs privés et disponibilités :{" "}
          <a className="text-[#F97316] underline" href="/espace/formateur">ouvrir mon espace formateur</a>.
        </p>
        <section className="mt-8 border border-white/10 bg-[#0b1725] p-6"><TrainerForm /></section>
        <section className="mt-10" aria-label="Vos candidatures">
          <h2 className="font-serif text-2xl">Vos candidatures ({mine.length})</h2>
          {mine.length === 0
            ? <p className="mt-4 border border-white/10 p-5 text-sm text-white/45">Aucune candidature déposée.</p>
            : <ul className="mt-4 space-y-3">{mine.map((r) => (
              <li key={r.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
                {String(r.payload.category).replaceAll("_", " ")}
                <span className="float-right uppercase tracking-[0.12em] text-white/50">{r.status.replaceAll("_", " ")}</span>
              </li>))}</ul>}
        </section>
      </div>
    </main>
  );
}

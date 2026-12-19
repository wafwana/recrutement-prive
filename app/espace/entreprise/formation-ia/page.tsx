import { redirect } from "next/navigation";
import PoleLogo from "@/app/components/PoleLogo";
import RentableNextStep from "@/app/components/RentableNextStep";
import { auth } from "@/auth";
import { requireCompanyAccess } from "@/lib/company-access";
import { listTrainingRecords } from "@/lib/formation/request-store";
import TrainingRequestForm from "./TrainingRequestForm";

export default async function CompanyFormationPage({ searchParams }: { searchParams: Promise<{ companyId?: string }> }) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ENTREPRISE") redirect("/connexion");
  const { companyId } = await searchParams;
  let access;
  try { access = await requireCompanyAccess(companyId); } catch { redirect("/espace/entreprise"); }
  const mine = (await listTrainingRecords()).filter((r) => r.kind === "ENTREPRISE" && r.companyId === access.companyId);
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <PoleLogo pole={3} className="h-28 w-28" />
        <p className="mt-5 text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Formation IA</p>
        <h1 className="mt-3 font-serif text-3xl">Votre demande de formation</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Décrivez votre besoin : le cabinet qualifie la demande, puis vous propose un parcours. Aucun programme,
          tarif ou engagement n&apos;est fixé avant cette qualification.
        </p>
        <p className="mt-5 text-sm text-white/55">
          Missions, sessions et salariés inscrits :{" "}
          <a className="text-[#F97316] underline" href={`/espace/entreprise/formation-ia/missions?companyId=${encodeURIComponent(access.companyId)}`}>
            ouvrir vos missions de formation
          </a>.
        </p>
        <section id="nouvelle-demande" className="mt-8 border border-white/10 bg-[#0b1725] p-6" aria-label="Nouvelle demande">
          <TrainingRequestForm companyId={access.companyId} />
        </section>
        <section className="mt-10" aria-label="Vos demandes">
          <h2 className="font-serif text-2xl">Vos demandes ({mine.length})</h2>
          {mine.length === 0
            ? <div className="mt-4"><RentableNextStep title="Aucune demande pour l'instant" detail="Qualifiez votre besoin ci-dessus : le cabinet vous propose ensuite formateur et parcours, sans engagement préalable." href="#nouvelle-demande" label="Qualifier mon besoin" /></div>
            : <ul className="mt-4 space-y-3">{mine.map((r) => (
              <li key={r.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
                <span className="text-[#F97316]">{String(r.payload.family).replaceAll("_", " ")}</span>
                {" · "}{String(r.payload.format).replaceAll("_", " ")}
                {" · "}{String(r.payload.headcount)} participant(s)
                <span className="float-right uppercase tracking-[0.12em] text-white/50">{r.status.replaceAll("_", " ")}</span>
                <p className="mt-2 text-white/55">{String(r.payload.objectives)}</p>
              </li>))}</ul>}
        </section>
      </div>
    </main>
  );
}

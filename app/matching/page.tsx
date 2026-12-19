import Link from "next/link";

export const metadata = { title: "Notre matching expliqué — Recrutement Privé" };

const steps = [
  ["1 · Qualification", "Le besoin est précisé : compétences, expérience, contexte, mobilité, disponibilité et critères indispensables."],
  ["2 · Rapprochement expliqué", "Chaque profil ou opportunité est comparé critère par critère, avec les concordances et les écarts visibles. Aucun score sans explication."],
  ["3 · Validation humaine", "Aucune mise en relation automatique : le cabinet vérifie, anonymise et ne présente que les rapprochements pertinents."],
  ["4 · Suivi jusqu'au résultat", "Présentation, échanges, décision et suivi sont tracés jusqu'à la conclusion, en recrutement comme en apport d'affaires."],
];

export default function MatchingPage() {
  return (
    <main className="min-h-screen bg-[#f8fafc] px-5 py-16 text-[#081625] md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c94f0a]">← Recrutement Privé</Link>
        <p className="mt-10 text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">Pôle 1 · Pôle 4</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">Un matching expliqué, jamais une boîte noire</h1>
        <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-600">Le même moteur de rapprochement sert le recrutement et l'apport d'affaires : compétences et besoins d'un côté, offres et demandes commerciales de l'autre, toujours avec les raisons, les écarts et une validation humaine avant tout contact.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {steps.map(([title, text]) => (
            <article key={title} className="border border-slate-200 bg-white p-6">
              <h2 className="font-serif text-xl">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/inscription/entreprise" className="bg-[#F97316] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#e85b0b]">Confier un recrutement →</Link>
          <Link href="/apport-affaires" className="bg-[#081625] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#10283f]">Présenter un besoin d'affaires →</Link>
          <Link href="/inscription" className="border border-[#081625] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] hover:border-[#F97316] hover:text-[#F97316]">Déposer mon CV →</Link>
        </div>
      </div>
    </main>
  );
}

import Link from "next/link";
import { TRAINING_FAMILIES, TRAINING_FORMATS } from "@/lib/formation/training";
import PoleLogo from "@/app/components/PoleLogo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("/formation-ia", "Formation & accompagnement IA — Recrutement Privé", "Pôle 3 de Recrutement Privé : formation et accompagnement IA à partir de vos usages réels, diagnostic, parcours qualifié et suivi jusqu\u2019au bilan.");
const STEPS = ["Diagnostic", "Analyse des besoins", "Proposition de parcours", "Devis et planification", "Réalisation et suivi", "Évaluation et bilan"];
export default function FormationIaPage() {
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-16 text-[#F8FAFC] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <PoleLogo pole={3} className="h-36 w-36" />
        <p className="mt-6 text-[10px] uppercase tracking-[0.24em] text-[#F97316]">Pôle 3 · Formation IA</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl">Former vos équipes à l&apos;IA, à partir de vos usages réels.</h1>
        <p className="mt-5 max-w-3xl text-sm leading-7 text-white/60">
          Recrutement Privé organise l&apos;offre, qualifie votre besoin, recommande un parcours et coordonne les intervenants.
          Le programme, le format et les conditions sont définis après diagnostic, selon le niveau et les objectifs de votre organisation.
        </p>
        <section aria-labelledby="familles" className="mt-12">
          <h2 id="familles" className="font-serif text-2xl">Cinq familles de formation</h2>
          <div className="mt-6 grid gap-px bg-white/10 md:grid-cols-2 lg:grid-cols-3">
            {TRAINING_FAMILIES.map((f) => (
              <article key={f.code} className="bg-[#0b1725] p-6">
                <h3 className="font-serif text-lg">{f.label}</h3>
                <p className="mt-2 text-sm leading-6 text-white/55">{f.description}</p>
              </article>
            ))}
          </div>
        </section>
        <section aria-labelledby="formats" className="mt-12">
          <h2 id="formats" className="font-serif text-2xl">Formats envisagés</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {TRAINING_FORMATS.map((f) => <li key={f.code} className="border border-white/15 px-4 py-2 text-sm text-white/70">{f.label}</li>)}
          </ul>
        </section>
        <section aria-labelledby="parcours" className="mt-12">
          <h2 id="parcours" className="font-serif text-2xl">Le parcours entreprise</h2>
          <ol className="mt-6 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s} className="bg-[#0b1725] p-5 text-sm text-white/70">
                <span className="text-[#F97316]">Étape {i + 1}</span><br />{s}
              </li>
            ))}
          </ol>
        </section>
        <div className="mt-12 flex flex-wrap gap-4">
          <Link href="/inscription/entreprise" className="border border-[#F97316] bg-[#F97316] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625]">Créer un compte entreprise</Link>
          <Link href="/espace/formateur/candidature" className="border border-white/25 px-6 py-3 text-xs uppercase tracking-[0.16em] text-white/80">Devenir formateur partenaire</Link>
        </div>
        <p className="mt-6 max-w-3xl text-xs leading-5 text-white/40">
          Aucune certification officielle, habilitation ou éligibilité à un financement n&apos;est promise sur cette page :
          ces éléments dépendent du parcours retenu et des organismes concernés, vérifiés au cas par cas.
        </p>
      </div>
    </main>
  );
}

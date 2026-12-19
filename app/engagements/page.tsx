import Link from "next/link";

export const metadata = { title: "Nos engagements — Recrutement Privé" };

const commitments = [
  ["Confidentialité", "Les coordonnées des candidats ne sont pas commercialisées. Les profils et opportunités sont présentés anonymisés jusqu'à l'accord des parties."],
  ["Validation humaine", "Aucune mise en relation automatique, en recrutement comme en apport d'affaires : chaque rapprochement est étudié et validé par le cabinet."],
  ["Transparence des conditions", "Honoraires et commissions sont convenus et contractualisés avant chaque opération. Aucun taux surprise, aucun engagement caché."],
  ["Traçabilité", "Demandes, présentations, décisions et échanges sont suivis et journalisés, de la qualification au paiement."],
  ["Opérations réglementées", "Les activités soumises à une réglementation particulière sont traitées avec les professionnels habilités requis."],
  ["Données protégées", "Les informations transmises servent uniquement à traiter votre demande, dans le respect de notre politique de confidentialité."],
];

export default function EngagementsPage() {
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-16 text-white md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">← Recrutement Privé</Link>
        <p className="mt-10 text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">Nos engagements</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">La confiance, par écrit</h1>
        <p className="mt-5 max-w-3xl text-sm leading-7 text-white/70">Recrutement, solutions technologiques, formation IA et apport d'affaires : quatre pôles, les mêmes règles.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {commitments.map(([title, text]) => (
            <article key={title} className="border border-white/15 bg-white/5 p-6">
              <h2 className="font-serif text-xl">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-white/70">{text}</p>
            </article>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/contact" className="bg-[#F97316] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#e85b0b]">Nous contacter →</Link>
          <Link href="/matching" className="border border-white/60 px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] hover:border-[#F97316] hover:text-[#F97316]">Découvrir notre matching →</Link>
          <Link href="/politique-confidentialite" className="border border-white/60 px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] hover:border-[#F97316] hover:text-[#F97316]">Politique de confidentialité →</Link>
        </div>
      </div>
    </main>
  );
}

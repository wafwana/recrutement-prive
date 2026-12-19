import Link from "next/link";
import PoleLogo from "@/app/components/PoleLogo";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata("/solutions-technologiques", "Solutions technologiques — Recrutement Privé", "Pôle 2 de Recrutement Privé : plateformes métier, sites, applications, automatisation et IA, demande qualifiée et proposition suivie dans votre espace entreprise.");

const offers = [
  ["Plateformes métier", "Espaces clients, CRM, outils internes et plateformes sur mesure adaptés à vos processus."],
  ["Sites et applications", "Sites professionnels et applications web conçus pour convertir et servir vos utilisateurs."],
  ["Automatisation et IA", "Raccordement de vos outils, automatisations et usages IA mesurés sur vos gains réels."],
  ["Suivi de projet", "Demande qualifiée, proposition, jalons et livrables suivis dans votre espace entreprise."],
];

export default function SolutionsTechnologiquesPage() {
  return (
    <main className="min-h-screen bg-[#081625] px-5 py-16 text-white md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e2c68d]">← Recrutement Privé</Link>
        <PoleLogo pole={2} className="mt-10 h-36 w-36" />
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.22em] text-[#c7a15a]">Pôle 2 · Solutions technologiques</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">Vos outils numériques, conçus pour votre activité</h1>
        <p className="mt-5 max-w-3xl text-sm leading-7 text-white/70">Déposez une demande qualifiée depuis votre compte entreprise : budget indicatif, délai souhaité, utilisateurs et fonctionnalités clés. Vous recevez une proposition suivie dans votre espace, sans engagement et avec des conditions établies par devis.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {offers.map(([title, text]) => (
            <article key={title} className="border border-white/15 bg-white/5 p-6">
              <h2 className="font-serif text-xl">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-white/70">{text}</p>
            </article>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/inscription/entreprise" className="bg-[#c7a15a] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#081625] hover:bg-[#dfc184]">Déposer ma demande qualifiée →</Link>
          <Link href="/contact" className="border border-white/60 px-6 py-3 text-[10px] font-bold uppercase tracking-[0.16em] hover:border-[#c7a15a] hover:text-[#e2c68d]">Parler de mon projet →</Link>
        </div>
      </div>
    </main>
  );
}

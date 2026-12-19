import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS_DOMAINS } from "@/lib/apport-affaires/business";
import { POLE4_CONFIDENTIALITY_NOTICE, getPole4CommercialEmail, pole4CommercialMailto } from "@/lib/apport-affaires/contact";
import PoleLogo from "@/app/components/PoleLogo";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata(
  "/apport-affaires",
  "Apporteur d'affaires & développement commercial — Recrutement Privé",
  "Pôle 4 de Recrutement Privé : apporteur d'affaires, prospection B2B, fournisseurs, partenariats, investissements, rentabilité et transformation numérique. Besoins et offres rapprochés avec un matching expliqué, validé par un humain, en toute discrétion.",
);

const steps = [
  ["1", "Vous présentez un besoin ou une offre", "Entreprise, fournisseur, partenaire, investisseur ou apporteur : décrivez le dossier, son secteur, son pays et ce que vous cherchez. Rien n'est publié, rien n'est transmis sans votre accord."],
  ["2", "Nous qualifions et vérifions", "Provenance, niveau de vérification et potentiel sont tracés. Les coordonnées ne sont jamais inventées ni commercialisées."],
  ["3", "Le matching explique, l'humain décide", "Chaque rapprochement besoin/offre est classé avec ses raisons et ses écarts. Aucun contact, aucune mise en relation sans validation humaine du cabinet."],
  ["4", "Nous suivons jusqu'à la clôture", "Proposition, négociation, contrat, réalisation, facturation et paiement : chaque étape est suivie, les conditions financières sont contractualisées avant l'opération."],
] as const;

export default function ApportAffairesPage() {
  const commercialEmail = getPole4CommercialEmail();
  return (
    <main className="bg-[#f8fafc] text-[#081625]">
      <section className="bg-[#081625] px-5 py-16 text-white md:px-10 md:py-24" aria-labelledby="pole4-heading">
        <div className="mx-auto max-w-6xl">
          <PoleLogo pole={4} className="mb-8 h-40 w-40" />
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F97316]">
            Pôle 4 · Apporteur d&apos;affaires & développement commercial
          </p>
          <h1 id="pole4-heading" className="mt-4 max-w-3xl font-serif text-4xl leading-tight md:text-6xl">
            Vos prochaines affaires, rapprochées et suivies jusqu&apos;au paiement.
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-white/75">
            Au même niveau d&apos;exigence que notre cabinet de recrutement, le Pôle 4 développe votre
            activité : prospection B2B, fournisseurs et import-export, partenariats, investissements,
            rentabilité et transformation numérique — en France, en Europe et à l&apos;international.
            Chaque opportunité est qualifiée, rapprochée avec un matching expliqué, puis pilotée par
            le cabinet jusqu&apos;à sa clôture.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/inscription/entreprise" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">
              Présenter un besoin d&apos;entreprise →
            </Link>
            <Link href="/inscription" className="inline-flex min-h-11 items-center border border-white/60 px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-white">
              Devenir apporteur d&apos;affaires →
            </Link>
            <Link href="/espace/apporteur" className="inline-flex min-h-11 items-center px-2 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white/80 underline decoration-[#F97316] underline-offset-4 hover:text-white focus:outline-none focus:ring-2 focus:ring-white">
              J&apos;ai déjà un compte : ouvrir mon espace apporteur
            </Link>
          </div>
          <p className="mt-5 text-sm leading-6 text-white/60">
            Conditions financières définies et contractualisées avant chaque opération — aucun tarif
            public, aucune commission appliquée sans accord écrit.
          </p>
          <p className="mt-4 max-w-3xl border-l-4 border-[#F97316] bg-white/5 px-4 py-3 text-sm leading-6 text-white/85">
            <strong>En toute discrétion.</strong> {POLE4_CONFIDENTIALITY_NOTICE}
            {commercialEmail && (
              <> Vous préférez écrire d&apos;abord ? Canal commercial discret :{" "}
                <a href={pole4CommercialMailto(commercialEmail)} className="font-bold text-white underline decoration-[#F97316] underline-offset-4 hover:text-[#F97316]">
                  {commercialEmail}
                </a>.</>
            )}
          </p>
        </div>
      </section>

      <section className="px-5 py-14 md:px-10" aria-labelledby="pole4-domains">
        <div className="mx-auto max-w-6xl">
          <h2 id="pole4-domains" className="font-serif text-3xl md:text-4xl">Sept domaines, un seul pilotage</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BUSINESS_DOMAINS.map((domain) => (
              <article key={domain.code} className="border border-slate-200 bg-white p-6 shadow-sm">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Domaine {domain.code}</span>
                <h3 className="mt-3 font-serif text-xl">{domain.label}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{domain.text}</p>
              </article>
            ))}
            <article className="border-2 border-[#F97316] bg-[#081625] p-6 text-white shadow-lg">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Votre dossier</span>
              <h3 className="mt-3 font-serif text-xl">Un besoin, une offre, un partenaire à trouver ?</h3>
              <p className="mt-2 text-sm leading-6 text-white/80">
                Déclarez-le en quelques minutes. Le cabinet le qualifie, cherche les rapprochements
                pertinents et vous propose les mises en relation — jamais l&apos;inverse.
              </p>
              <Link href="/inscription/entreprise" className="mt-5 inline-flex min-h-11 items-center bg-[#F97316] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">
                Commencer →
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-14 md:px-10" aria-labelledby="pole4-steps">
        <div className="mx-auto max-w-6xl">
          <h2 id="pole4-steps" className="font-serif text-3xl md:text-4xl">Comment ça marche</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(([number, title, text]) => (
              <li key={number} className="border border-slate-200 p-6">
                <span aria-hidden="true" className="font-serif text-3xl text-[#F97316]">{number}</span>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </li>
            ))}
          </ol>

          <section aria-labelledby="pole4-matching" className="mt-10 border border-slate-200 bg-[#f8fafc] p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="pole4-matching" className="font-serif text-2xl">À quoi ressemble un matching commercial ?</h3>
              <span className="border border-slate-300 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Exemple illustratif · données fictives
              </span>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="border border-slate-200 bg-white p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Besoin déclaré</p>
                <h4 className="mt-2 font-semibold">Distributeur recherché — produits alimentaires</h4>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                  <li>• Domaine B · fournisseurs et commercialisation</li>
                  <li>• Secteur agroalimentaire, marché français</li>
                  <li>• Partenariat de distribution, mots-clés : distribution, grande distribution</li>
                </ul>
              </div>
              <div className="border border-slate-200 bg-white p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Offre rapprochée, raisons et écarts</p>
                <h4 className="mt-2 font-semibold">Réseau de distribution — score expliqué</h4>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                  <li>• Raisons : même domaine, même secteur, même pays, mot-clé commun « distribution »</li>
                  <li>• Écart à vérifier : capacité logistique non encore confirmée</li>
                  <li>• Décision : mise en relation proposée au cabinet, aucun contact automatique</li>
                </ul>
              </div>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Cet exemple explique la méthode ; il ne constitue ni un témoignage client, ni une
              promesse de résultat, ni une affaire réelle.
            </p>
          </section>
        </div>
      </section>

      <section className="px-5 py-14 md:px-10" aria-labelledby="pole4-actors">
        <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-2">
          <article className="border border-slate-200 bg-white p-7">
            <h2 id="pole4-actors" className="font-serif text-2xl">Entreprises : développez sans disperser vos équipes</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Prospection, fournisseurs, partenaires, reprise ou rentabilité : confiez le dossier,
              suivez son avancement dans votre espace, et ne rencontrez que des interlocuteurs
              qualifiés et validés par le cabinet.
            </p>
            <Link href="/inscription/entreprise" className="mt-5 inline-flex min-h-11 items-center bg-[#081625] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#12283f] focus:outline-none focus:ring-2 focus:ring-[#F97316]">
              Créer mon compte entreprise →
            </Link>
          </article>
          <article className="border border-slate-200 bg-white p-7">
            <h2 className="font-serif text-2xl">Apporteurs : valorisez votre réseau, en toute confidentialité</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Déclarez vos opportunités dans un espace cloisonné, suivez chaque dossier et vos
              commissions prévisionnelles, validées et payées. Votre espace ne donne accès ni aux
              dossiers du cabinet, ni à ceux des autres apporteurs. L&apos;activation du profil est
              validée par le cabinet.
            </p>
            <Link href="/inscription" className="mt-5 inline-flex min-h-11 items-center border border-[#F97316] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[#c94f0a] hover:bg-[#F97316] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]">
              Demander mon espace apporteur →
            </Link>
          </article>
        </div>
        <p className="mx-auto mt-8 max-w-6xl border-l-4 border-[#F97316] bg-white px-5 py-4 text-sm leading-6 text-slate-600">
          <strong className="text-[#081625]">Cadre :</strong> les opérations réglementées
          (notamment investissement, acquisition et cession) sont traitées avec les professionnels
          habilités requis. Aucune promesse de rendement, de financement ou de résultat n&apos;est
          formulée sur cette page ; chaque dossier fait l&apos;objet d&apos;une étude et d&apos;un
          accord écrit préalable.
        </p>
      </section>
    </main>
  );
}

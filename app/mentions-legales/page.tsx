import Link from "next/link";

// Projet de mentions légales à valider par l'OWNER avant fusion/publication :
// faits vérifiés (avis SIRENE et attestation RNE du 16/12/2026), champs restant
// à compléter marqués explicitement. Voir docs/legal/MENTIONS-LEGALES-PROJET.md.
const sections = [
  {
    title: "Éditeur du site",
    body: (
      <>
        <p>
          Recrutement Privé — chasseur de tête, agence internationale de recrutement.
        </p>
        <p>
          Éditeur : WAFWANA WA KALAMBA, entrepreneur individuel.
          <br />
          SIREN : 521 880 005 — SIRET du siège : 521 880 005 00033.
          <br />
          Adresse : 13, résidence des Cascades, 59230 Saint-Amand-les-Eaux, France.
          <br />
          Numéro de TVA intracommunautaire : aucun pour l’instant (entreprise individuelle).
          <br />
          Contact :{" "}
          <a className="text-[#f97316] underline" href="mailto:contact@recrutement-prive.com">
            contact@recrutement-prive.com
          </a>
          <br />
          Directeur de la publication : [À COMPLÉTER PAR L’ÉDITEUR]
        </p>
      </>
    ),
  },
  {
    title: "Hébergement",
    body: (
      <p>
        [À COMPLÉTER PAR L’ÉDITEUR : nom, raison sociale, adresse et téléphone de
        l’hébergeur du site.]
      </p>
    ),
  },
  {
    title: "Activité",
    body: (
      <p>
        Recrutement Privé exerce une activité de chasseur de tête : recherche et
        présentation de profils, notamment rares et internationaux, pour le compte
        d’entreprises clientes, avec validation humaine des mises en relation.
      </p>
    ),
  },
  {
    title: "Propriété intellectuelle",
    body: (
      <p>
        L’ensemble des contenus du site (textes, visuels, identité, structure) est
        protégé. Toute reproduction sans autorisation écrite préalable est interdite,
        hors usages autorisés par la loi.
      </p>
    ),
  },
  {
    title: "Responsabilité",
    body: (
      <p>
        Les informations publiées sur ce site sont fournies à titre informatif. Les
        contenus doivent être vérifiés avant toute décision professionnelle ou
        contractuelle.
      </p>
    ),
  },
  {
    title: "Données personnelles",
    body: (
      <p>
        Les données transmises via le site sont utilisées uniquement pour traiter la
        demande ou fournir le service. Pour le détail des traitements et de vos droits,
        consultez la{" "}
        <Link href="/politique-confidentialite" className="text-[#f97316] underline">
          politique de confidentialité
        </Link>
        .
      </p>
    ),
  },
];

export default function MentionsLegalesPage() {
  return (
    <main className="min-h-screen bg-[#0b0b0b] px-5 py-14 text-white md:px-8 md:py-20">
      <article className="mx-auto max-w-4xl border border-white/10 bg-[#111] p-7 md:p-12">
        <Link href="/" className="text-sm font-semibold text-[#f97316] hover:underline">
          ← Recrutement Privé
        </Link>
        <p className="mt-10 text-[10px] uppercase tracking-[0.3em] text-[#f97316]">
          Informations légales
        </p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">Mentions légales</h1>
        <div className="mt-10 space-y-9">
          {sections.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="text-xl font-semibold text-white">{section.title}</h2>
              <div className="space-y-3 text-sm leading-7 text-white/65">{section.body}</div>
            </section>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap gap-5 border-t border-white/10 pt-6 text-sm">
          <Link href="/politique-confidentialite" className="text-[#f97316] underline">
            Politique de confidentialité
          </Link>
          <a href="mailto:contact@recrutement-prive.com" className="text-[#f97316] underline">
            Contacter Recrutement Privé
          </a>
        </div>
      </article>
    </main>
  );
}

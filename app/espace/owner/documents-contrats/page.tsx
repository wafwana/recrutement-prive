import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import BackButton from "@/components/navigation/BackButton";

export const dynamic = "force-dynamic";

const MODELES = [
  "Équipe — salarié", "Équipe — consultant", "Apporteur d'affaires (Pôle 4)",
  "Convention candidat", "Entreprise cliente (Pôle 1)", "Partenaire",
  "Sous-traitant / DPA RGPD", "Formation (Pôle 3)",
  "Solutions technologiques (Pôle 2)", "Accord de partenariat",
  "Dossier agence — fiche de suivi contrat",
  "Clause équipe RGPD / confidentialité",
  "Contrats CDD par poste (7 modèles)", "Contrats CDI par poste (7 modèles)",
  "Alternance — contrat d'apprentissage",
  "Alternance — contrat de professionnalisation",
  "Étudiant — convention de stage",
  "Étudiant — job étudiant",
  "Contrat saisonnier",
  "Contrat à temps partiel (CDI/CDD)",
  "Intérim — contrat de mission (via ETT habilitée)",
  "Freelance / prestation de services",
  "Portage salarial",
  "Contrat intermittent (CDII)",
  "Contrat de chantier ou d'opération",
  "Contrat d'insertion (PEC / CUI / IAE)",
];

// Dossiers agence intégrés, OWNER seul : modèles de contrats préparés,
// jamais présentés comme validés. Validation juriste + OWNER avant usage.
export default async function OwnerDocumentsContratsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || session?.user?.role !== "OWNER") redirect("/connexion");
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (owner?.role !== "OWNER") redirect("/espace");

  return (
    <section className="mx-auto w-[min(1100px,calc(100%-32px))] py-10 md:py-14">
      <BackButton />
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Documents & contrats</p>
      <h1 className="mt-3 font-serif text-4xl text-white">Modèles de contrats agence</h1>
      <section aria-label="Que faire maintenant" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-5">
        <h2 className="font-serif text-2xl text-white">👉 Que faire maintenant ?</h2>
        <p className="mt-2 text-sm leading-6 text-white/80">
          {MODELES.length} familles de modèles préparées dans le dépôt (<code>docs/legal/modeles-contrats/</code>),
          index <code>README-INDEX-TOUS-TYPES.md</code> : CDD, CDI, alternance, étudiants et tous types.
          Donnez les heures, le salaire légal est calculé, le contrat adapté est sorti.
          Clauses RGPD/confidentialité toutes agences et plateformes, sanction et poursuites
          à valider par un juriste. Aucun montant inventé, aucun modèle présenté comme validé.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/espace/owner/facturation" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">🧾 Facturation</Link>
          <Link href="/espace/owner/crm" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">🏢 Entreprises / dossiers</Link>
          <Link href="/espace/owner" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Retour espace OWNER</Link>
        </div>
      </section>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {MODELES.map((m) => (
          <article key={m} className="border border-white/10 p-5">
            <h2 className="font-serif text-xl text-white">{m}</h2>
            <p className="mt-2 text-sm text-amber-200">⚠️ Modèle non validé — validation juriste + OWNER avant signature.</p>
            <p className="mt-1 text-sm text-white/55">RGPD, confidentialité toutes agences/plateformes, journalisation des accès, révocation immédiate, sanction incontournable quel que soit le rang.</p>
          </article>
        ))}
      </div>
    </section>
  );
}

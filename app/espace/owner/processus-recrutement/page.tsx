import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import BackButton from "@/components/navigation/BackButton";

export const dynamic = "force-dynamic";

const ETAPES = [
  { n: "1", titre: "Offres trouvées par Ines, traduites en français", texte: "Chaque offre trouvée est présentée en français, dossier détaillé : poste, entreprise, lieu, source et date. Vous acceptez ou refusez.", href: "/espace/owner/ines/trouvailles", bouton: "Voir les offres trouvées" },
  { n: "2", titre: "Candidats trouvés et matchés, score expliqué", texte: "Le matching explique chaque score, les points forts et les écarts. Aucun candidat inventé, aucune identité exposée.", href: "/espace/owner/matching", bouton: "Voir le matching expliqué" },
  { n: "3", titre: "Dossiers en cours : où ils sont", texte: "Chaque acceptation crée un dossier et lance le processus. Suivez l'étape et la prochaine action de chaque dossier.", href: "/espace/owner/alertes-ines", bouton: "Suivre les dossiers" },
  { n: "4", titre: "Trois candidats anonymisés proposés", texte: "Trois candidats anonymisés sont proposés à l'entreprise, avec la proposition et le contrat. L'entreprise choisit un seul candidat à la fois.", href: "/espace/presentations", bouton: "Voir les propositions" },
  { n: "5", titre: "Vous surveillez, puis vous lancez l'envoi", texte: "Rien ne part sans vous : vous relisez le candidat anonymisé et la proposition, puis vous lancez la procédure d'envoi à l'entreprise.", href: "/espace/owner/contacts-securises", bouton: "Lancer l'envoi sécurisé" },
  { n: "6", titre: "Réponse suivie, relance si ça ne convient pas", texte: "La réponse de l'entreprise est suivie dans le dossier. Si le candidat ne convient pas, on relance un autre candidat.", href: "/espace/owner/crm", bouton: "Suivre les réponses" },
  { n: "7", titre: "Garantie remplacement", texte: "Si le candidat choisi ne convient pas, un autre candidat anonymisé est proposé en remplacement, un seul à la fois, jusqu'à validation.", href: "/espace/owner/matching", bouton: "Proposer un remplaçant" },
];

// Circuit OWNER bout en bout, aucun cul-de-sac : chaque étape rebondit
// vers l'action rentable suivante. OWNER seul, journalisation existante.
export default async function OwnerProcessusRecrutementPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || session?.user?.role !== "OWNER") redirect("/connexion");
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (owner?.role !== "OWNER") redirect("/espace");

  return (
    <section className="mx-auto w-[min(1100px,calc(100%-32px))] py-10 md:py-14">
      <BackButton />
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Processus recrutement</p>
      <h1 className="mt-3 font-serif text-4xl text-white">Le circuit complet, étape par étape</h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-white/65">
        Offre trouvée et traduite → candidats matchés expliqués → trois candidats anonymisés →
        vous lancez l'envoi → réponse suivie → remplacement garanti si ça ne convient pas.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {ETAPES.map((e) => (
          <article key={e.n} className="border border-white/10 p-5">
            <p className="text-[10px] uppercase tracking-wider text-[#F97316]">Étape {e.n}</p>
            <h2 className="mt-2 font-serif text-xl text-white">{e.titre}</h2>
            <p className="mt-2 text-sm leading-6 text-white/60">{e.texte}</p>
            <Link href={e.href} className="mt-4 inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">{e.bouton} →</Link>
          </article>
        ))}
      </div>
    </section>
  );
}

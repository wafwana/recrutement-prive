import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";

const spaces = [
  { href: "/espace/owner", role: "OWNER", eyebrow: "Espace Owner", title: "Pilotez toute la plateforme.", text: "Cockpit global, utilisateurs, activité recrutement, sourcing, matching, paramètres et pilotage commercial." },
  { href: "/espace/admin", role: "ADMIN", eyebrow: "Espace administration", title: "Administrez la plateforme.", text: "Utilisateurs, contenus, statistiques et configuration opérationnelle." },
  { href: "/espace/candidat", role: "CANDIDAT", eyebrow: "Espace candidat", title: "Pilotez votre parcours.", text: "Profil, candidatures, documents et échanges réunis dans un espace confidentiel." },
  { href: "/espace/entreprise", role: "ENTREPRISE", eyebrow: "Espace entreprise", title: "Pilotez vos recrutements.", text: "Offres, profils proposés et suivi des missions dans une interface simple et claire." },
  { href: "/espace/consultant", role: "CONSULTANT", eyebrow: "Espace consultant", title: "Centralisez votre activité.", text: "Pipeline, candidats, entreprises, rendez-vous et reporting au même endroit." },
  { href: "/espace/assistant-ia", role: "ASSISTANT_IA_TECHNIQUE", eyebrow: "Assistant IA technique", title: "Lecture et préparation, sous validation OWNER.", text: "Candidats, vivier, offres et entreprises en lecture ; aucune action sensible sans validation de l'OWNER." },
];

export default async function EspacePage() {
  const session = await auth();
  if (!session?.user) redirect("/connexion");

  const allowed = spaces.filter((space) => session.user.role === space.role || (session.user.role === "ADMIN" && space.role !== "OWNER") || (session.user.role === "OWNER" && space.role === "CANDIDAT"));

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-20 md:w-[min(1180px,calc(100%-72px))] md:py-28">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Accès métiers</p>
          <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-tight sm:text-6xl">Un espace pensé pour chaque acteur du recrutement.</h1>
          <p className="mt-7 max-w-2xl text-base leading-8 text-white/55">Bienvenue{session.user.name ? ` ${session.user.name}` : ""}. Choisissez votre environnement.</p>
        </div>
        <SignOutButton />
      </div>

      <div className="mt-14 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
        {allowed.map((space) => (
          <Link key={space.href} href={space.href} className="group bg-[#111] p-8 transition hover:bg-[#151515]">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">{space.eyebrow}</span>
            <h2 className="mt-10 font-serif text-3xl leading-tight">{space.title}</h2>
            <p className="mt-5 text-sm leading-7 text-white/50">{space.text}</p>
            <span className="mt-10 inline-block text-[10px] uppercase tracking-[0.22em] text-white/70 transition group-hover:text-[#c7a15a]">Accéder →</span>
          </Link>
        ))}
        {session.user.role === "OWNER" ? (
          <Link href="/espace/owner/apport-affaires" className="group border-2 border-[#F97316] bg-[#081625] p-8 transition hover:bg-[#0d1d30] focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#F97316]">Pôle 4 · Cockpit OWNER</span>
            <h2 className="mt-10 font-serif text-3xl leading-tight">Pilotez vos affaires et vos revenus.</h2>
            <p className="mt-5 text-sm leading-7 text-white/60">Apport d’affaires au même niveau que le recrutement : opportunités, matching expliqué, commissions et encaissements.</p>
            <span className="mt-10 inline-block text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Accéder →</span>
          </Link>
        ) : session.user.role !== "ADMIN" ? (
          <Link href="/espace/apporteur" className="group border-2 border-[#F97316] bg-[#081625] p-8 transition hover:bg-[#0d1d30] focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <span className="text-[10px] uppercase tracking-[0.25em] text-[#F97316]">Pôle 4 · Espace apporteur</span>
            <h2 className="mt-10 font-serif text-3xl leading-tight">Valorisez votre réseau d’affaires.</h2>
            <p className="mt-5 text-sm leading-7 text-white/60">Déclarez vos opportunités dans un espace cloisonné et suivez vos commissions prévisionnelles, validées et payées.</p>
            <span className="mt-10 inline-block text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Accéder →</span>
          </Link>
        ) : null}
      </div>
    </section>
  );
}

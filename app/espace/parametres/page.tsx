import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  NOTIFICATION_CATEGORY_LABELS,
  effectiveNotificationPreferences,
  isAccountSettingsRole,
  maskEmail,
} from "@/lib/account/settings";
import { accountSettingsStore } from "@/lib/account/settings-store";
import { NOTIFICATION_CATEGORIES } from "@/lib/notifications/service";
import ParametresClient from "./ParametresClient";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
  CANDIDAT: "Candidat",
  ENTREPRISE: "Entreprise",
};

export default async function ParametresPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");
  if (!isAccountSettingsRole(session.user.role)) redirect("/espace");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      candidat: { select: { status: true } },
      companyLinks: {
        select: { role: true, company: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  // Fail-closed : compte absent, inactif ou rôle différent de la session.
  if (!user || user.status !== "ACTIVE" || user.role !== session.user.role) redirect("/espace");

  const [storedPreferences, rgpdRequests] = await Promise.all([
    accountSettingsStore.getPreferences(session.user.id),
    accountSettingsStore.listRgpdRequests(session.user.id),
  ]);
  const preferences = effectiveNotificationPreferences(storedPreferences);
  const categories = NOTIFICATION_CATEGORIES.map((category) => ({
    category,
    ...NOTIFICATION_CATEGORY_LABELS[category],
  }));
  const isCandidate = user.role === "CANDIDAT";

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 md:w-[min(1180px,calc(100%-72px))] md:py-16">
      <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">
        {isCandidate ? "Espace candidat" : "Espace entreprise"}
      </p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Paramètres du compte</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-white/55">
        Notifications, confidentialité et demandes relatives à vos données. Ces réglages ne
        concernent que votre compte connecté.
      </p>

      <section aria-labelledby="compte-title" className="mt-10 border border-white/10 p-5 sm:p-7">
        <h2 id="compte-title" className="font-serif text-2xl">
          Informations du compte
        </h2>
        <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-[0.14em] text-white/45">Type de compte</dt>
            <dd className="mt-1 text-white">{ROLE_LABELS[user.role] ?? user.role}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.14em] text-white/45">Adresse email</dt>
            <dd className="mt-1 text-white">{maskEmail(user.email)}</dd>
            <dd className="mt-1 text-xs text-white/45">
              {user.emailVerified ? "Adresse vérifiée" : "Vérification d'adresse non enregistrée"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.14em] text-white/45">Compte créé le</dt>
            <dd className="mt-1 text-white">
              {user.createdAt.toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-[0.14em] text-white/45">
              {isCandidate ? "Profil candidat" : "Entreprise(s) associée(s)"}
            </dt>
            <dd className="mt-1 text-white">
              {isCandidate
                ? user.candidat
                  ? "Profil enregistré"
                  : "Profil à compléter dans votre espace candidat"
                : user.companyLinks.length > 0
                  ? user.companyLinks.map((link) => link.company.name).join(", ")
                  : "Aucune entreprise associée pour le moment"}
            </dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/mot-de-passe-oublie"
            className="inline-flex min-h-11 items-center border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:border-[#c7a15a]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Changer mon mot de passe (lien sécurisé par email)
          </Link>
          <Link
            href={isCandidate ? "/espace/candidat" : "/espace/entreprise"}
            className="inline-flex min-h-11 items-center border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:border-[#c7a15a]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Retour à mon espace
          </Link>
        </div>
      </section>

      <section aria-labelledby="confidentialite-title" className="mt-10 border border-white/10 p-5 sm:p-7">
        <h2 id="confidentialite-title" className="font-serif text-2xl">
          Confidentialité et visibilité
        </h2>
        {isCandidate ? (
          <div className="mt-3 max-w-3xl space-y-3 text-sm leading-7 text-white/60">
            <p>
              Votre profil n&apos;est pas public : il n&apos;existe pas d&apos;annuaire public de
              candidats et vos coordonnées ne sont jamais affichées aux entreprises. Les
              présentations sont anonymes ; votre identité n&apos;est révélée que dans le cadre
              prévu par la plateforme, avec votre consentement explicite lorsque celui-ci est
              requis.
            </p>
            <p>
              Il n&apos;existe actuellement pas de réglage de visibilité supplémentaire à activer
              ou désactiver : l&apos;anonymat ci-dessus s&apos;applique par défaut à tous les
              comptes candidats. Pour modifier le contenu de votre profil, utilisez votre espace
              candidat.
            </p>
          </div>
        ) : (
          <div className="mt-3 max-w-3xl space-y-3 text-sm leading-7 text-white/60">
            <p>
              Les profils candidats vous sont présentés de façon anonyme : ni leur identité ni
              leurs coordonnées ne sont visibles avant les étapes prévues par la plateforme et
              les consentements requis. Symétriquement, votre identité d&apos;entreprise
              n&apos;est pas divulguée au candidat lors d&apos;une présentation anonyme.
            </p>
            <p>
              Il n&apos;existe actuellement pas de réglage de visibilité supplémentaire pour les
              comptes entreprise : ces protections s&apos;appliquent par défaut.
            </p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/politique-confidentialite" className="text-[#f1ce8b] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]">
            Politique de confidentialité
          </Link>
          <Link href="/mentions-legales" className="text-[#f1ce8b] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]">
            Mentions légales
          </Link>
        </div>
      </section>

      <ParametresClient categories={categories} initialPreferences={preferences} />

      <section aria-labelledby="demandes-title" className="mt-10 border border-white/10 p-5 sm:p-7">
        <h2 id="demandes-title" className="font-serif text-2xl">
          Mes demandes RGPD enregistrées
        </h2>
        {rgpdRequests.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-white/55">
            Aucune demande d&apos;export ou de suppression n&apos;a encore été enregistrée pour
            votre compte.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 text-sm">
            {rgpdRequests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <span>
                  {request.action === "RGPD_DELETION_REQUESTED"
                    ? "Demande de suppression"
                    : "Demande d'export de données"}
                </span>
                <span className="text-white/50">
                  Enregistrée le{" "}
                  {request.createdAt.toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  — traitement humain, délai cible d&apos;un mois
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { recordTechnicalIncident } from "@/lib/monitoring/incident-history";
import OwnerLogoutButton from "./OwnerLogoutButton";
import PoleLogo from "@/app/components/PoleLogo";
import { dossiersEpingles, rechercherDossiers } from "@/lib/owner/recherche-globale";

const applicationLabels: Record<string, string> = {
  SUBMITTED: "Soumises",
  REVIEWING: "En étude",
  INTERVIEW: "Entretiens",
  SHORTLISTED: "Présélection",
  REJECTED: "Refusées",
  HIRED: "Recrutées",
};

export default async function OwnerPage({ searchParams }: { searchParams: Promise<{ entreprise?: string; q?: string }> }) {
  const params = await searchParams;
  const entrepriseId = params.entreprise;
  const requete = (params.q ?? "").trim();
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user?.id || role !== "OWNER") redirect("/connexion");

  const [users, candidates, documents, companies, jobs, applications, pendingPresentations, sourcedCandidates, settings, owner] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, email: true, role: true, createdAt: true } }),
    prisma.user.count({ where: { role: "CANDIDAT", status: "ACTIVE" } }),
    prisma.candidateDocument.count(),
    prisma.company.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { members: true, jobs: true } } } }),
    prisma.job.findMany({ orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, title: true, status: true, company: { select: { name: true } }, updatedAt: true } }),
    prisma.application.findMany({ orderBy: { updatedAt: "desc" }, take: 200, select: { id: true, status: true, createdAt: true, updatedAt: true } }),
    prisma.application.count({ where: { presentations: { none: {} }, status: { notIn: ["REJECTED", "HIRED"] } } }),
    prisma.sourcedCandidate.findMany({ orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, name: true, source: true, status: true, matchingScore: true, updatedAt: true } }),
    prisma.systemSetting.count(),
    prisma.user.findFirst({ where: { role: "OWNER" }, select: { name: true, email: true } }),
  ]);

  const openJobs = jobs.filter((job) => job.status === "OPEN").length;
  const activeCompanies = companies.filter((company) => company._count.jobs > 0).length;
  const highMatches = sourcedCandidates.filter((candidate) => (candidate.matchingScore ?? 0) >= 80).length;
  const pendingSourcing = sourcedCandidates.filter((candidate) => ["DETECTED", "REVIEWING"].includes(candidate.status)).length;
  const statusCounts = Object.keys(applicationLabels).map((status) => ({ status, count: applications.filter((item) => item.status === status).length }));

  return (
    <section className="mx-auto w-[min(1280px,calc(100%-40px))] py-12 md:w-[min(1280px,calc(100%-72px))] md:py-20">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-[#c7a15a]">Owner · Cockpit de pilotage</p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl">Vue complète de Recrutement Privé.</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-white/50">Données opérationnelles consolidées depuis PostgreSQL. Cet espace est réservé au pilotage global et à la supervision de la plateforme.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/espace/owner/incidents" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Historique incidents</Link>
          <Link href="/espace/owner/archivage" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Archive Centralisée</Link>
          <Link href="/espace/owner/cv-matching" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">CV & Matching transversal</Link>
          <Link href="/espace/documents/cv-library" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65">Bibliothèque CV</Link>
          <Link href="/espace/owner/cv-intake" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Intégrer les CV réels</Link>
          <Link href="/espace/owner/metiers" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Métiers & dossiers</Link>
          <Link href="/espace/owner/sourcing" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Sourcing automatique</Link>
          <Link href="/espace/owner/recherche-proactive" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Recherche proactive de candidats</Link>
          <Link href="/espace/owner/entreprises/nouvelle" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Rentrer une entreprise</Link>
          <Link href="/espace/owner/offres/nouvelle" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Rentrer une offre</Link>
          <Link href="/espace/owner/partenaires" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Partenaires & Sources</Link>
          <Link href="/espace/owner/contacts-securises" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Outreach & Contacts sécurisés</Link>
          <Link href="/espace/owner/crm" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">CRM commercial · Pôle 1</Link>
          <Link href="/espace/owner/crm/carte" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f1ce8b] hover:bg-[#c7a15a]/20">Cartographie mondiale · Pôle 1</Link>
          <Link href="/espace/owner/offres-vivier" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Vivier des offres</Link>
          <Link href="/espace/owner/sorties-argent" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Registre — Sorties d’argent</Link>
          <Link href="/espace/owner/pre-comptabilite" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65">Pré-comptabilité</Link>
          <Link href="/espace/owner/admins" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65">Gérer les ADMIN</Link>
          <Link href="/espace/owner/consultants" className="border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-white/65">Gérer les CONSULTANTS</Link>
          <Link href="/owner/permissions" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Gestion des permissions</Link>
          <Link href="/espace/owner/prestations-tarifs" className="border border-[#c7a15a]/50 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Prestations & tarifs</Link>
          <Link href="/espace/owner/facturation" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Honoraires & facturation</Link>
          <OwnerLogoutButton />
          <span className="border border-[#c7a15a]/30 px-4 py-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">{role}</span>
        </div>
      </div>

      <section aria-label="Retrouver et diriger" className="mt-6 border-2 border-[#F97316] bg-[#0b0f14] p-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">🎯 Retrouver et diriger — dès l’entrée</p>
        <h2 className="mt-2 font-serif text-2xl text-white">Que voulez-vous retrouver ou lancer maintenant ?</h2>
        <form method="get" action="/espace/owner" className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input name="q" defaultValue={requete} placeholder="Tapez un nom, une entreprise, un métier, une ville… ex. Cigognes, aide chef, cuisine" className="min-h-12 flex-1 border border-white/20 bg-[#111] px-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#F97316]" />
          <button type="submit" className="min-h-12 bg-[#F97316] px-6 text-sm font-bold text-white hover:bg-[#e85b0b]">🔎 Rechercher</button>
        </form>
        {requete && (() => {
          const resultats = rechercherDossiers(requete, {
            jobs: jobs.map((j) => ({ id: j.id, title: j.title, companyName: j.company.name })),
            companies: companies.map((c) => ({ id: c.id, name: c.name })),
            users: users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })),
            sourced: sourcedCandidates.map((s) => ({ id: s.id, name: s.name, source: s.source })),
          });
          return (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-white/70">{resultats.length} résultat(s) pour « {requete} »</p>
              {resultats.map((r, i) => (
                <Link key={i} href={r.href} className="flex flex-col gap-1 border border-[#F97316]/40 bg-[#111] p-4 hover:border-[#F97316] sm:flex-row sm:items-center sm:justify-between">
                  <span><span className="block text-sm font-semibold text-white">{r.titre}</span><span className="mt-1 block text-xs text-white/50">{r.detail}</span></span>
                  <span className="shrink-0 text-xs font-bold text-[#F97316]">{r.action} →</span>
                </Link>
              ))}
              {resultats.length === 0 && <p className="border border-white/10 p-4 text-sm text-white/55">Rien trouvé avec ces mots. <Link href="/espace/owner/ines/trouvailles" className="text-[#F97316] underline">Ouvrir Ines · Trouvailles</Link> ou <Link href="/espace/owner/recherche-proactive" className="text-[#F97316] underline">lancer une recherche proactive</Link> — jamais un cul-de-sac.</p>}
            </div>
          );
        })()}
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">📌 Dossiers prioritaires épinglés</p>
            <div className="mt-2 space-y-2">
              {dossiersEpingles().map((d, i) => (
                <Link key={i} href={d.href} className="block border border-[#c7a15a]/50 bg-[#111] p-4 hover:border-[#c7a15a]">
                  <span className="block text-sm font-semibold text-white">{d.titre}</span>
                  <span className="mt-1 block text-xs leading-5 text-white/50">{d.detail}</span>
                  <span className="mt-2 block text-xs font-bold text-[#F97316]">{d.action} →</span>
                </Link>
              ))}
              <Link href="/espace/owner/ines/trouvailles" className="block border border-white/10 bg-[#111] p-4 text-sm text-white/80 hover:border-[#F97316]/60">🎯 File prioritaire du jour — objectif 10 contrats <span className="font-bold text-[#F97316]">Accepter le lot →</span></Link>
              <Link href="/espace/owner/alertes-ines" className="block border border-white/10 bg-[#111] p-4 text-sm text-white/80 hover:border-[#F97316]/60">🔔 Alertes Ines — décisions à prendre <span className="font-bold text-[#F97316]">Accepter / Refuser →</span></Link>
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">🕘 Dossiers récents</p>
            <div className="mt-2 space-y-2">
              {jobs.slice(0, 5).map((job) => (
                <Link key={job.id} href="/espace/owner/offres-vivier" className="flex items-center justify-between gap-3 border border-white/10 bg-[#111] p-4 hover:border-[#F97316]/60">
                  <span className="text-sm text-white/85">{job.title} <span className="text-white/40">· {job.company.name}</span></span>
                  <span className="shrink-0 text-xs font-bold text-[#F97316]">Travailler →</span>
                </Link>
              ))}
              {companies.slice(0, 3).map((company) => (
                <Link key={company.id} href={`/espace/owner?entreprise=${company.id}#entreprises`} className="flex items-center justify-between gap-3 border border-white/10 bg-[#111] p-4 hover:border-[#F97316]/60">
                  <span className="text-sm text-white/85">{company.name} <span className="text-white/40">· {company._count.jobs} offre(s)</span></span>
                  <span className="shrink-0 text-xs font-bold text-[#F97316]">Ouvrir →</span>
                </Link>
              ))}
              {jobs.length === 0 && companies.length === 0 && <p className="border border-white/10 p-4 text-sm text-white/50">Aucun dossier récent. <Link href="/espace/owner/ines/trouvailles" className="text-[#F97316] underline">Voir les trouvailles Ines</Link>.</p>}
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Espace indépendant du Pôle 2" className="mt-6 border border-[#c7a15a]/30 bg-[#0b0f14] p-6 md:flex md:items-center md:justify-between md:gap-8">
        <div>
          <PoleLogo pole={2} className="mb-4 h-24 w-24" />
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#c7a15a]">Espace indépendant · Pôle 2</p>
          <h2 className="mt-2 font-serif text-2xl text-white">Solutions technologiques & plateformes sur mesure</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/55">Un environnement distinct pour la prospection technologique, les cahiers des charges, les propositions, les clients et le pilotage des projets. Ses dossiers et permissions restent séparés du Pôle 1.</p>
        </div>
        <Link href="/espace/owner/solutions-tech" className="mt-5 inline-flex min-h-11 shrink-0 items-center border border-[#c7a15a] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f1ce8b] hover:bg-[#c7a15a]/10 md:mt-0">Ouvrir le Pôle 2 →</Link>
      </section>
      <section aria-label="Espace indépendant du Pôle 3" className="mt-6 border border-[#F97316]/30 bg-[#0b0f14] p-6 md:flex md:items-center md:justify-between md:gap-8">
        <div>
          <PoleLogo pole={3} className="mb-4 h-24 w-24" />
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Espace indépendant · Pôle 3</p>
          <h2 className="mt-2 font-serif text-2xl text-white">Formation IA</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/55">Demandes entreprises à qualifier et candidatures formateurs à vérifier, transitions journalisées réservées à l’OWNER.</p>
        </div>
        <Link href="/espace/owner/formation-ia" className="mt-5 inline-flex min-h-11 shrink-0 items-center border border-[#F97316] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F97316] hover:bg-[#F97316]/10 md:mt-0">Ouvrir le Pôle 3 →</Link>
      </section>

      <section aria-label="Cockpit personnel du Pôle 4" className="mt-6 border-2 border-[#F97316] bg-[#081625] p-6 shadow-lg md:flex md:items-center md:justify-between md:gap-8">
        <div>
          <PoleLogo pole={4} className="mb-4 h-24 w-24" />
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">Pilier commercial · Pôle 4</p>
          <h2 className="mt-2 font-serif text-3xl text-white">Apporteur d’affaires & revenus</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/70">Au même niveau que le Pôle 1 : vos affaires personnelles et celles des apporteurs, actions du jour, relances, négociations, matching commercial expliqué, commissions à valider et à encaisser, indicateurs prévisionnel / contractuel / facturé / encaissé séparés.</p>
        </div>
        <Link href="/espace/owner/apport-affaires" className="mt-5 inline-flex min-h-11 shrink-0 items-center bg-[#F97316] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white md:mt-0">Ouvrir le cockpit Pôle 4 →</Link>
      </section>

      {owner && <div className="mt-6 border border-[#c7a15a]/20 bg-[#111] px-5 py-4 text-xs text-white/45">Compte Owner actif : <span className="text-white/75">{owner.name || "Owner Recrutement Privé"}</span> · {owner.email}</div>}


      <section aria-labelledby="owner-workflow-guide" className="mt-6 border border-[#F97316]/30 bg-[#0b0f14] p-6 md:p-7">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Guide de travail · mode d’emploi</p>
        <h2 id="owner-workflow-guide" className="mt-2 font-serif text-2xl">Par où commencer ?</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Suivez ce parcours pour retrouver facilement votre travail et éviter les doublons. Chaque rubrique a un rôle différent ; les scores aident à trier les profils, mais la décision finale reste humaine.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/espace/owner/cv-intake" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 1 · Ajouter</p>
            <h3 className="mt-2 text-sm font-semibold text-white">Intégrer les CV réels</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Importer les CV reçus, puis contrôler l’extraction du texte et des informations utiles.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Ouvrir l’intégration des CV →</span>
          </Link>
          <Link href="/espace/documents/cv-library" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 2 · Retrouver</p>
            <h3 className="mt-2 text-sm font-semibold text-white">Bibliothèque CV</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Consulter les profils déjà intégrés et leur classement. Les coordonnées restent protégées.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Ouvrir la bibliothèque →</span>
          </Link>
          <Link href="/espace/owner/metiers" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 3 · Organiser</p>
            <h3 className="mt-2 text-sm font-semibold text-white">Métiers & dossiers</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Classer les profils par secteur et métier ou lancer une recherche ciblée, même sans offre.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Ouvrir les métiers →</span>
          </Link>
          <Link href="/espace/owner/sourcing" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 4 · Rechercher</p>
            <h3 className="mt-2 text-sm font-semibold text-white">Sourcing automatique</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Suivre la collecte, la provenance et la qualification. Une détection n’est pas une validation.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Ouvrir le sourcing →</span>
          </Link>
          <Link href="/espace/owner/cv-matching" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 5 · Comparer</p>
            <h3 className="mt-2 text-sm font-semibold text-white">CV & matching transversal</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Comparer compétences et besoins, examiner les scores puis décider explicitement d’une présentation confidentielle.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Ouvrir le matching →</span>
          </Link>
          <Link href="#entreprises" className="group border border-white/10 bg-[#111] p-4 transition hover:border-[#F97316]/60 focus:outline-none focus:ring-2 focus:ring-[#F97316]">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Étape 6 · Piloter</p>
            <h3 className="mt-2 text-sm font-semibold text-white">Entreprises & offres</h3>
            <p className="mt-2 text-xs leading-5 text-white/55">Consulter les entreprises connues, voir leurs offres et ouvrir les formulaires de création.</p>
            <span className="mt-3 block text-xs text-[#F97316]">Voir les listes opérationnelles →</span>
          </Link>
        </div>
        <p className="mt-4 border-t border-white/10 pt-4 text-xs leading-5 text-white/45">Repère : <span className="text-white/70">Sources</span> = origine de l’information · <span className="text-white/70">Sourcing</span> = recherche et collecte · <span className="text-white/70">Matching</span> = comparaison profil/besoin · <span className="text-white/70">Vivier</span> = offres externes collectées et qualifiées.</p>
      </section>

      <div className="mt-10 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Candidats", candidates, "/espace/owner/candidats", "Voir les candidats"],
          ["CV / documents", documents, "/espace/documents", "Ouvrir les documents"],
          ["Entreprises", companies.length, "#entreprises", "Voir les entreprises"],
          ["Offres ouvertes", openJobs, "#offres", "Voir les offres"],
          ["Candidatures", applications.length, "/espace/owner/cv-matching", "Ouvrir le suivi"],
          ["À présenter", pendingPresentations, "/espace/owner/candidatures", "Décider des présentations"],
          ["Profils sourcés", sourcedCandidates.length, "/espace/owner/sourcing", "Ouvrir le sourcing"],
          ["Matching ≥ 80", highMatches, "/espace/owner/cv-matching", "Ouvrir le matching"],
          ["Paramètres système", settings, "/owner/permissions", "Ouvrir les permissions"],
        ].map(([label, value, href, action]) => (
          <Link key={String(label)} href={String(href)} className="group block bg-[#111] p-6 transition hover:bg-[#151515] focus:outline-none focus:ring-1 focus:ring-[#c7a15a]">
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/40">{label}</span>
            <p className="mt-4 font-serif text-3xl text-[#c7a15a]">{value}</p>
            <span className="mt-3 block text-[9px] uppercase tracking-[0.14em] text-white/25 transition group-hover:text-[#c7a15a]">{action} →</span>
          </Link>
        ))}
      </div>

      <section className="mt-10 border border-white/10 bg-[#0b0f14] p-7">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Lecture immédiate du moteur</p>
        <h2 className="mt-3 font-serif text-2xl">Sources ≠ Sourcing ≠ Matching</h2>
        <div className="mt-6 grid gap-3 md:grid-cols-5">
          {[
            ["SOURCES","Origine","Sources externes, partenaires, CVthèque","border-[#c7a15a]/40 text-[#c7a15a]"],
            ["SOURCING","Collecte","Détection et import de données","border-[#F97316]/40 text-[#F97316]"],
            ["QUALIFICATION","Analyse","Tri, traduction, classification","border-white/15 text-white/70"],
            ["MATCHING","Rapprochement","Offre ↔ candidat + score","border-[#F97316]/50 text-[#F97316]"],
            ["VIVIER","Sélection","Profils et offres exploitables","border-[#c7a15a]/40 text-[#c7a15a]"],
          ].map(([title,eyebrow,desc,classes]) => (
            <div key={title} className={`border bg-[#111] p-4 ${classes}`}>
              <p className="text-[9px] uppercase tracking-[0.14em] opacity-60">{eyebrow}</p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.16em]">{title}</p>
              <p className="mt-2 text-xs leading-5 text-white/45">{desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/espace/owner/sourcing" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#F97316]">Voir les sources & le sourcing →</Link>
          <Link href="/espace/owner/cv-matching" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">Voir le matching →</Link>
          <Link href="/espace/owner/offres-vivier" className="border border-white/15 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-white/60">Voir le vivier →</Link>
        </div>
      </section>


      <section id="entreprises" aria-labelledby="owner-companies-heading" className="mt-10 scroll-mt-24 border border-white/10 bg-[#0b0f14] p-6 md:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Répertoire opérationnel</p>
            <h2 id="owner-companies-heading" className="mt-2 font-serif text-2xl">Entreprises enregistrées</h2>
            <p className="mt-2 text-xs leading-5 text-white/45">Vue d’ensemble issue des données existantes, sans modifier ni réattribuer de dossier.</p>
          </div>
          <Link href="/espace/owner/entreprises/nouvelle" className="border border-[#c7a15a] bg-[#c7a15a]/10 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a]">Ajouter une entreprise →</Link>
        </div>
        <div className="mt-5 space-y-2">
          {(entrepriseId ? companies.filter((c) => c.id === entrepriseId) : companies.slice(0, 12)).map((company) => (
            <div key={company.id} className="flex flex-col gap-2 border border-white/10 bg-[#111] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-white/80">{company.name}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/35">{company._count.members} membre(s) · {company._count.jobs} offre(s)</p>
              </div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-white/40">{company._count.jobs > 0 ? "Avec offre(s)" : "Sans offre publiée"}</span>
            </div>
          ))}
          {companies.length === 0 && <p className="border border-white/10 p-4 text-sm text-white/45">Aucune entreprise enregistrée pour le moment.</p>}
          {companies.length > 12 && <p className="text-[10px] text-white/35">Affichage des 12 entreprises les plus récentes sur {companies.length}.</p>}
        </div>
      </section>

      <section id="offres" aria-labelledby="owner-jobs-heading" className="mt-6 scroll-mt-24 border border-white/10 bg-[#0b0f14] p-6 md:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#F97316]">Suivi des missions</p>
            <h2 id="owner-jobs-heading" className="mt-2 font-serif text-2xl">Offres internes récentes</h2>
            <p className="mt-2 text-xs leading-5 text-white/45">Vérifier le statut et l’entreprise rattachée avant de lancer ou préparer un matching.</p>
          </div>
          <Link href="/espace/owner/offres/nouvelle" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-[#F97316]">Ajouter une offre →</Link>
        </div>
        <div className="mt-5 space-y-2">
          {jobs.slice(0, 12).map((job) => (
            <div key={job.id} className="flex flex-col gap-2 border border-white/10 bg-[#111] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-white/80">{job.title}</p>
                <p className="mt-1 text-xs text-white/40">{job.company.name}</p>
              </div>
              <span className={"self-start border px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] " + (job.status === "OPEN" ? "border-emerald-400/30 text-emerald-300" : "border-white/10 text-white/45")}>{job.status === "OPEN" ? "Ouverte" : job.status}</span>
            </div>
          ))}
          {jobs.length === 0 && <p className="border border-white/10 p-4 text-sm text-white/45">Aucune offre enregistrée pour le moment.</p>}
          {jobs.length > 12 && <p className="text-[10px] text-white/35">Affichage des 12 offres les plus récemment modifiées sur les 100 chargées.</p>}
        </div>
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
        <section className="border border-white/10 p-7">
          <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Progression fonctionnelle</p>
          <h2 className="mt-3 font-serif text-2xl">État vérifiable des briques</h2>
          <div className="mt-7 space-y-3">
            {[["Espace candidat","Disponible"],["Espace entreprise","Disponible"],["Espace consultant","Disponible"],["Administration","Disponible"],["Matching explicable","Intégré"],["Sourcing","Intégré"],["Rôle Owner","Intégré"],["Prestations & tarifs","Modifiable"],["Automatisations avancées","À poursuivre"]].map(([label,status]) => (
              <div key={label} className="flex items-center justify-between gap-4 border border-white/10 px-4 py-3"><span className="text-sm text-white/75">{label}</span><span className="text-[10px] uppercase tracking-[0.15em] text-white/40">{status}</span></div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-6 text-white/35">Les statuts ci-dessus décrivent l'état technique actuellement intégré ; aucun pourcentage artificiel n'est affiché.</p>
        </section>
        <section className="border border-white/10 p-7">
          <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Pipeline</p><h2 className="mt-3 font-serif text-2xl">Candidatures</h2>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">{statusCounts.map(({status,count}) => <div key={status} className="border border-white/10 p-4"><p className="text-[10px] uppercase tracking-[0.14em] text-white/40">{applicationLabels[status]}</p><p className="mt-2 font-serif text-2xl">{count}</p></div>)}</div>
          <div className="mt-6 border-t border-white/10 pt-5 text-xs leading-6 text-white/40"><p>{activeCompanies} entreprise(s) disposent d'au moins une offre.</p><p>{pendingSourcing} profil(s) sourcé(s) restent à qualifier ou examiner.</p></div>
        </section>
      </div>

      <section className="mt-8 border border-white/10 p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Sourcing & matching</p>
            <h2 className="mt-3 font-serif text-2xl">Profils récemment détectés</h2>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/espace/owner/sourcing" className="border border-[#F97316] bg-[#F97316]/10 px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#F97316] hover:bg-[#F97316]/20">
              Cockpit Sourcing →
            </Link>
            <span className="text-[10px] uppercase tracking-[0.16em] text-white/30">100 derniers</span>
          </div>
        </div>
        <div className="mt-6 space-y-2">{sourcedCandidates.slice(0,20).map((candidate)=><div key={candidate.id} className="flex flex-col gap-2 border border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm text-white/80">{candidate.name||"Profil sans nom"}</p><p className="mt-1 text-xs text-white/35">{candidate.source}</p></div><div className="flex gap-5 text-[10px] uppercase tracking-[0.14em] text-white/40"><span>{candidate.status}</span><span>{candidate.matchingScore??"—"}/100</span></div></div>)}{sourcedCandidates.length===0&&<p className="text-sm text-white/35">Aucun profil sourcé enregistré pour le moment.</p>}</div>
      </section>
    </section>
  );
}

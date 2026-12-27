import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";
import BackButton from "@/components/navigation/BackButton";

export const dynamic = "force-dynamic";

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];
}
function pref(value: unknown, key: string): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const v = (value as Record<string, unknown>)[key];
  return typeof v === "string" ? v : "";
}

// Fiche candidat complète, OWNER (ou ADMIN autorisé CANDIDATES_VIEW) seul.
// Lecture seule de l'espace candidat : profil, documents, complétude,
// candidatures, propositions, historique. Identité jamais exposée aux
// entreprises avant validation OWNER (présentations anonymisées existantes).
export default async function OwnerCandidateFichePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role) redirect("/connexion");
  const isOwner = role === "OWNER";
  if (!isOwner && !(role === "ADMIN" && (await hasPermission(userId, role, "CANDIDATES_VIEW")))) redirect("/espace");
  if (isOwner) {
    const owner = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (owner?.role !== "OWNER") redirect("/espace");
  }
  const canViewDocuments = isOwner || (await hasPermission(userId, role, "DOCUMENTS_VIEW"));

  const { id } = await params;
  const profile = await prisma.candidateProfile.findFirst({
    where: { OR: [{ id }, { userId: id }] },
    select: {
      id: true, headline: true, bio: true, location: true, country: true,
      phonePrefix: true, phone: true, skills: true, experienceYears: true,
      preferences: true, status: true, createdAt: true, updatedAt: true,
      primaryCategory: { select: { name: true } },
      user: { select: { id: true, name: true, email: true, status: true, createdAt: true } },
      documents: canViewDocuments
        ? { select: { id: true, name: true, type: true, docType: true, isPrimaryCv: true, createdAt: true }, orderBy: { createdAt: "desc" as const } }
        : false,
      applications: {
        select: { id: true, status: true, createdAt: true, job: { select: { id: true, title: true, location: true, status: true } } },
        orderBy: { createdAt: "desc" as const }, take: 30,
      },
      presentations: {
        select: { id: true, state: true, presentedAt: true, candidateAlias: true, mission: { select: { id: true, title: true } } },
        orderBy: { presentedAt: "desc" as const }, take: 30,
      },
    },
  });
  if (!profile) notFound();

  const skills = list(profile.skills);
  const documents: { id: string; name: string; type: string | null; docType: string; isPrimaryCv: boolean; createdAt: Date }[] = Array.isArray(profile.documents) ? profile.documents : [];
  const hasCv = documents.some((d) => d.isPrimaryCv || d.docType === "CV");
  const hasAttestation = documents.some((d) => /ATTESTATION|FORMATION|CERTIFICAT/i.test(`${d.docType} ${d.name}`));
  const educationLevel = pref(profile.preferences, "educationLevel") || pref(profile.preferences, "niveauEtudes");
  const educationField = pref(profile.preferences, "educationField") || pref(profile.preferences, "domaineEtudes");
  const checks = [
    { label: "CV déposé", ok: hasCv },
    { label: "Attestation de formation (à ajouter plus tard si manquante)", ok: hasAttestation },
    { label: "Niveau d'études indiqué", ok: Boolean(educationLevel) },
    { label: "Domaine d'études indiqué", ok: Boolean(educationField) },
    { label: "Intitulé / métier", ok: Boolean(profile.headline) },
    { label: "Compétences", ok: skills.length > 0 },
    { label: "Localisation", ok: Boolean(profile.location || profile.country) },
  ];
  const completeness = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

  return (
    <section className="mx-auto w-[min(1100px,calc(100%-32px))] py-10 md:py-14">
      <BackButton />
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Fiche candidat complète · lecture seule</p>
      <h1 className="mt-3 font-serif text-4xl text-white">{profile.user.name || "Candidat sans nom"}</h1>
      <p className="mt-2 text-sm text-white/60">{profile.headline || "Métier à préciser"} · {[profile.location, profile.country].filter(Boolean).join(", ") || "Lieu non précisé"}{profile.experienceYears !== null ? ` · ${profile.experienceYears} an(s) d'expérience` : ""}</p>
      <p className="mt-1 text-sm text-white/45">{profile.user.email}{profile.phone ? ` · ${profile.phonePrefix || ""} ${profile.phone}` : ""} · compte {profile.user.status} · inscrit le {profile.user.createdAt.toLocaleDateString("fr-FR")}</p>

      <section aria-label="Que faire maintenant" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-5">
        <h2 className="font-serif text-2xl text-white">👉 Que faire maintenant ?</h2>
        <p className="mt-2 text-sm leading-6 text-white/80">Dossier complet à <strong className="text-white">{completeness} %</strong>. Proposez ce candidat sur une offre matchée, ou relancez en douceur pour les pièces manquantes. Identité jamais exposée aux entreprises avant votre validation.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">✅ Proposer ce candidat (matching)</Link>
          <Link href="/espace/owner/offres-vivier" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">💼 Voir les offres à pourvoir</Link>
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📨 Propositions en cours</Link>
          <Link href="/espace/owner/candidats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Retour aux candidats</Link>
        </div>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Espace candidat vu par l'OWNER (lecture)</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-white/35">Métier / catégorie</dt><dd className="mt-1 text-white/80">{profile.primaryCategory?.name || "À préciser"}</dd></div>
            <div><dt className="text-white/35">Niveau d'études</dt><dd className="mt-1 text-white/80">{educationLevel || "Non indiqué — à vérifier avec le CV"}</dd></div>
            <div><dt className="text-white/35">Domaine d'études</dt><dd className="mt-1 text-white/80">{educationField || "Non indiqué — à vérifier avec le CV"}</dd></div>
            <div><dt className="text-white/35">Présentation</dt><dd className="mt-1 whitespace-pre-wrap text-white/80">{profile.bio || "Aucune présentation renseignée."}</dd></div>
          </dl>
          {skills.length ? <ul className="mt-4 flex flex-wrap gap-2">{skills.map((s) => <li key={s} className="border border-white/15 px-3 py-1.5 text-xs text-white/75">{s}</li>)}</ul> : <p className="mt-4 text-sm text-white/45">Aucune compétence structurée.</p>}
        </section>

        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Complétude du dossier — {completeness} %</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {checks.map((c) => <li key={c.label} className={c.ok ? "text-emerald-200" : "text-amber-200"}>{c.ok ? "✅" : "⏳"} {c.label}{c.ok ? "" : " — manquant, rappel doux au candidat"}</li>)}
          </ul>
          <p className="mt-3 text-xs text-white/45">Diplôme scolaire non obligatoire. L'espace reste ouvert même incomplet.</p>
        </section>
      </div>

      <section className="mt-6 border border-white/10 p-5">
        <h2 className="font-serif text-xl text-white">Documents ({documents.length})</h2>
        {canViewDocuments ? (documents.length ? (
          <ul className="mt-4 divide-y divide-white/10">{documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="text-sm text-white/80">{d.isPrimaryCv ? "⭐ " : ""}{d.name} <span className="text-white/40">· {d.docType} · {d.createdAt.toLocaleDateString("fr-FR")}</span></span>
              <Link href={`/api/candidats/documents/${d.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center border border-[#c7a15a]/60 px-4 py-2 text-sm font-semibold text-[#f1ce8b]">Ouvrir le document ↗</Link>
            </li>))}</ul>
        ) : <p className="mt-3 text-sm text-white/55">Aucun document déposé. <Link href="/espace/owner/cv-en-attente" className="text-[#f1ce8b] underline underline-offset-4">Voir les CV en attente de contrôle →</Link></p>)
        : <p className="mt-3 text-sm text-white/55">Documents masqués : permission DOCUMENTS_VIEW requise.</p>}
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Candidatures ({profile.applications.length})</h2>
          {profile.applications.length ? <ul className="mt-4 space-y-3">{profile.applications.map((a) => (
            <li key={a.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{a.job.title} · {a.status} · {a.createdAt.toLocaleDateString("fr-FR")}</li>))}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucune candidature. <Link href="/espace/owner/matching" className="text-[#f1ce8b] underline underline-offset-4">Lancer le matching →</Link></p>}
        </section>
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Propositions anonymisées ({profile.presentations.length})</h2>
          {profile.presentations.length ? <ul className="mt-4 space-y-3">{profile.presentations.map((p) => (
            <li key={p.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{p.mission.title} · {p.state} · alias {p.candidateAlias || "anonyme"} · {p.presentedAt.toLocaleDateString("fr-FR")}</li>))}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucune proposition envoyée. <Link href="/espace/owner/matching" className="text-[#f1ce8b] underline underline-offset-4">Proposer ce candidat →</Link></p>}
        </section>
      </div>
    </section>
  );
}

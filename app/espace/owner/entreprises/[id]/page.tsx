import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import BackButton from "@/components/navigation/BackButton";

export const dynamic = "force-dynamic";

// Fiche entreprise complète, OWNER seul, accès partout sans limite :
// espace, offres, dossiers, propositions, factures, historique.
// Accès journalisé (AuditLog). Cloisonnement des autres rôles inchangé.
export default async function OwnerCompanyFichePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || session?.user?.role !== "OWNER") redirect("/connexion");
  const owner = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (owner?.role !== "OWNER") redirect("/espace");

  const { id } = await params;
  const company = await prisma.company.findUnique({
    where: { id },
    select: {
      id: true, name: true, siren: true, siret: true, legalForm: true, apeCode: true,
      address: true, description: true, website: true, country: true,
      contactEmail: true, phonePrefix: true, phone: true, status: true,
      sourceType: true, sourceUrl: true, createdAt: true, updatedAt: true,
      members: { select: { id: true, role: true, createdAt: true, user: { select: { name: true, email: true, status: true } } }, orderBy: { createdAt: "asc" as const } },
      jobs: { select: { id: true, title: true, location: true, status: true, createdAt: true, _count: { select: { applications: true, presentations: true } } }, orderBy: { createdAt: "desc" as const }, take: 50 },
      presentations: { select: { id: true, state: true, presentedAt: true, candidateAlias: true, mission: { select: { title: true } } }, orderBy: { presentedAt: "desc" as const }, take: 50 },
      recruitmentInvoices: { select: { id: true, invoiceNumber: true, status: true, amountHt: true, currency: true, createdAt: true }, orderBy: { createdAt: "desc" as const }, take: 50 },
    },
  });
  if (!company) notFound();

  await prisma.auditLog.create({
    data: { actorUserId: userId, actorRole: "OWNER", action: "OWNER_COMPANY_FICHE_VIEWED", targetType: "COMPANY", targetId: company.id, details: { access: "OWNER_FULL" } },
  }).catch(() => null);

  const openJobs = company.jobs.filter((j) => j.status !== "DRAFT").length;
  return (
    <section className="mx-auto w-[min(1100px,calc(100%-32px))] py-10 md:py-14">
      <BackButton />
      <p className="mt-6 text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Owner · Fiche entreprise complète · accès journalisé</p>
      <h1 className="mt-3 font-serif text-4xl text-white">{company.name}</h1>
      <p className="mt-2 text-sm text-white/60">{[company.legalForm, company.address, company.country].filter(Boolean).join(" · ") || "Coordonnées à compléter"}</p>
      <p className="mt-1 text-sm text-white/45">SIREN {company.siren || "—"} · SIRET {company.siret || "—"} · APE {company.apeCode || "—"} · statut {company.status} · depuis le {company.createdAt.toLocaleDateString("fr-FR")}</p>
      <p className="mt-1 text-sm text-white/45">{company.contactEmail || "E-mail de contact non renseigné"}{company.phone ? ` · ${company.phonePrefix || ""} ${company.phone}` : ""}{company.website ? ` · ${company.website}` : ""}</p>

      <section aria-label="Que faire maintenant" className="mt-6 border-2 border-[#F97316] bg-[#F97316]/10 p-5">
        <h2 className="font-serif text-2xl text-white">👉 Que faire maintenant ?</h2>
        <p className="mt-2 text-sm leading-6 text-white/80">{company.jobs.length} offre(s) dont {openJobs} active(s), {company.presentations.length} proposition(s), {company.recruitmentInvoices.length} facture(s). Avancez le dossier : proposez des candidats matchés, suivez les propositions, facturez.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/espace/owner/matching" className="inline-flex min-h-11 items-center bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">✅ Proposer des candidats (matching)</Link>
          <Link href="/espace/owner/offres-vivier" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white">💼 Offres et dossiers</Link>
          <Link href="/espace/presentations" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📨 Propositions en cours</Link>
          <Link href="/espace/owner/documents-contrats" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">📑 Préparer contrat et prix →</Link>
          <Link href="/espace/owner/sourcing/qualification" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🔎 Chercher / qualifier des profils adaptés →</Link>
          <Link href="/espace/owner/facturation" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">🧾 Facturation</Link>
          <Link href="/espace/owner/crm" className="inline-flex min-h-11 items-center border border-white/30 px-5 py-2.5 text-sm font-semibold text-white">← Retour CRM entreprises</Link>
        </div>
      </section>

      {company.description ? <section className="mt-6 border border-white/10 p-5"><h2 className="font-serif text-xl text-white">Présentation</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-white/75">{company.description}</p></section> : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Espace entreprise — membres ({company.members.length})</h2>
          {company.members.length ? <ul className="mt-4 space-y-3">{company.members.map((m) => <li key={m.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{m.user.name || "Membre"} · {m.role} · {m.user.email} · {m.user.status}</li>)}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucun membre inscrit. <Link href="/inscription/entreprise" className="text-[#f1ce8b] underline underline-offset-4">Lien d'inscription entreprise →</Link></p>}
        </section>
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Offres / dossiers ({company.jobs.length})</h2>
          {company.jobs.length ? <ul className="mt-4 space-y-3">{company.jobs.map((j) => <li key={j.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{j.title} · {j.status} · {j._count.applications} candidature(s) · {j._count.presentations} proposition(s)</li>)}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucune offre. <Link href="/espace/owner/offres-vivier" className="text-[#f1ce8b] underline underline-offset-4">Rentrer une offre →</Link></p>}
        </section>
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Propositions anonymisées ({company.presentations.length})</h2>
          {company.presentations.length ? <ul className="mt-4 space-y-3">{company.presentations.map((p) => <li key={p.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{p.mission.title} · {p.state} · alias {p.candidateAlias || "anonyme"} · {p.presentedAt.toLocaleDateString("fr-FR")}</li>)}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucune proposition. <Link href="/espace/owner/matching" className="text-[#f1ce8b] underline underline-offset-4">Lancer le matching →</Link></p>}
        </section>
        <section className="border border-white/10 p-5">
          <h2 className="font-serif text-xl text-white">Factures / historique ({company.recruitmentInvoices.length})</h2>
          {company.recruitmentInvoices.length ? <ul className="mt-4 space-y-3">{company.recruitmentInvoices.map((i) => <li key={i.id} className="border border-white/10 bg-[#0d1117] p-3 text-sm text-white/80">{i.invoiceNumber} · {i.status} · {i.amountHt} {i.currency} HT · {i.createdAt.toLocaleDateString("fr-FR")}</li>)}</ul>
          : <p className="mt-3 text-sm text-white/55">Aucune facture. <Link href="/espace/owner/facturation" className="text-[#f1ce8b] underline underline-offset-4">Ouvrir la facturation →</Link></p>}
          <p className="mt-3 text-xs text-white/40">Source : {company.sourceType || "plateforme"}{company.sourceUrl ? ` · ${company.sourceUrl}` : ""} · mise à jour {company.updatedAt.toLocaleDateString("fr-FR")}</p>
        </section>
      </div>
    </section>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/auth/permissions";

export const dynamic = "force-dynamic";

function dateLabel(value: Date | null | undefined) {
  return value ? new Date(value).toLocaleDateString("fr-FR") : "—";
}

function statusLabel(value: string | null | undefined) {
  return value ? value.replaceAll("_", " ").toLocaleLowerCase("fr-FR") : "non renseigné";
}

function money(value: number, currency = "EUR") {
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
  } catch {
    return value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + currency;
  }
}

const panel = "border border-white/10 bg-[#0b0f14] p-6";
const row = "flex flex-col gap-2 border-b border-white/10 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between";

export default async function OwnerCommercialCrmPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  if (!userId || !role) redirect("/connexion");
  const homeHref = role === "OWNER" ? "/espace/owner" : role === "ADMIN" ? "/espace/admin" : "/espace/consultant";
  if (!(await hasPermission(userId, role, "CRM"))) {
    redirect(role === "ADMIN" ? "/espace/admin" : role === "CONSULTANT" ? "/espace/consultant" : "/espace");
  }

  const [canCompanies, canSourcing, canOutreach, canPresentations, canBilling] = await Promise.all([
    hasPermission(userId, role, "COMPANIES_MANAGE"),
    Promise.all([
      hasPermission(userId, role, "SOURCING"),
      hasPermission(userId, role, "ENTERPRISE_OFFER_SOURCING"),
    ]).then(([general, enterprise]) => general || enterprise),
    hasPermission(userId, role, "MESSAGING_CLIENTS_ENTERPRISE"),
    hasPermission(userId, role, "PRESENTATIONS_MANAGE"),
    hasPermission(userId, role, "FACTURATION"),
  ]);

  const [companies, offers, outreach, meetings, presentations, invoices] = await Promise.all([
    canCompanies ? prisma.company.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true, name: true, country: true, sourceType: true, sourceUrl: true, sourceCollectedAt: true, createdAt: true,
        _count: { select: { jobs: true, enterpriseSourcedOffers: true, outreachContacts: true, presentations: true, recruitmentInvoices: true } },
      },
    }) : Promise.resolve([]),
    canSourcing ? prisma.enterpriseSourcedOffer.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true, status: true, outreachStatus: true, selectedCountry: true, createdAt: true, analyzedAt: true,
        company: { select: { name: true } },
        externalJob: { select: { title: true, sourceUrl: true, sourceCollectedAt: true } },
      },
    }) : Promise.resolve([]),
    canOutreach ? prisma.outreachContact.findMany({
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true, recipientType: true, source: true, campaignKey: true, status: true,
        sentAt: true, repliedAt: true, convertedAt: true, optedOutAt: true, createdAt: true,
        company: { select: { name: true } },
      },
    }) : Promise.resolve([]),
    canPresentations ? prisma.contactMeeting.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, status: true, scheduledAt: true, paymentStatus: true, decisionStatus: true, createdAt: true,
        company: { select: { name: true } },
        presentation: { select: { candidateAlias: true, companyAlias: true, mission: { select: { title: true } } } },
      },
    }) : Promise.resolve([]),
    canPresentations ? prisma.missionPresentation.findMany({
      orderBy: { presentedAt: "desc" },
      take: 50,
      select: {
        id: true, state: true, financialConditionStatus: true, presentedAt: true, candidateAlias: true, companyAlias: true,
        company: { select: { name: true } },
        mission: { select: { title: true } },
      },
    }) : Promise.resolve([]),
    canBilling ? prisma.recruitmentInvoice.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, invoiceNumber: true, status: true, amountTtc: true, currency: true, dueAt: true, paidAt: true,
        company: { select: { name: true } },
        payments: { select: { amount: true } },
      },
    }) : Promise.resolve([]),
  ]);

  const outreachSent = outreach.filter((item) => ["SENT", "DELIVERED"].includes(item.status)).length;
  const outreachReplies = outreach.filter((item) => Boolean(item.repliedAt)).length;
  const openMeetings = meetings.filter((item) => ["REQUESTED", "CONFIRMED", "ACTIVE"].includes(item.status)).length;
  const qualifiedOffers = offers.filter((item) => item.status === "QUALIFIED").length;
  const invoicedTotal = invoices.reduce((sum, item) => sum + item.amountTtc, 0);
  const collectedTotal = invoices.reduce((sum, item) => sum + item.payments.reduce((paid, payment) => paid + payment.amount, 0), 0);

  const canAdminSecureContacts = role === "ADMIN" && (canBilling || await hasPermission(userId, role, "SECURE_CONTACTS_AUTHORIZE"));

  const metrics = [
    { label: "Entreprises suivies", value: canCompanies ? companies.length : "—", hint: "Répertoire existant" },
    { label: "Offres qualifiées", value: canSourcing ? qualifiedOffers : "—", hint: "Signaux de recrutement" },
    { label: "Contacts envoyés", value: canOutreach ? outreachSent : "—", hint: canOutreach ? outreachReplies + " réponse(s)" : "Permission requise" },
    { label: "Rendez-vous ouverts", value: canPresentations ? openMeetings : "—", hint: "Demandés, confirmés ou actifs" },
    { label: "Présentations", value: canPresentations ? presentations.length : "—", hint: "Candidats anonymisés" },
    { label: "Facturé", value: canBilling ? money(invoicedTotal) : "—", hint: canBilling ? "Factures enregistrées" : "Permission FACTURATION requise" },
    { label: "Encaissé", value: canBilling ? money(collectedTotal) : "—", hint: canBilling ? "Paiements enregistrés" : "Permission FACTURATION requise" },
  ];

  return (
    <main className="min-h-screen bg-[#081625] px-5 py-10 text-[#F8FAFC] md:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="border-b border-white/10 pb-7">
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#c7a15a]">Recrutement Privé · Pôle 1</p>
          <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="font-serif text-4xl">CRM commercial</h1>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-white/55">
                Vue unifiée des entreprises, signaux de recrutement, prises de contact, présentations, rendez-vous et revenus.
                Les données proviennent des modules Pôle 1 déjà en place : aucune ressaisie ni nouveau modèle CRM parallèle.
              </p>
            </div>
            <Link href={homeHref} className="w-fit border border-white/15 px-4 py-3 text-[10px] uppercase tracking-[0.16em] text-white/65">Retour à mon espace</Link>
          </div>
          <nav className="mt-5 flex flex-wrap gap-2">
            {role === "OWNER" && canCompanies && <Link href="/espace/owner/entreprises/nouvelle" className="border border-[#c7a15a]/60 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a]">Ajouter une entreprise</Link>}
            {canSourcing && <Link href="/espace/owner/sourcing" className="border border-[#F97316]/60 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-[#F97316]">Sourcing entreprises</Link>}
            {role === "OWNER" && canOutreach && <Link href="/espace/owner/contacts-securises" className="border border-white/15 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-white/65">Contacts & réponses</Link>}
            {role === "OWNER" && canPresentations && <Link href="/espace/owner/contacts-securises" className="border border-white/15 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-white/65">Présentations & rendez-vous</Link>}{canAdminSecureContacts && <Link href="/espace/admin/contacts-securises" className="border border-white/15 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-white/65">Autorisations ADMIN</Link>}
            {role === "OWNER" && canBilling && <Link href="/espace/owner/facturation" className="border border-white/15 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-white/65">Facturation</Link>}
            <Link href="/espace/owner/crm/carte" className="border border-[#c7a15a]/60 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a]">Cartographie mondiale</Link>
          </nav>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <article key={metric.label} className="border border-white/10 bg-[#111] p-5">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">{metric.label}</p>
              <p className="mt-3 font-serif text-2xl text-[#c7a15a]">{metric.value}</p>
              <p className="mt-2 text-[10px] text-white/35">{metric.hint}</p>
            </article>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          {canCompanies && <section id="entreprises" className={panel}>
            <div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Entreprises & prospects</h2><span className="text-[10px] text-white/35">{companies.length} affichées</span></div>
            {companies.map((company) => <div key={company.id} className={row}>
              <div><p className="text-sm text-white/85">{company.name}</p><p className="mt-1 text-[10px] text-white/40">{company.country || "Pays non renseigné"} · {company.sourceType || "Origine non renseignée"} · collecté le {dateLabel(company.sourceCollectedAt)}</p>{company.sourceUrl && <a href={company.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-[#c7a15a] hover:underline">Voir la provenance</a>}</div>
              <p className="text-[10px] text-white/45">{company._count.jobs} mission(s) · {company._count.enterpriseSourcedOffers} signal(aux) · {company._count.outreachContacts} contact(s)</p>
            </div>)}
            {companies.length === 0 && <p className="py-6 text-sm text-white/40">Aucune entreprise enregistrée.</p>}
          </section>}

          {canSourcing && <section className={panel}>
            <div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Signaux de recrutement</h2><span className="text-[10px] text-white/35">{offers.length} offres suivies</span></div>
            {offers.slice(0, 20).map((offer) => <div key={offer.id} className={row}>
              <div><p className="text-sm text-white/85">{offer.externalJob.title}</p><p className="mt-1 text-[10px] text-white/40">{offer.company.name} · {offer.selectedCountry} · collecté le {dateLabel(offer.externalJob.sourceCollectedAt)}</p>{offer.externalJob.sourceUrl && <a href={offer.externalJob.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-[#c7a15a] hover:underline">Source de l’offre</a>}</div>
              <div className="text-right"><p className="text-[10px] uppercase text-[#c7a15a]">{statusLabel(offer.status)}</p><p className="mt-1 text-[10px] text-white/40">Approche : {statusLabel(offer.outreachStatus)}</p></div>
            </div>)}
            {offers.length === 0 && <p className="py-6 text-sm text-white/40">Aucun signal de recrutement qualifié pour le moment.</p>}
          </section>}

          {canOutreach && <section className={panel}>
            <div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Prospection & réponses</h2><Link href="/espace/owner/contacts-securises" className="text-[10px] text-[#F97316]">Ouvrir le suivi →</Link></div>
            {outreach.slice(0, 20).map((contact) => <div key={contact.id} className={row}>
              <div><p className="text-sm text-white/85">{contact.company?.name || (contact.recipientType === "COMPANY" ? "Entreprise" : "Candidat")}</p><p className="mt-1 text-[10px] text-white/40">{contact.source || contact.campaignKey} · créé le {dateLabel(contact.createdAt)}</p></div>
              <div className="text-right"><p className="text-[10px] uppercase text-[#c7a15a]">{statusLabel(contact.status)}</p><p className="mt-1 text-[10px] text-white/40">{contact.repliedAt ? "Réponse " + dateLabel(contact.repliedAt) : contact.sentAt ? "Envoyé " + dateLabel(contact.sentAt) : "Pas encore envoyé"}</p></div>
            </div>)}
            {outreach.length === 0 && <p className="py-6 text-sm text-white/40">Aucun contact enregistré.</p>}
          </section>}

          {canPresentations && <section className={panel}>
            <div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Présentations & rendez-vous</h2><Link href="/espace/owner/contacts-securises" className="text-[10px] text-[#F97316]">Ouvrir le centre sécurisé →</Link></div>
            {meetings.slice(0, 12).map((meeting) => <div key={meeting.id} className={row}>
              <div><p className="text-sm text-white/85">{meeting.presentation.mission.title}</p><p className="mt-1 text-[10px] text-white/40">{meeting.company.name} · {meeting.presentation.candidateAlias || "Candidat anonymisé"}</p></div>
              <div className="text-right"><p className="text-[10px] uppercase text-[#c7a15a]">{statusLabel(meeting.status)}</p><p className="mt-1 text-[10px] text-white/40">{dateLabel(meeting.scheduledAt)} · paiement {statusLabel(meeting.paymentStatus)}</p></div>
            </div>)}
            {meetings.length === 0 && <p className="py-4 text-sm text-white/40">Aucun rendez-vous enregistré.</p>}
            <div className="mt-4 border-t border-white/10 pt-4">
              <h3 className="text-[10px] uppercase tracking-[0.16em] text-white/45">Dernières présentations</h3>
              {presentations.slice(0, 8).map((presentation) => <div key={presentation.id} className={row}>
                <div><p className="text-sm text-white/80">{presentation.mission.title}</p><p className="mt-1 text-[10px] text-white/40">{presentation.company.name} · {presentation.candidateAlias || "Candidat anonymisé"}</p></div>
                <div className="text-right"><p className="text-[10px] uppercase text-[#c7a15a]">{statusLabel(presentation.state)}</p><p className="mt-1 text-[10px] text-white/40">Conditions : {statusLabel(presentation.financialConditionStatus)}</p></div>
              </div>)}
            </div>
          </section>}

          {canBilling && <section className={panel}>
            <div className="flex items-center justify-between gap-3"><h2 className="font-serif text-2xl">Facturation & encaissements</h2><Link href="/espace/owner/facturation" className="text-[10px] text-[#F97316]">Ouvrir la facturation →</Link></div>
            {invoices.slice(0, 20).map((invoice) => {
              const paid = invoice.payments.reduce((sum, payment) => sum + payment.amount, 0);
              return <div key={invoice.id} className={row}>
                <div><p className="text-sm text-white/85">{invoice.invoiceNumber} · {invoice.company.name}</p><p className="mt-1 text-[10px] text-white/40">Échéance {dateLabel(invoice.dueAt)} · {statusLabel(invoice.status)}</p></div>
                <div className="text-right"><p className="text-sm text-[#c7a15a]">{money(invoice.amountTtc, invoice.currency)}</p><p className="mt-1 text-[10px] text-white/40">Encaissé : {money(paid, invoice.currency)}</p></div>
              </div>;
            })}
            {invoices.length === 0 && <p className="py-6 text-sm text-white/40">Aucune facture enregistrée.</p>}
          </section>}
        </div>

        <p className="border border-white/10 bg-white/[0.02] p-4 text-xs leading-6 text-white/45">
          Limite connue : le modèle actuel conserve les dates d'envoi, de réponse et de conversion, mais pas encore une échéance de relance dédiée. Ce cockpit ne fabrique donc aucune date de relance. L'ajout d'un suivi planifié sera traité séparément après validation de la capacité de migration, sans modifier les données existantes.
        </p>
      </div>
    </main>
  );
}

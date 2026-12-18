"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { updateCompanyProfile, updateEnterpriseSourcingCountries } from "./actions";
import { PHONE_COUNTRIES } from "@/lib/phone-countries";

type Job = { id: string; title: string; location: string | null; status: string; attachmentName?: string | null; applications: { status: string }[] };
type Category = { code: string; name: string; subcategories: Array<{ code: string; name: string }> };
type Application = { id: string; status: string; job: { id: string; title: string } };
type SecurePresentation = { id: string; alias: string | null; missionTitle: string; state: string; completedContacts: number; decisionRequired: boolean };
type CompanyIdentity = { name: string; siren: string | null; siret: string | null; legalForm: string | null; apeCode: string | null; address: string | null; website: string | null; country: string | null; phonePrefix: string | null; phone: string | null; description: string | null };
const applicationStatuses = ["SUBMITTED", "REVIEWING", "INTERVIEW", "SHORTLISTED", "REJECTED", "HIRED"] as const;
const applicationStatusLabels: Record<string, string> = { SUBMITTED: "Soumise", REVIEWING: "En étude", INTERVIEW: "Entretien", SHORTLISTED: "Présélectionné", REJECTED: "Non retenu", HIRED: "Recruté" };

function categoryName(name: string) { return name || "Catégorie"; }

export default function CompanyDashboard({ jobs, applications, categories, companyId, sourcingCountries, company, securePresentations }: { jobs: Job[]; applications: Application[]; categories: Category[]; companyId: string; sourcingCountries: string[]; company: CompanyIdentity; securePresentations: SecurePresentation[] }) {
  const [filter, setFilter] = useState("");
  const [creatingJob, setCreatingJob] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
  const parentCategories = categories;
  const childCategories = categories.find((category) => category.code === selectedCategory)?.subcategories ?? [];
  const filteredApplications = applications.filter((application) => !filter || application.status === filter);
  const activeJobs = jobs.filter((job) => ["OPEN", "PAUSED"].includes(job.status)).length;

  async function handleCreateJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingJob(true);
    try {
      const response = await fetch("/api/entreprise/jobs", { method: "POST", body: new FormData(event.currentTarget) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impossible de créer l'offre.");
      window.location.reload();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Impossible de créer l'offre.");
      setCreatingJob(false);
    }
  }

  return <>
    <section className="mt-8 border-2 border-[#F97316]/60 bg-[#F97316]/[0.05] p-7"><p className="text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Apport d&apos;affaires · Pôle 4</p><h2 className="mt-3 font-serif text-2xl">Vos prochaines affaires, pilotées par le cabinet.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">Prospection, fournisseurs, partenariats, investissements, rentabilité : présentez un besoin ou une offre dans les sept domaines et suivez propositions, négociations et contrats.</p><Link href="/espace/entreprise/apport-affaires" className="mt-5 inline-flex border border-[#F97316] px-5 py-3 text-xs uppercase tracking-[0.16em] text-[#F97316]">Accéder au Pôle 4 →</Link></section>
    <section className="mt-8 border border-[#c7a15a]/35 bg-[#c7a15a]/[0.04] p-7"><p className="text-[10px] uppercase tracking-[0.22em] text-[#c7a15a]">Solutions technologiques · Pôle 2</p><h2 className="mt-3 font-serif text-2xl">Vos projets numériques, au même endroit.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">Présentez vos besoins de site web, logiciel, CRM ou plateforme sur mesure et suivez vos demandes et réalisations.</p><Link href={`/espace/entreprise/solutions-tech?companyId=${encodeURIComponent(companyId)}`} className="mt-5 inline-flex border border-[#c7a15a] px-5 py-3 text-xs uppercase tracking-[0.16em] text-[#c7a15a]">Accéder à vos solutions technologiques →</Link></section>
    <section className="mt-8 border border-[#F97316]/35 bg-[#F97316]/[0.04] p-7"><p className="text-[10px] uppercase tracking-[0.22em] text-[#F97316]">Formation & accompagnement IA · Pôle 3</p><h2 className="mt-3 font-serif text-2xl">Former vos équipes à l’IA.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/50">Présentez votre besoin, demandez un diagnostic et suivez vos demandes de formation.</p><Link href={`/espace/entreprise/formation-ia?companyId=${encodeURIComponent(companyId)}`} className="mt-5 inline-flex border border-[#F97316] px-5 py-3 text-xs uppercase tracking-[0.16em] text-[#F97316]">Accéder à la formation IA →</Link></section>
    <div id="entreprise-kpis" className="mt-12 grid gap-px bg-white/10 md:grid-cols-3">{[["Recrutements actifs", String(activeJobs)], ["Candidatures reçues", String(applications.length)], ["Profils présélectionnés", String(applications.filter((item) => item.status === "SHORTLISTED").length)]].map(([label,value]) => <Link href={label === "Recrutements actifs" ? "#offres" : "#candidatures"} key={label} className="bg-[#111] p-7 transition hover:bg-[#171717]"><span className="text-[10px] uppercase tracking-[0.22em] text-white/40">{label}</span><p className="mt-6 font-serif text-4xl">{value}</p><span className="mt-3 block text-[10px] uppercase tracking-[0.14em] text-white/30">Ouvrir la vue →</span></Link>)}</div>
    <section id="presentations-confidentielles" className="mt-10 border border-[#c7a15a]/25 bg-[#c7a15a]/[0.03] p-8"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Executive Search</p><h2 className="mt-3 font-serif text-2xl">Présentations confidentielles</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">Les profils retenus par le cabinet sont présentés de façon exécutive et anonymisée. Les rencontres se déroulent ensuite exclusivement dans le Secure Interview Center.</p></div><span className="text-[10px] uppercase tracking-[0.15em] text-white/35">{securePresentations.length} présentation(s)</span></div><div className="mt-6 space-y-2">{securePresentations.length === 0 ? <p className="border border-white/10 p-5 text-sm text-white/40">Aucune présentation confidentielle disponible pour le moment.</p> : securePresentations.map((presentation) => <Link href={`/espace/entreprise/presentation/${presentation.id}`} key={presentation.id} className="block border border-white/10 bg-black/10 p-5 transition hover:border-[#c7a15a]/40"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] uppercase tracking-[0.16em] text-[#c7a15a]">{presentation.alias || "Profil Executive anonymisé"}</p><h3 className="mt-1 font-serif text-xl">{presentation.missionTitle}</h3></div><div className="text-left text-xs text-white/40 sm:text-right"><span>{presentation.completedContacts}/3 contacts</span><br /><span className="uppercase tracking-[0.12em]">{presentation.decisionRequired ? "Décision requise" : presentation.state.replaceAll("_"," ")}</span></div></div></Link>)}</div></section>
    <section className="mt-10 border border-white/10 p-8"><p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Recrutement Privé</p><h2 className="mt-3 font-serif text-2xl">Votre contact recrutement</h2><p className="mt-3 text-sm leading-6 text-white/50">Pour vos besoins de recrutement ou pour échanger sur une candidature, notre équipe reste directement joignable.</p><a href="tel:+33626909231" className="mt-5 inline-block border border-[#c7a15a] px-5 py-3 text-sm text-[#c7a15a]">+33 6 26 90 92 31</a></section>
    <section className="mt-10 border border-white/10 p-8">
      <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Profil entreprise</p>
      <h2 className="mt-3 font-serif text-2xl">Informations & Coordonnées</h2><p className="mt-2 text-xs text-white/35">Les données issues du SIRET sont préremplies pour vous éviter de ressaisir les informations déjà disponibles.</p>
      <form action={updateCompanyProfile} className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        <input type="hidden" name="companyId" value={companyId} />
        <div className="sm:col-span-2 md:col-span-1">
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Nom entreprise</label>
          <input name="name" defaultValue={company.name} placeholder="Nom de l'entreprise" className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Site web</label>
          <input name="website" defaultValue={company.website ?? ""} placeholder="https://..." className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Pays</label>
          <select name="country" required defaultValue={company.country ?? "France"} className="w-full border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none">
            {PHONE_COUNTRIES.map(([country]) => <option key={country} value={country}>{country}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Préfixe</label>
          <select name="phonePrefix" defaultValue={company.phonePrefix ?? "+33"} aria-label="Préfixe téléphonique" className="w-full border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none">
            {PHONE_COUNTRIES.map(([country, prefix]) => <option key={`${country}-${prefix}`} value={prefix}>{prefix} · {country}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2 md:col-span-1">
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Téléphone</label>
          <input name="phone" defaultValue={company.phone ?? ""} placeholder="Numéro direct" className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        </div>
        <div className="sm:col-span-2 md:col-span-3">
          <label className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-white/40">Présentation / Description</label>
          <input name="siren" value={company.siren ?? ""} readOnly aria-label="SIREN" className="w-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60 outline-none" />
        <input name="siret" value={company.siret ?? ""} readOnly aria-label="SIRET" className="w-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60 outline-none" />
        <input name="legalForm" defaultValue={company.legalForm ?? ""} placeholder="Forme juridique" className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        <input name="apeCode" defaultValue={company.apeCode ?? ""} placeholder="Code APE / NAF" className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        <input name="address" defaultValue={company.address ?? ""} placeholder="Adresse de l’établissement" className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none sm:col-span-2 md:col-span-3" />
        <textarea name="description" rows={2} defaultValue={company.description ?? ""} placeholder="Secteur d'activité, valeurs, brief rapide..." className="w-full border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" />
        </div>
        <div className="sm:col-span-2 md:col-span-3 text-right">
          <button className="border border-[#c7a15a] px-5 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] hover:bg-[#c7a15a] hover:text-black transition">Enregistrer le profil</button>
        </div>
      </form>
    </section>
    <section className="mt-10 border border-white/10 p-8">
      <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Motorisation recrutement</p>
      <h2 className="mt-3 font-serif text-2xl">Pays de recherche d'offres</h2>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-white/50">Sélectionnez les pays dans lesquels Recrutement Privé recherchera automatiquement des offres. Les offres seront ensuite analysées, filtrées selon la taxonomie de la plateforme puis matchées avec les profils disponibles.</p>
      <form action={updateEnterpriseSourcingCountries} className="mt-6">
        <input type="hidden" name="companyId" value={companyId} />
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {PHONE_COUNTRIES.map(([country]) => (
            <label key={country} className="flex items-center gap-2 border border-white/10 px-3 py-2 text-xs text-white/65">
              <input type="checkbox" name="sourcingCountry" value={country} defaultChecked={sourcingCountries.includes(country)} />
              <span>{country}</span>
            </label>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/35">{sourcingCountries.length} pays sélectionné(s)</p>
          <button className="border border-[#c7a15a] px-5 py-2.5 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] hover:bg-[#c7a15a] hover:text-black transition">Enregistrer les pays</button>
        </div>
      </form>
    </section>
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_.82fr]">
      <section id="offres" className="border border-white/10 p-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Pilotage</p><h2 className="mt-3 font-serif text-2xl">Vos offres</h2></div><form onSubmit={handleCreateJob} encType="multipart/form-data" className="grid gap-2 sm:grid-cols-2"><input type="hidden" name="companyId" value={companyId} /><input name="title" required placeholder="Titre du poste" className="border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" /><input name="location" placeholder="Localisation" className="border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" /><select name="jobCategoryCode" required value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} className="border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none"><option value="">Secteur / métier</option>{parentCategories.map((category) => <option key={category.code} value={category.code}>{categoryName(category.name)}</option>)}</select>{selectedCategory && <select name="subCategoryCode" className="border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none"><option value="">Sous-métier / spécialité (optionnel)</option>{childCategories.map((category) => <option key={category.code} value={category.code}>{categoryName(category.name)}</option>)}</select>}<input name="requiredSkills" placeholder="Compétences requises : Excel, SAP, management" className="border border-white/10 bg-transparent px-3 py-2 text-xs outline-none sm:col-span-2" /><input name="requiredExperienceYears" type="number" min="0" max="60" placeholder="Expérience min. (années)" className="border border-white/10 bg-transparent px-3 py-2 text-xs outline-none" /><textarea name="description" placeholder="Brief de recrutement" className="border border-white/10 bg-transparent px-3 py-2 text-xs outline-none sm:col-span-2" rows={3} /><label className="sm:col-span-2"><span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/40">Pièce jointe de l'offre · PDF, DOC, DOCX · 10 Mo max.</span><input name="attachment" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="block w-full border border-white/10 bg-transparent px-3 py-2 text-xs file:mr-4 file:border-0 file:bg-[#c7a15a] file:px-3 file:py-2 file:text-xs file:text-black" /></label><select name="status" defaultValue="DRAFT" className="border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none"><option value="DRAFT">Brouillon</option><option value="OPEN">Publier</option></select><button disabled={creatingJob} className="border border-[#c7a15a] px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a] disabled:opacity-50">{creatingJob ? "Création…" : "Créer l'offre"}</button></form></div><div className="mt-8 space-y-2">{jobs.length === 0 ? <p className="border border-white/10 p-5 text-sm text-white/45">Aucune offre pour le moment. Créez votre première offre ci-dessus.</p> : jobs.map((job) => <Link href={`/espace/entreprise/offres/${job.id}`} key={job.id} className="block border border-white/10 p-5 transition hover:border-[#c7a15a]/40"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-serif text-xl">{job.title}</h3><p className="mt-1 text-xs text-white/40">{job.location || "Localisation à préciser"}</p>{job.attachmentName && <p className="mt-2 text-[10px] uppercase tracking-[0.12em] text-[#c7a15a]">Document · {job.attachmentName}</p>}</div><div className="text-right text-xs text-white/45">{job.applications.length} candidature(s)<br /><span className="uppercase tracking-[0.12em]">{job.status}</span></div></div></Link>)}</div></section>
      <section id="candidatures" className="border border-white/10 p-8"><div className="flex items-center justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Pipeline</p><h2 className="mt-3 font-serif text-2xl">Candidatures</h2></div><label className="sr-only" htmlFor="pipeline-filter">Filtrer les candidatures par statut</label><select id="pipeline-filter" value={filter} onChange={(event) => setFilter(event.target.value)} className="border border-white/10 bg-[#111] px-3 py-2 text-xs outline-none focus:border-[#c7a15a]"><option value="">Tous les statuts</option>{applicationStatuses.map((status) => <option key={status} value={status}>{applicationStatusLabels[status]}</option>)}</select></div><div className="mt-8 space-y-2">{filteredApplications.length === 0 ? <p className="border border-white/10 p-5 text-sm text-white/45">{applications.length === 0 ? "Aucune candidature présentée pour le moment. Les profils retenus par le cabinet apparaîtront ici, de façon anonymisée." : "Aucune candidature correspondant au filtre."}</p> : filteredApplications.map((application) => <Link key={application.id} href={`/espace/entreprise/candidatures/${application.id}`} aria-label={`Ouvrir le dossier candidature pour ${application.job.title}, statut ${applicationStatusLabels[application.status] ?? application.status}`} className="block border border-white/10 p-5 transition hover:border-[#c7a15a]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c7a15a]"><p className="font-serif text-lg">Candidat présenté par Recrutement Privé</p><p className="mt-1 text-xs text-white/40">Profil anonymisé, matching expliqué et décision dans le dossier.</p><p className="mt-3 text-[10px] uppercase tracking-[0.18em] text-[#c7a15a]">{application.job.title} · {applicationStatusLabels[application.status] ?? application.status}</p><span className="mt-3 block text-[10px] uppercase tracking-[0.14em] text-white/35">Ouvrir le dossier →</span></Link>)}</div></section>
    </div>
  </>;
}

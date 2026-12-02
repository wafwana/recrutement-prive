"use client";

import { useEffect, useMemo, useState } from "react";
import OwnerBillingDocuments from "./OwnerBillingDocuments";

type Profile = {
  legalName?: string | null; accountHolder?: string | null; address?: string | null;
  postalCode?: string | null; city?: string | null; country?: string | null;
  iban?: string | null; bic?: string | null; bankName?: string | null;
  invoiceEmail?: string | null; paymentInstructions?: string | null; currency?: string | null;
};
type Legal = {
  legalName: string; legalForm: "ENTREPRENEUR_INDIVIDUEL" | "EURL" | "SASU" | "SARL" | "SAS" | "AUTRE";
  professionalStatus: "MICRO_ENTREPRENEUR" | "ENTREPRENEUR_INDIVIDUEL" | "COMPANY";
  commercialName: string; siren: string; siret: string; apeCode: string;
  vatRegime: "FRANCHISE_BASE" | "VAT_REGISTERED"; vatMention: string; vatNumber: string;
  vatRate: 0 | 2.1 | 5.5 | 10 | 20;
  vatServiceThreshold: number; vatServiceMajorThreshold: number;
  companyTransitionReviewRevenue: number | null; companyTransitionReviewProfit: number | null;
  annualRevenueOutsidePlatform: number; annualNetProfitEstimate: number;
};
type Monitoring = { year: number; platformTurnoverHt: number; annualTurnoverHt: number; vatAlert: string; companyReviewAlerts: string[] };
type BankAccount = { key: "FR" | "BE"; label: string; country: "FR" | "BE"; accountHolder: string; bankName: string; iban: string; bic: string; currency: string; paymentInstructions: string };
const defaultBankAccounts: BankAccount[] = [
  { key: "FR", label: "Compte français", country: "FR", accountHolder: "", bankName: "", iban: "", bic: "", currency: "EUR", paymentInstructions: "" },
  { key: "BE", label: "Compte belge", country: "BE", accountHolder: "", bankName: "", iban: "", bic: "", currency: "EUR", paymentInstructions: "" },
];

const defaultProfile: Profile = { address: "13 résidence Les Cascades", postalCode: "59230", city: "Saint-Amand-les-Eaux", country: "FR", currency: "EUR" };
const defaultLegal: Legal = {
  legalName: "WA KALAMBA WAFWANA", legalForm: "ENTREPRENEUR_INDIVIDUEL",
  professionalStatus: "MICRO_ENTREPRENEUR",
  commercialName: "Recrutement Privé", siren: "521880005", siret: "52188000500033",
  apeCode: "8230Z", vatRegime: "FRANCHISE_BASE",
  vatRate: 20,
  vatMention: "TVA non applicable, article 293 B du CGI", vatNumber: "",
  vatServiceThreshold: 37500, vatServiceMajorThreshold: 41250,
  companyTransitionReviewRevenue: null, companyTransitionReviewProfit: null,
  annualRevenueOutsidePlatform: 0, annualNetProfitEstimate: 0,
};

const money = (value: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);

export default function OwnerFacturationPage() {
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [legal, setLegal] = useState<Legal>(defaultLegal);
  const [monitoring, setMonitoring] = useState<Monitoring | null>(null);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>(defaultBankAccounts);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [profileVersion, setProfileVersion] = useState(0);

  useEffect(() => {
    void fetch("/api/owner/billing-profile")
      .then(async response => {
        if (!response.ok) throw new Error("Chargement du profil impossible.");
        return response.json();
      })
      .then(data => {
        if (data.profile) setProfile({ ...defaultProfile, ...Object.fromEntries(Object.entries(data.profile).map(([key, value]) => [key, value ?? defaultProfile[key as keyof Profile]])) });
        if (data.legal) setLegal({ ...defaultLegal, ...data.legal });
        if (Array.isArray(data.bankAccounts)) setBankAccounts(defaultBankAccounts.map(account => ({ ...account, ...(data.bankAccounts.find((saved: BankAccount) => saved.key === account.key) || {}) })));
        if (data.monitoring) setMonitoring(data.monitoring);
      })
      .catch(() => setMessage("Impossible de charger le profil. Réessaie depuis ton espace OWNER."))
      .finally(() => setLoading(false));
  }, []);

  const setProfileField = (key: keyof Profile, value: string) => setProfile(current => ({ ...current, [key]: value }));
  const setLegalField = (key: keyof Legal, value: string | number | null) => setLegal(current => ({ ...current, [key]: value }));
  const vatMessage = useMemo(() => {
    if (!monitoring) return "";
    if (monitoring.vatAlert === "MAJOR_THRESHOLD_REACHED") return "Le seuil majoré de référence est atteint : fais vérifier immédiatement ton assujettissement à la TVA avant toute nouvelle facture.";
    if (monitoring.vatAlert === "BASE_THRESHOLD_REACHED") return "Le seuil de base est atteint : vérifie la situation de TVA et les règles de dépassement avec ton service des impôts.";
    if (monitoring.vatAlert === "APPROACHING_THRESHOLD") return "Le chiffre d'affaires enregistré approche du seuil de franchise : prépare la vérification TVA.";
    return "Alerte TVA : aucun seuil de surveillance atteint sur les montants actuellement enregistrés.";
  }, [monitoring]);

  async function save() {
    setMessage("");
    const response = await fetch("/api/owner/billing-profile", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: { ...profile, legalName: legal.legalName }, legal, bankAccounts }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Enregistrement impossible.");
      return;
    }
    setMessage("Profil légal, fiscal et bancaire enregistré.");
    setProfileVersion(current => current + 1);
    if (data.monitoring) setMonitoring(data.monitoring);
  }

  const field = (label: string, value: string | number | null | undefined, onChange: (value: string) => void, type = "text") => (
    <label className="block">
      <span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/50">{label}</span>
      <input type={type} value={value ?? ""} onChange={event => onChange(event.target.value)} className="w-full border border-white/10 bg-white/[0.03] px-4 py-3 text-sm outline-none focus:border-[#c7a15a]" />
    </label>
  );

  return (
    <main className="min-h-screen bg-[#081625] px-6 py-14 text-white">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] uppercase tracking-[0.28em] text-[#c7a15a]">OWNER · Facturation</p>
        <h1 className="mt-3 font-serif text-4xl">Profil légal, fiscal et bancaire</h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-white/55">Les coordonnées actuelles servent à établir les factures conformes. La marque Recrutement Privé et les réglages de transition restent indépendants de la forme juridique actuelle, afin de préparer le développement futur en société.</p>

        <OwnerBillingDocuments profileVersion={profileVersion} />

        <section className="mt-9 border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-lg font-semibold">Identité de facturation actuelle</h2>
          <p className="mt-2 text-xs leading-5 text-white/45">Le statut actuel doit rester exact sur les factures jusqu'à la date officielle de création de la société. Il ne limite pas l'évolution de la marque ni de la plateforme.</p>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {field("Nom légal actuel", legal.legalName, value => setLegalField("legalName", value))}
            <label className="block"><span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/50">Forme juridique actuelle</span><select value={legal.legalForm} onChange={event => setLegalField("legalForm", event.target.value as Legal["legalForm"])} className="w-full border border-white/10 bg-[#0b1b2b] px-4 py-3 text-sm"><option value="ENTREPRENEUR_INDIVIDUEL">Entreprise individuelle (situation actuelle)</option><option value="EURL">EURL</option><option value="SASU">SASU</option><option value="SARL">SARL</option><option value="SAS">SAS</option><option value="AUTRE">Autre</option></select></label>
            <label className="block"><span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/50">Statut professionnel</span><select value={legal.professionalStatus} onChange={event => setLegalField("professionalStatus", event.target.value as Legal["professionalStatus"])} className="w-full border border-white/10 bg-[#0b1b2b] px-4 py-3 text-sm"><option value="MICRO_ENTREPRENEUR">Micro-entrepreneur</option><option value="ENTREPRENEUR_INDIVIDUEL">Entrepreneur individuel</option><option value="COMPANY">Société</option></select></label>
            {field("Nom commercial / marque", legal.commercialName, value => setLegalField("commercialName", value))}
            {field("SIREN", legal.siren, value => setLegalField("siren", value))}
            {field("SIRET de l'établissement actuel", legal.siret, value => setLegalField("siret", value))}
            {field("Code APE", legal.apeCode, value => setLegalField("apeCode", value))}
            {field("Adresse", profile.address, value => setProfileField("address", value))}
            {field("Code postal", profile.postalCode, value => setProfileField("postalCode", value))}
            {field("Ville", profile.city, value => setProfileField("city", value))}
            {field("Pays (ISO)", profile.country, value => setProfileField("country", value))}
            {field("Email de facturation", profile.invoiceEmail, value => setProfileField("invoiceEmail", value), "email")}
          </div>
        </section>

        <section className="mt-6 border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-lg font-semibold">Comptes bancaires de réception</h2>
          <p className="mt-2 text-xs leading-5 text-white/45">Les comptes français et belge sont gérés séparément. Chaque nouvelle facture doit choisir un compte et conserver ses coordonnées au moment de son émission. Informations visibles uniquement par l'OWNER.</p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {bankAccounts.map((account, index) => (
              <div key={account.key} className="border border-white/10 p-5">
                <h3 className="mb-4 font-semibold">{account.key === "FR" ? "Compte français" : "Compte belge"}</h3>
                <div className="grid gap-4">
                  {field("Titulaire du compte", account.accountHolder, value => setBankAccounts(current => current.map((item, i) => i === index ? { ...item, accountHolder: value } : item))) }
                  {field("Banque", account.bankName, value => setBankAccounts(current => current.map((item, i) => i === index ? { ...item, bankName: value } : item))) }
                  {field("IBAN", account.iban, value => setBankAccounts(current => current.map((item, i) => i === index ? { ...item, iban: value.replace(/\s/g, "").toUpperCase() } : item))) }
                  {field("BIC / SWIFT", account.bic, value => setBankAccounts(current => current.map((item, i) => i === index ? { ...item, bic: value.toUpperCase() } : item))) }
                  {field("Instructions de virement", account.paymentInstructions, value => setBankAccounts(current => current.map((item, i) => i === index ? { ...item, paymentInstructions: value } : item))) }
                </div>
                <p className="mt-3 text-[11px] text-white/40">{account.iban ? "Compte renseigné" : "À renseigner avant de pouvoir l'affecter à une facture"}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-lg font-semibold">Régime de TVA</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <label className="block"><span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/50">Régime actuel</span><select value={legal.vatRegime} onChange={event => { const regime = event.target.value as Legal["vatRegime"]; setLegal(current => ({ ...current, vatRegime: regime, vatMention: regime === "FRANCHISE_BASE" ? "TVA non applicable, article 293 B du CGI" : "TVA applicable au taux en vigueur" })); }} className="w-full border border-white/10 bg-[#0b1b2b] px-4 py-3 text-sm"><option value="FRANCHISE_BASE">Sans TVA — franchise en base</option><option value="VAT_REGISTERED">Avec TVA</option></select></label>
            {legal.vatRegime === "VAT_REGISTERED" && field("Numéro de TVA intracommunautaire", legal.vatNumber, value => setLegalField("vatNumber", value))}
            {legal.vatRegime === "VAT_REGISTERED" && field("Mention / régime de TVA", legal.vatMention, value => setLegalField("vatMention", value))}
            {legal.vatRegime === "VAT_REGISTERED" && <label className="block"><span className="mb-2 block text-[10px] uppercase tracking-[0.16em] text-white/50">Taux configuré pour les prestations</span><select value={legal.vatRate} onChange={event => setLegalField("vatRate", Number(event.target.value) as Legal["vatRate"])} className="w-full border border-white/10 bg-[#0b1b2b] px-4 py-3 text-sm"><option value={20}>20 %</option><option value={10}>10 %</option><option value={5.5}>5,5 %</option><option value={2.1}>2,1 %</option><option value={0}>0 %</option></select></label>}
          </div>
          {legal.vatRegime === "FRANCHISE_BASE" && <p className="mt-4 border-l-2 border-[#c7a15a] pl-4 text-sm text-white/70">TVA non applicable, article 293 B du CGI</p>}
          {legal.vatRegime === "FRANCHISE_BASE" ? <p role="status" className="mt-3 border border-amber-400/30 bg-amber-400/5 p-4 text-sm text-amber-100">Mode sans TVA sélectionné. La mention légale sera ajoutée aux nouvelles factures. Vérifie régulièrement ton éligibilité à la franchise en base.</p> : <p role="status" className="mt-3 border border-emerald-400/30 bg-emerald-400/5 p-4 text-sm text-emerald-100">{legal.vatNumber ? "Mode avec TVA sélectionné. Le numéro de TVA est enregistré pour les prochaines factures." : "Mode avec TVA sélectionné : renseigne ton numéro de TVA intracommunautaire dès qu’il te sera attribué."}</p>}
          <p className="mt-3 text-xs leading-5 text-white/40">Seuils de référence 2026 pour les prestations de services : 37 500 € (seuil de base) et 41 250 € (seuil majoré). Le contrôle porte sur le chiffre d'affaires saisi et les factures enregistrées dans la plateforme ; il ne remplace pas le suivi comptable complet ni la validation du SIE.</p>
        </section>

        <section className="mt-6 border border-white/10 bg-white/[0.02] p-6">
          <h2 className="text-lg font-semibold">Alertes de croissance et préparation du passage en société</h2>
          <p className="mt-2 text-xs leading-5 text-white/45">Aucun seuil légal de chiffre d'affaires n'impose à lui seul de transformer une entreprise individuelle en société. L'alerte de transition est donc déclenchée selon les seuils de gestion que tu définis, à partir du chiffre d'affaires annuel et du bénéfice net estimé.</p>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {field("Seuil de chiffre d'affaires pour déclencher la revue société (€ HT)", legal.companyTransitionReviewRevenue, value => setLegalField("companyTransitionReviewRevenue", value.trim() ? Number(value) : null), "number")}
            {field("Seuil de bénéfice net pour déclencher la revue société (€)", legal.companyTransitionReviewProfit, value => setLegalField("companyTransitionReviewProfit", value.trim() ? Number(value) : null), "number")}
            {field("Chiffre d'affaires annuel hors plateforme (€ HT)", legal.annualRevenueOutsidePlatform, value => setLegalField("annualRevenueOutsidePlatform", Number(value || 0)), "number")}
            {field("Bénéfice net annuel estimé (€)", legal.annualNetProfitEstimate, value => setLegalField("annualNetProfitEstimate", Number(value || 0)), "number")}
          </div>
          {monitoring && <div className="mt-6 border border-white/10 bg-black/10 p-5">
            <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">Suivi {monitoring.year}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><p className="text-xs text-white/45">CA HT enregistré dans Recrutement Privé</p><p className="mt-1 text-xl font-semibold">{money(monitoring.platformTurnoverHt)}</p></div>
              <div><p className="text-xs text-white/45">CA annuel estimé (plateforme + autre)</p><p className="mt-1 text-xl font-semibold">{money(monitoring.annualTurnoverHt)}</p></div>
            </div>
            <p className="mt-4 text-sm text-white/70">{vatMessage}</p>
            {monitoring.companyReviewAlerts.length > 0 ? <p className="mt-3 text-sm font-semibold text-amber-300">Alerte : seuil de revue du passage en société atteint. Préparer un rendez-vous avec l'expert-comptable.</p> : (legal.companyTransitionReviewRevenue || legal.companyTransitionReviewProfit) ? <p className="mt-3 text-sm text-emerald-300">Aucun seuil de revue du passage en société atteint pour le moment.</p> : <p className="mt-3 text-sm text-amber-200">Définis tes seuils de chiffre d'affaires et de bénéfice pour activer l'alerte de transition en société.</p>}
          </div>}
        </section>

        <button disabled={loading} onClick={() => void save()} className="mt-7 border border-[#c7a15a] px-7 py-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7a15a] disabled:opacity-50">{loading ? "Chargement…" : "Enregistrer le profil OWNER"}</button>
        {message && <p role="status" className="mt-4 text-sm text-white/70">{message}</p>}
      </div>
    </main>
  );
}

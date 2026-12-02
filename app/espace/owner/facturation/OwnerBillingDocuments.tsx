"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateBillingTotals, calculatePercentageAmount, type BillingLineInput } from "@/lib/owner/billing-calculation";

type Company = { id: string; name: string; country: string | null; address: string | null; contactEmail: string | null; siren?: string | null; siret?: string | null };
type Job = { id: string; title: string; companyId: string };
type BankAccount = { key: "FR" | "BE"; label: string; iban: string; bic: string; bankName: string; accountHolder: string; paymentInstructions: string };
type LegalSettings = { vatRegime: "FRANCHISE_BASE" | "VAT_REGISTERED"; vatRate: number; vatMention: string };
type Line = { description: string; quantity: number; unitAmount: string; discountPercent: number };
type Document = {
  id: string; documentType: "QUOTE" | "INVOICE"; invoiceNumber: string; status: string;
  companyId: string; jobId: string | null; sourceQuoteId: string | null; paymentDays: number; depositAmount: number;
  paymentTerms: string | null; issuedAt: string | null;
  description: string; amountHt: number; amountTva: number; amountTtc: number; currency: string;
  notes: string | null;
  dueAt: string | null; validUntilAt: string | null; acceptedAt: string | null;
  acceptanceReference: string | null; bankAccountKey: "FR" | "BE";
  lineItems: Array<{ description: string; quantity: number; unitAmount: number; discountPercent: number; totalHt: number }> | null;
  issuerSnapshot: Record<string, string | number> | null; clientSnapshot: Record<string, string> | null;
  bankAccountSnapshot: Record<string, string> | null;
  vatRate: number;
  payments: Array<{ id: string; amount: number; status: string; reference: string | null; paidAt: string; receivedAt: string | null; confirmedAt: string | null; reconciledAt: string | null }>;
};

const initialLines: Line[] = [{ description: "", quantity: 1, unitAmount: "", discountPercent: 0 }];
const currency = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

async function postAction(payload: Record<string, unknown>) {
  const response = await fetch("/api/owner/facturation", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Opération financière impossible.");
  return result;
}

export default function OwnerBillingDocuments({ profileVersion }: { profileVersion: number }) {
  const [documentType, setDocumentType] = useState<"QUOTE" | "INVOICE">("QUOTE");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [legal, setLegal] = useState<LegalSettings | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [jobId, setJobId] = useState("");
  const [bankAccountKey, setBankAccountKey] = useState<"FR" | "BE">("FR");
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<Line[]>(initialLines);
  const [paymentDays, setPaymentDays] = useState(30);
  const [depositPercent, setDepositPercent] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState("");
  const [validityDays, setValidityDays] = useState(30);
  const [decisionReference, setDecisionReference] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [printDocument, setPrintDocument] = useState<Document | null>(null);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);

  const refresh = async () => {
    const [billingResponse, profileResponse] = await Promise.all([
      fetch("/api/owner/facturation"),
      fetch("/api/owner/billing-profile"),
    ]);
    if (!billingResponse.ok || !profileResponse.ok) throw new Error("Chargement de la facturation OWNER impossible.");
    const [billing, profile] = await Promise.all([billingResponse.json(), profileResponse.json()]);
    setCompanies(billing.companies || []);
    setJobs(billing.jobs || []);
    setDocuments(billing.invoices || []);
    setBankAccounts(profile.bankAccounts || []);
    setLegal(profile.legal || null);
    if (!companyId && billing.companies?.[0]) setCompanyId(billing.companies[0].id);
  };

  useEffect(() => { void refresh().catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Chargement impossible.")); }, [profileVersion]);

  const vatRate = legal?.vatRegime === "FRANCHISE_BASE" ? 0 : legal?.vatRate ?? 20;
  const validDepositPercent = Number.isInteger(depositPercent) && depositPercent >= 0 && depositPercent <= 100;
  const totals = useMemo(() => {
    try {
      if (lines.some((line) => !line.description.trim() || !line.unitAmount)) return null;
      return calculateBillingTotals(lines as BillingLineInput[], vatRate);
    } catch {
      return null;
    }
  }, [lines, vatRate]);
  const estimatedDeposit = validDepositPercent && totals ? calculatePercentageAmount(totals.amountTtc, depositPercent) : 0;
  const eligibleJobs = jobs.filter((job) => job.companyId === companyId);
  const selectedCompany = companies.find((company) => company.id === companyId);
  const selectedBank = bankAccounts.find((account) => account.key === bankAccountKey);

  async function submitDocument() {
    setBusy(true);
    setMessage("");
    try {
      await postAction({
        action: editingDocumentId ? "UPDATE_DRAFT_DOCUMENT" : "CREATE_DOCUMENT",
        ...(editingDocumentId ? { documentId: editingDocumentId } : {}),
        documentType,
        companyId,
        jobId: jobId || null,
        bankAccountKey,
        description,
        lineItems: lines.map((line) => ({ ...line, unitAmount: line.unitAmount })),
        paymentDays,
        validityDays,
        depositPercent,
        paymentTerms,
      });
      setLines(initialLines);
      setDescription("");
      setPaymentTerms("");
      setDepositPercent(0);
      setEditingDocumentId(null);
      await refresh();
      setMessage(documentType === "QUOTE" ? "Devis brouillon enregistré." : "Facture brouillon enregistrée.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function perform(payload: Record<string, unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await postAction(payload);
      await refresh();
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Opération impossible.");
    } finally {
      setBusy(false);
    }
  }

  function print(document: Document) {
    setPrintDocument(document);
    window.setTimeout(() => window.print(), 50);
  }

  const fieldClass = "w-full border border-white/10 bg-[#0b1b2b] px-3 py-2.5 text-sm text-white";
  const filteredDocuments = documents.filter((document) => document.documentType === documentType);

  return (
    <section className="mt-8 border border-[#c7a15a]/25 bg-white/[0.02] p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#c7a15a]">Documents commerciaux</p>
          <h2 className="mt-2 font-serif text-2xl">Créer un devis ou une facture</h2>
        </div>
        <div role="tablist" aria-label="Type de document" className="flex gap-2">
          {(["QUOTE", "INVOICE"] as const).map((type) => (
            <button key={type} type="button" role="tab" disabled={!!editingDocumentId} aria-selected={documentType === type} onClick={() => setDocumentType(type)} className={`min-h-11 border px-4 py-2 text-xs font-semibold tracking-[0.12em] ${documentType === type ? "border-[#c7a15a] bg-[#c7a15a]/15 text-[#f1ce8b]" : "border-white/10 text-white/60"}`}>
              {type === "QUOTE" ? "DEVIS" : "FACTURE"}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-xs leading-5 text-white/50">Les deux onglets partagent le même formulaire et conservent les champs saisis lors du changement de type. Les nouveaux documents restent en brouillon. Une facture n’est émise qu’après vérification et action OWNER.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <label className="text-xs text-white/60">Client
          <select value={companyId} onChange={(event) => { setCompanyId(event.target.value); setJobId(""); }} className={`${fieldClass} mt-2`} required>
            <option value="">Sélectionner une entreprise</option>
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-white/60">Mission associée
          <select value={jobId} onChange={(event) => setJobId(event.target.value)} className={`${fieldClass} mt-2`}>
            <option value="">Sans mission liée</option>
            {eligibleJobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}
          </select>
        </label>
        <label className="text-xs text-white/60">Circuit bancaire et comptable
          <select value={bankAccountKey} onChange={(event) => setBankAccountKey(event.target.value as "FR" | "BE")} className={`${fieldClass} mt-2`}>
            <option value="FR">France — dossier comptable France</option>
            <option value="BE">Belgique — dossier Belgique séparé</option>
          </select>
        </label>
        <label className="text-xs text-white/60">Objet et périmètre
          <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} className={`${fieldClass} mt-2`} required />
        </label>
      </div>

      <div className="mt-6 overflow-x-auto">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Prestations (montants HT selon le devis ou la base contractuelle)</h3>
          <button type="button" onClick={() => setLines((current) => [...current, { ...initialLines[0] }])} disabled={lines.length >= 50} className="border border-white/15 px-3 py-2 text-xs text-white/75">Ajouter une ligne</button>
        </div>
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="text-white/45"><tr><th className="p-2">Désignation</th><th className="p-2">Qté</th><th className="p-2">Prix unitaire HT</th><th className="p-2">Remise %</th><th className="p-2">Total HT</th><th /></tr></thead>
          <tbody>{lines.map((line, index) => {
            const calculated = totals?.lines[index];
            const update = (patch: Partial<Line>) => setLines((current) => current.map((item, row) => row === index ? { ...item, ...patch } : item));
            return <tr key={index} className="border-t border-white/10">
              <td className="p-2"><input aria-label="Désignation de la prestation" value={line.description} onChange={(event) => update({ description: event.target.value })} maxLength={300} className={fieldClass} /></td>
              <td className="w-20 p-2"><input aria-label="Quantité" type="number" min={1} max={10000} step={1} value={line.quantity} onChange={(event) => update({ quantity: Number(event.target.value) })} className={fieldClass} /></td>
              <td className="w-32 p-2"><input aria-label="Prix unitaire HT" type="number" min="0.01" step="0.01" value={line.unitAmount} onChange={(event) => update({ unitAmount: event.target.value })} className={fieldClass} /></td>
              <td className="w-24 p-2"><input aria-label="Remise en pourcentage" type="number" min={0} max={100} step={1} value={line.discountPercent} onChange={(event) => update({ discountPercent: Number(event.target.value) })} className={fieldClass} /></td>
              <td className="whitespace-nowrap p-2">{calculated ? currency.format(calculated.totalHt) : "—"}</td>
              <td className="p-2"><button type="button" aria-label="Supprimer la ligne" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, row) => row !== index))} className="text-white/50 disabled:opacity-30">×</button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <label className="text-xs text-white/60">Délai de règlement (jours)<input type="number" min={0} max={365} value={paymentDays} onChange={(event) => setPaymentDays(Number(event.target.value))} className={`${fieldClass} mt-2`} /></label>
        {documentType === "QUOTE" && <label className="text-xs text-white/60">Validité du devis (jours)<input type="number" min={1} max={365} value={validityDays} onChange={(event) => setValidityDays(Number(event.target.value))} className={`${fieldClass} mt-2`} /></label>}
        <label className="text-xs text-white/60">Acompte prévu (% du TTC)<input type="number" min={0} max={100} step={1} value={depositPercent} onChange={(event) => setDepositPercent(Number(event.target.value))} className={`${fieldClass} mt-2`} /><span className="mt-1 block">Acompte estimé : {currency.format(estimatedDeposit)}</span></label>
        <label className="text-xs text-white/60 md:col-span-2">Échéancier et conditions particulières<textarea value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} maxLength={2000} rows={3} className={`${fieldClass} mt-2`} placeholder="Ex. acompte à la commande, solde à 30 jours après prise de poste." /></label>
        <div className="border border-white/10 p-4 text-sm">
          <p>TVA configurée : {vatRate}% {legal?.vatRegime === "FRANCHISE_BASE" ? "(franchise en base)" : "(régime TVA enregistré)"}</p>
          {legal?.vatRegime === "FRANCHISE_BASE" && <p className="mt-2 text-xs text-[#f1ce8b]">{legal.vatMention || "Mention fiscale manquante : l’émission doit être bloquée."}</p>}
          <p className="mt-2">Total HT : {currency.format(totals?.amountHt || 0)}</p>
          <p>TVA : {currency.format(totals?.amountTva || 0)}</p>
          <p className="font-semibold text-[#f1ce8b]">Total TTC : {currency.format(totals?.amountTtc || 0)}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy || !companyId || !description.trim() || !totals || !validDepositPercent || (documentType === "INVOICE" && !selectedBank?.iban)} onClick={() => void submitDocument()} className="min-h-11 border border-[#c7a15a] px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#f1ce8b] disabled:opacity-40">
          {editingDocumentId ? "Enregistrer les modifications" : `Enregistrer ${documentType === "QUOTE" ? "le devis brouillon" : "la facture brouillon"}`}
        </button>
        {editingDocumentId && <button type="button" disabled={busy} onClick={() => { setEditingDocumentId(null); setLines(initialLines); setDescription(""); }} className="min-h-11 border border-white/15 px-4 py-3 text-xs">Annuler la modification</button>}
        {documentType === "INVOICE" && !selectedBank?.iban && <span className="text-xs text-amber-200">Renseigne l’IBAN {bankAccountKey} dans le profil avant la facture.</span>}
        {message && <p role="status" className="text-sm text-white/70">{message}</p>}
      </div>

      <section className="mt-8 border-t border-white/10 pt-6">
        <h3 className="text-sm font-semibold">{documentType === "QUOTE" ? "Devis enregistrés" : "Factures enregistrées"}</h3>
        <div className="mt-3 space-y-3">
          {filteredDocuments.map((document) => (
            <article key={document.id} className="border border-white/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-semibold">{document.invoiceNumber} · {document.status}</p><p className="mt-1 text-xs text-white/55">{document.description} · {currency.format(document.amountTtc)} · Compte {document.bankAccountKey}</p></div>
                <div className="flex flex-wrap gap-2">
                  {document.status === "DRAFT" && !document.sourceQuoteId && <button type="button" disabled={busy} onClick={() => {
                    setDocumentType(document.documentType);
                    setEditingDocumentId(document.id);
                    setCompanyId(document.companyId);
                    setJobId(document.jobId || "");
                    setBankAccountKey(document.bankAccountKey);
                    setDescription(document.description);
                    setLines(document.lineItems?.length
                      ? document.lineItems.map((line) => ({ description: line.description, quantity: line.quantity, unitAmount: String(line.unitAmount), discountPercent: line.discountPercent }))
                      : [{ description: document.description, quantity: 1, unitAmount: String(document.amountHt), discountPercent: 0 }]);
                    setPaymentDays(document.paymentDays);
                    setDepositPercent(document.amountTtc > 0 ? Math.round(document.depositAmount / document.amountTtc * 100) : 0);
                    setPaymentTerms(document.paymentTerms || "");
                    setValidityDays(document.validUntilAt ? Math.max(1, Math.ceil((new Date(document.validUntilAt).getTime() - Date.now()) / 86400000)) : 30);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }} className="border border-white/15 px-3 py-2 text-xs">Modifier le brouillon</button>}
                  <button type="button" onClick={() => print(document)} className="border border-white/15 px-3 py-2 text-xs">Imprimer / PDF</button>
                  {document.documentType === "QUOTE" && document.status === "DRAFT" && <button type="button" disabled={busy || !decisionReference[document.id]?.trim()} onClick={() => void perform({ action: "RECORD_QUOTE_DECISION", quoteId: document.id, decision: "ACCEPTED", acceptanceReference: decisionReference[document.id] }, "Acceptation du devis consignée.")} className="border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200 disabled:opacity-40">Consigner acceptation</button>}
                  {document.documentType === "QUOTE" && document.status === "DRAFT" && <button type="button" disabled={busy} onClick={() => {
                    const reference = window.prompt("Référence du refus client constaté");
                    if (reference?.trim()) void perform({ action: "RECORD_QUOTE_DECISION", quoteId: document.id, decision: "REJECTED", acceptanceReference: reference.trim() }, "Refus du devis consigné.");
                  }} className="border border-rose-500/30 px-3 py-2 text-xs text-rose-200">Consigner refus</button>}
                  {document.documentType === "QUOTE" && document.status === "ACCEPTED" && <button type="button" disabled={busy} onClick={() => void perform({ action: "CONVERT_ACCEPTED_QUOTE", quoteId: document.id }, "Facture brouillon créée à partir du devis accepté.")} className="border border-[#c7a15a]/50 px-3 py-2 text-xs text-[#f1ce8b]">Convertir en facture</button>}
                  {document.documentType === "INVOICE" && document.status === "DRAFT" && <button type="button" disabled={busy} onClick={() => void perform({ action: "ISSUE_INVOICE", invoiceId: document.id }, "Facture émise.")} className="border border-[#c7a15a]/50 px-3 py-2 text-xs text-[#f1ce8b]">Émettre la facture</button>}
                  {document.documentType === "INVOICE" && ["ISSUED", "PARTIALLY_PAID"].includes(document.status) && <button type="button" disabled={busy} onClick={() => {
                    const amount = window.prompt("Montant du règlement déclaré (EUR)");
                    if (amount) void perform({ action: "RECORD_PAYMENT", invoiceId: document.id, amount, method: "VIREMENT", idempotencyKey: crypto.randomUUID(), reference: window.prompt("Référence du virement") || "" }, "Règlement déclaré : en attente de vérification OWNER.");
                  }} className="border border-white/15 px-3 py-2 text-xs">Déclarer un paiement</button>}
                  {document.payments.filter((payment) => payment.status === "DECLARED").map((payment) => <button key={payment.id} type="button" disabled={busy} onClick={() => void perform({ action: "MARK_PAYMENT_RECEIVED", paymentId: payment.id }, "Réception marquée : confirmation après vérification bancaire.")} className="border border-amber-400/40 px-3 py-2 text-xs text-amber-100">Vérifier réception {currency.format(payment.amount)}</button>)}
                  {document.payments.filter((payment) => payment.status === "RECEIVED_TO_VERIFY").map((payment) => <button key={payment.id} type="button" disabled={busy} onClick={() => void perform({ action: "CONFIRM_PAYMENT", paymentId: payment.id }, "Paiement confirmé.")} className="border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200">Confirmer {currency.format(payment.amount)}</button>)}
                  {document.payments.filter((payment) => payment.status === "CONFIRMED").map((payment) => <button key={payment.id} type="button" disabled={busy} onClick={() => void perform({ action: "RECONCILE_PAYMENT", paymentId: payment.id }, "Paiement rapproché.")} className="border border-white/15 px-3 py-2 text-xs text-white/70">Rapprocher {currency.format(payment.amount)}</button>)}
                </div>
              </div>
              {document.documentType === "QUOTE" && document.status === "DRAFT" && <label className="mt-3 block text-xs text-white/55">Référence de l’accord client vérifié
                <input value={decisionReference[document.id] || ""} onChange={(event) => setDecisionReference((current) => ({ ...current, [document.id]: event.target.value }))} maxLength={500} className={`${fieldClass} mt-2`} placeholder="Référence de l’accord ou du document signé" />
              </label>}
              {document.payments.length > 0 && <p className="mt-3 text-xs text-white/45">Règlements : {document.payments.map((payment) => `${currency.format(payment.amount)} (${payment.status} · déclaré ${new Date(payment.paidAt).toLocaleDateString("fr-FR")}${payment.confirmedAt ? ` · confirmé ${new Date(payment.confirmedAt).toLocaleDateString("fr-FR")}` : ""}${payment.reconciledAt ? ` · rapproché ${new Date(payment.reconciledAt).toLocaleDateString("fr-FR")}` : ""}${payment.reference ? ` · ${payment.reference}` : ""})`).join(" · ")}</p>}
            </article>
          ))}
          {filteredDocuments.length === 0 && <p className="text-xs text-white/45">Aucun document enregistré pour cet onglet.</p>}
        </div>
      </section>

      {printDocument && <div className="print-document mt-6 border border-white/15 bg-white p-8 text-slate-900">
        <div className="flex justify-between gap-8">
          <div><h2 className="text-2xl font-bold">{printDocument.documentType === "QUOTE" ? "DEVIS" : "FACTURE"} · Recrutement Privé</h2><p>{printDocument.invoiceNumber}</p><p>{printDocument.status === "DRAFT" ? "BROUILLON — NON ÉMIS" : printDocument.status}</p></div>
          <div className="text-right"><p>{String(printDocument.issuerSnapshot?.legalName || "Émetteur")} · {String(printDocument.issuerSnapshot?.legalForm || "")}</p><p>{String(printDocument.issuerSnapshot?.address || "")}, {String(printDocument.issuerSnapshot?.postalCode || "")} {String(printDocument.issuerSnapshot?.city || "")} · {String(printDocument.issuerSnapshot?.country || "")}</p><p>SIREN {String(printDocument.issuerSnapshot?.siren || "")} · SIRET {String(printDocument.issuerSnapshot?.siret || "")}</p><p>{String(printDocument.issuerSnapshot?.invoiceEmail || "")}</p></div>
        </div>
        <hr className="my-5" />
        <p><strong>Client :</strong> {String(printDocument.clientSnapshot?.name || "")} · {String(printDocument.clientSnapshot?.address || "")} · {String(printDocument.clientSnapshot?.country || "")} · {String(printDocument.clientSnapshot?.contactEmail || "")}</p>
        <p className="mt-2">{printDocument.description}</p>
        <table className="mt-6 w-full text-left text-sm"><thead><tr><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Remise</th><th>Total HT</th></tr></thead><tbody>
          {(printDocument.lineItems || []).map((line, index) => <tr key={index}><td>{line.description}</td><td>{line.quantity}</td><td>{currency.format(line.unitAmount)}</td><td>{line.discountPercent}%</td><td>{currency.format(line.totalHt)}</td></tr>)}
        </tbody></table>
        <div className="mt-6 text-right"><p>HT : {currency.format(printDocument.amountHt)}</p><p>TVA ({printDocument.issuerSnapshot?.vatRegime === "FRANCHISE_BASE" ? 0 : printDocument.vatRate} %) : {currency.format(printDocument.amountTva)}</p><p className="font-bold">TTC : {currency.format(printDocument.amountTtc)}</p><p>Acompte prévu : {currency.format(printDocument.depositAmount)}</p></div>
        <p className="mt-6">{String(printDocument.issuerSnapshot?.vatMention || "")} {printDocument.issuerSnapshot?.vatRegime === "VAT_REGISTERED" && `N° TVA ${String(printDocument.issuerSnapshot?.vatNumber || "")}`}</p>
        <p className="mt-4">Règlement sur le compte {printDocument.bankAccountKey} : {String(printDocument.bankAccountSnapshot?.bankName || "")} · IBAN {String(printDocument.bankAccountSnapshot?.iban || "")} · BIC {String(printDocument.bankAccountSnapshot?.bic || "")}</p>
        <p className="mt-4 text-xs">Conditions : règlement sous {printDocument.paymentDays} jours. Échéance : {printDocument.dueAt ? new Date(printDocument.dueAt).toLocaleDateString("fr-FR") : "—"}. Émis le : {printDocument.issuedAt ? new Date(printDocument.issuedAt).toLocaleDateString("fr-FR") : "—"}. {printDocument.documentType === "QUOTE" && printDocument.validUntilAt ? `Valable jusqu’au ${new Date(printDocument.validUntilAt).toLocaleDateString("fr-FR")}.` : ""}</p>
        {printDocument.paymentTerms && <p className="mt-3 whitespace-pre-wrap text-xs">{printDocument.paymentTerms}</p>}
        {printDocument.notes && <p className="mt-3 whitespace-pre-wrap text-xs">{printDocument.notes}</p>}
      </div>}
      <style jsx global>{`@media print { body * { visibility: hidden !important; } .print-document, .print-document * { visibility: visible !important; } .print-document { position: absolute; inset: 0; width: 100%; margin: 0; border: 0; color: #111 !important; background: #fff !important; } }`}</style>
    </section>
  );
}

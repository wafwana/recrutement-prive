"use client";
import { useEffect, useState } from "react";
import { BUSINESS_DOMAINS, STATUS_LABELS } from "@/lib/apport-affaires/business";
import { ACTOR_KINDS, ACTOR_LABELS, DOMAIN_QUALIFICATION } from "@/lib/apport-affaires/parcours";
import { POLE4_CONFIDENTIALITY_NOTICE, pole4CommercialMailto } from "@/lib/apport-affaires/contact";
import PoleLogo from "@/app/components/PoleLogo";

const inputCls = "mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#F97316]";
const labelCls = "block text-xs font-bold uppercase tracking-[0.12em] text-slate-600";

export default function ParcoursActeur({ commercialEmail = null }: { commercialEmail?: string | null }) {
  const [data, setData] = useState<any>(null);
  const [domain, setDomain] = useState("A");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const res = await fetch("/api/apport/parcours");
    const json = await res.json().catch(() => null);
    if (!res.ok) { setError(json?.error || "Espace indisponible."); setData({ opportunities: [], proposals: [] }); return; }
    setData(json);
  };
  useEffect(() => { load(); }, []);
  const call = async (method: string, body: any, ok: string) => {
    setBusy(true); setError(""); setMessage("");
    const res = await fetch("/api/apport/parcours", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) { setError(json?.error || "Action impossible."); return; }
    setMessage(ok); load();
  };
  const prompts = DOMAIN_QUALIFICATION[domain]?.prompts || [];
  return (
    <main className="bg-[#f8fafc] px-5 py-12 text-[#081625] md:px-10">
      <div className="mx-auto max-w-6xl">
        <PoleLogo pole={4} className="mb-6 h-32 w-32" />
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F97316]">Pôle 4 · Apporteur d&apos;affaires</p>
        <h1 className="mt-3 font-serif text-4xl">Développez, sourcez, investissez — piloté par le cabinet.</h1>
        <p className="mt-3 max-w-3xl leading-7 text-slate-600">
          Entreprise, fournisseur, investisseur ou partenaire : présentez un besoin ou une offre dans
          l&apos;un des sept domaines. Le cabinet qualifie, rapproche avec un matching expliqué et ne
          vous propose une mise en relation qu&apos;après validation humaine. Conditions financières
          contractualisées avant chaque opération, aucun tarif imposé.
        </p>
        <p className="mt-5 border-l-4 border-[#F97316] bg-white px-4 py-3 text-sm leading-6 text-slate-700">
          <strong>En toute discrétion.</strong> {POLE4_CONFIDENTIALITY_NOTICE}
          {commercialEmail && (
            <> Canal commercial discret :{" "}
              <a href={pole4CommercialMailto(commercialEmail)} className="font-bold text-[#081625] underline decoration-[#F97316] underline-offset-4">
                {commercialEmail}
              </a>.</>
          )}
        </p>
        {message && <p role="status" className="mt-5 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm">{message}</p>}
        {error && <p role="alert" className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm">{error}</p>}

        <form className="mt-8 grid gap-4 border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const body: any = Object.fromEntries(fd.entries());
          body.qualificationAnswers = prompts.map((_, i) => String(fd.get(`q${i}`) || ""));
          call("POST", body, "Demande transmise : le cabinet la qualifie et revient vers vous.");
          e.currentTarget.reset();
        }}>
          <h2 className="font-serif text-2xl md:col-span-2">Nouvelle demande qualifiée</h2>
          <div><label className={labelCls} htmlFor="actorKind">Vous êtes</label>
            <select id="actorKind" name="actorKind" className={inputCls}>
              {ACTOR_KINDS.map((k) => <option key={k} value={k}>{ACTOR_LABELS[k]}</option>)}
            </select></div>
          <div><label className={labelCls} htmlFor="domain">Domaine</label>
            <select id="domain" name="domain" className={inputCls} value={domain} onChange={(e) => setDomain(e.target.value)}>
              {BUSINESS_DOMAINS.map((d) => <option key={d.code} value={d.code}>{d.code} · {d.label}</option>)}
            </select></div>
          <div><label className={labelCls} htmlFor="kind">Nature</label>
            <select id="kind" name="kind" className={inputCls}><option value="BESOIN">Besoin</option><option value="OFFRE">Offre</option></select></div>
          <div><label className={labelCls} htmlFor="urgency">Urgence déclarée</label>
            <select id="urgency" name="urgency" className={inputCls}><option value="BASSE">Basse</option><option value="NORMALE">Normale</option><option value="HAUTE">Haute</option></select></div>
          <div className="md:col-span-2"><label className={labelCls} htmlFor="title">Titre du dossier</label>
            <input id="title" name="title" required maxLength={180} className={inputCls} placeholder="Distributeur recherché en Europe de l'Ouest" /></div>
          <div><label className={labelCls} htmlFor="companyNameSnapshot">Votre entreprise</label>
            <input id="companyNameSnapshot" name="companyNameSnapshot" maxLength={180} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls} htmlFor="sector">Secteur</label><input id="sector" name="sector" maxLength={120} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="country">Pays / zone</label><input id="country" name="country" maxLength={80} className={inputCls} /></div>
          </div>
          <div className="md:col-span-2"><label className={labelCls} htmlFor="description">Description</label>
            <textarea id="description" name="description" required maxLength={5000} rows={4} className={inputCls} /></div>
          {prompts.map((prompt, i) => (
            <div key={prompt}><label className={labelCls} htmlFor={`q${i}`}>{prompt}</label>
              <input id={`q${i}`} name={`q${i}`} maxLength={1000} className={inputCls} /></div>
          ))}
          {DOMAIN_QUALIFICATION[domain]?.regulated && (
            <p className="border-l-4 border-[#F97316] bg-orange-50 px-4 py-3 text-sm text-slate-700 md:col-span-2">
              {DOMAIN_QUALIFICATION[domain].regulated}
            </p>
          )}
          <button type="submit" disabled={busy} className="min-h-11 bg-[#F97316] px-5 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-[#081625] md:col-span-2">
            Transmettre ma demande au cabinet →
          </button>
        </form>

        <section aria-labelledby="proposals" className="mt-10">
          <h2 id="proposals" className="font-serif text-3xl">Propositions validées par le cabinet</h2>
          {!data ? <p className="mt-3 text-slate-500">Chargement…</p> : data.proposals.length === 0 ? (
            <p className="mt-3 border border-slate-200 bg-white p-5 text-slate-600">
              Aucune proposition pour l&apos;instant. Dès qu&apos;un rapprochement pertinent est validé
              par le cabinet, il apparaîtra ici avec ses raisons et ses écarts — jamais de contact direct imposé.
            </p>
          ) : (
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {data.proposals.map((p: any) => (
                <li key={p.matchId} className="border-2 border-[#F97316] bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F97316]">Dossier {p.myReference} · score {p.score}/100</p>
                  <p className="mt-2 text-sm text-slate-700">
                    Contrepartie anonymisée : domaine {p.counterparty.domain}
                    {p.counterparty.sector ? ` · ${p.counterparty.sector}` : ""}
                    {p.counterparty.country ? ` · ${p.counterparty.country}` : ""}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-slate-600">
                    {p.reasons.map((r: string) => <li key={r}>✓ {r}</li>)}
                    {p.gaps.map((g: string) => <li key={g}>À vérifier : {g}</li>)}
                  </ul>
                  <p className="mt-2 text-xs text-slate-500">{p.nextStep}</p>
                  <div className="mt-4 flex gap-2">
                    <button disabled={busy} className="bg-[#081625] px-4 py-2 text-xs font-bold uppercase text-white"
                      onClick={() => call("PATCH", { matchId: p.matchId, decision: "ACCEPTE" }, "Proposition acceptée : le cabinet organise la mise en relation.")}>Accepter</button>
                    <button disabled={busy} className="border border-slate-300 px-4 py-2 text-xs font-bold uppercase"
                      onClick={() => call("PATCH", { matchId: p.matchId, decision: "REFUSE" }, "Proposition refusée, merci pour votre retour.")}>Refuser</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="my-files" className="mt-10">
          <h2 id="my-files" className="font-serif text-3xl">Mes dossiers</h2>
          {data && data.opportunities.length === 0 ? (
            <p className="mt-3 border border-slate-200 bg-white p-5 text-slate-600">Aucun dossier : décrivez votre premier besoin ou votre première offre ci-dessus.</p>
          ) : (
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {(data?.opportunities || []).map((o: any) => (
                <li key={o.id} className="border border-slate-200 bg-white p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{o.reference} · domaine {o.domain} · {o.kind === "BESOIN" ? "Besoin" : "Offre"}</p>
                  <h3 className="mt-1 font-serif text-xl">{o.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">Étape : {STATUS_LABELS[o.status] || o.status} · Qualification : {o.qualification.toLowerCase().replaceAll("_", " ")}</p>
                  {o.contracts?.length > 0 && <p className="mt-1 text-sm text-slate-600">Contrats : {o.contracts.map((c: any) => `${c.title} (${c.status.toLowerCase().replaceAll("_", " ")})`).join(" · ")}</p>}
                  {o.invoices?.length > 0 && <p className="mt-1 text-sm text-slate-600">Factures : {o.invoices.map((i: any) => `${i.reference} (${i.status.toLowerCase().replaceAll("_", " ")})`).join(" · ")}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

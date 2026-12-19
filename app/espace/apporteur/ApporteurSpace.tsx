"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BUSINESS_DOMAINS, STATUS_LABELS, commissionAmount } from "@/lib/apport-affaires/business";
import PoleLogo from "@/app/components/PoleLogo";

type Row = Record<string, any>;
const inputCls = "w-full border border-white/15 bg-[#0b0f14] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#F97316]";
const labelCls = "block text-[10px] font-bold uppercase tracking-[0.14em] text-white/55";
const btnCls = "inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white disabled:opacity-50";

function fmtAmount(value: number | null | undefined, currency = "EUR"): string {
  if (value === null || value === undefined) return "à contractualiser";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
}

export default function ApporteurSpace({ data }: { data: { profile: Row | null; opportunities: Row[]; commissions: Row[]; payments: Row[] } }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assistantAnswer, setAssistantAnswer] = useState<string | null>(null);
  const profile = data.profile;

  const forecast = data.commissions.filter((c) => ["PREVUE", "A_VALIDER"].includes(c.status));
  const validated = data.commissions.filter((c) => ["VALIDEE", "FACTUREE"].includes(c.status));
  const paid = data.payments.filter((p) => p.status === "REVERSE");
  const sum = (rows: Row[], get: (r: Row) => number | null) =>
    rows.reduce((total, r) => total + (get(r) || 0), 0);

  async function call(url: string, method: string, body: Row, success: string) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const response = await fetch(url, {
        method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Action refusée.");
      setMessage(success);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action refusée.");
    } finally { setBusy(false); }
  }
  function formBody(event: FormEvent<HTMLFormElement>): Row {
    return Object.fromEntries(new FormData(event.currentTarget).entries());
  }

  return (
    <section className="mx-auto w-[min(1180px,calc(100%-40px))] py-12 text-white md:w-[min(1180px,calc(100%-72px))] md:py-16">
      <PoleLogo pole={4} className="mb-6 h-32 w-32" />
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#F97316]">Pôle 4 · Apporteur d&apos;affaires</p>
      <h1 className="mt-3 font-serif text-4xl md:text-5xl">Vos affaires, votre suivi, vos commissions</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-white/60">
        Espace cloisonné : vous ne voyez que vos dossiers. Le cabinet qualifie chaque déclaration,
        propose les rapprochements et valide toute mise en relation — aucun contact n&apos;est
        automatique, vos coordonnées ne sont pas transmises sans accord.
      </p>
      {message && <p role="status" className="mt-5 border-l-4 border-emerald-400 bg-emerald-400/10 px-4 py-3 text-sm">{message}</p>}
      {error && <p role="alert" className="mt-5 border-l-4 border-red-400 bg-red-400/10 px-4 py-3 text-sm">{error}</p>}

      {!profile && (
        <form className="mt-8 max-w-2xl border border-[#F97316]/40 bg-[#0b0f14] p-6" onSubmit={(e) => {
          e.preventDefault();
          call("/api/apport/profile", "POST", formBody(e),
            "Demande envoyée : le cabinet valide votre profil avant l'ouverture des déclarations.");
        }}>
          <h2 className="font-serif text-2xl">Demander l&apos;activation de mon profil apporteur</h2>
          <p className="mt-2 text-sm leading-6 text-white/60">
            Profil complémentaire rattaché à votre compte existant, sans nouveau rôle. Après
            validation par le cabinet, vous pourrez déclarer vos opportunités et suivre vos commissions.
          </p>
          <div className="mt-4 grid gap-3">
            <div><label className={labelCls} htmlFor="profile-activity">Votre activité / réseau</label>
              <input id="profile-activity" name="activity" required maxLength={300} className={inputCls}
                placeholder="Conseil commercial, réseau agroalimentaire…" /></div>
            <div><label className={labelCls} htmlFor="profile-sectors">Secteurs de prédilection</label>
              <input id="profile-sectors" name="sectors" className={inputCls} placeholder="agroalimentaire, logistique" /></div>
            <div><label className={labelCls} htmlFor="profile-zones">Zones géographiques</label>
              <input id="profile-zones" name="zones" className={inputCls} placeholder="Hauts-de-France, Belgique…" /></div>
            <div><label className={labelCls} htmlFor="profile-presentation">Présentation</label>
              <textarea id="profile-presentation" name="presentation" rows={3} className={inputCls} /></div>
            <button type="submit" disabled={busy} className={btnCls}>Envoyer ma demande</button>
          </div>
        </form>
      )}

      {profile && profile.status !== "VALIDE" && (
        <p className="mt-8 border-l-4 border-[#F97316] bg-white/5 px-5 py-4 text-sm leading-7 text-white/75" role="status">
          Profil {profile.displayCode} : <strong>{profile.status.toLowerCase().replaceAll("_", " ")}</strong>.
          {profile.status === "EN_ATTENTE_VALIDATION"
            ? " Le cabinet examine votre demande ; les déclarations s'ouvriront dès la validation. Préparez votre premier dossier : besoin ou offre, domaine, secteur, pays et potentiel déclaré."
            : " Contactez le cabinet pour régulariser votre situation."}
        </p>
      )}

      {profile?.status === "VALIDE" && (
        <>
          <div className="mt-8 grid gap-px bg-white/10 sm:grid-cols-3" aria-label="Vos commissions">
            {[
              ["Prévisionnelles", fmtAmount(sum(forecast, (c) => commissionAmount({ type: String(c.type || ""), amount: c.amount, ratePercent: c.ratePercent, baseAmount: c.baseAmount })))],
              ["Validées / facturées", fmtAmount(sum(validated, (c) => commissionAmount({ type: String(c.type || ""), amount: c.amount, ratePercent: c.ratePercent, baseAmount: c.baseAmount })))],
              ["Payées", fmtAmount(sum(paid, (p) => p.amount))],
            ].map(([title, value]) => (
              <div key={title} className="bg-[#0b0f14] p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">{title}</p>
                <p className="mt-2 font-serif text-3xl">{value}</p>
                <p className="mt-1 text-xs text-white/50">Conditions contractualisées avant chaque opération, aucun taux par défaut.</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <section aria-labelledby="mes-dossiers" className="border border-white/15 bg-[#111] p-6">
              <h2 id="mes-dossiers" className="font-serif text-2xl">Mes dossiers</h2>
              {data.opportunities.length === 0 ? (
                <p className="mt-4 text-sm leading-6 text-white/60">
                  Aucun dossier déclaré pour l&apos;instant. Déclarez votre première opportunité avec
                  le formulaire ci-contre : un besoin que vous connaissez ou une offre à placer.
                  Le cabinet la qualifie et cherche les rapprochements pour vous.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {data.opportunities.map((o) => (
                    <li key={o.id} className="border border-white/15 p-4 text-sm">
                      <span className="flex flex-wrap justify-between gap-2">
                        <strong>{o.reference} · {o.title}</strong>
                        <span className="text-[#F97316]">{STATUS_LABELS[o.status] || o.status}</span>
                      </span>
                      <span className="mt-1 block text-xs text-white/55">
                        {o.kind === "BESOIN" ? "Besoin" : "Offre"} · domaine {o.domain} · {o.sector || "secteur à qualifier"} ·{" "}
                        {o.country || "pays à qualifier"} · potentiel {fmtAmount(o.potentialAmount, o.potentialCurrency)} ({o.potentialBasis.toLowerCase()}) ·{" "}
                        résultat {o.outcome.toLowerCase().replaceAll("_", " ")}
                      </span>
                      {o.exchanges?.length > 0 && (
                        <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs text-white/60">
                          {o.exchanges.map((e: Row) => <li key={e.id}>• {e.title}{e.body ? ` — ${e.body}` : ""}</li>)}
                        </ul>
                      )}
                      <form className="mt-3 flex gap-2" onSubmit={(e) => {
                        e.preventDefault();
                        call("/api/apport/opportunities", "PATCH",
                          { id: o.id, action: "exchange", ...formBody(e) }, "Message ajouté au dossier.");
                      }}>
                        <label className="sr-only" htmlFor={`exchange-${o.id}`}>Ajouter un échange au dossier {o.reference}</label>
                        <input id={`exchange-${o.id}`} name="title" required maxLength={300} className={inputCls}
                          placeholder="Précision, avancement, question…" />
                        <button type="submit" disabled={busy} className={btnCls}>Envoyer</button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              {data.commissions.length > 0 && (
                <>
                  <h3 className="mt-8 font-serif text-xl">Mes commissions</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {data.commissions.map((c) => (
                      <li key={c.id} className="border border-white/10 p-3">
                        {fmtAmount(commissionAmount({ type: String(c.type || ""), amount: c.amount, ratePercent: c.ratePercent, baseAmount: c.baseAmount }), c.currency)} · {c.status.toLowerCase().replaceAll("_", " ")}
                        <span className="block text-xs text-white/55">Déclencheur : {c.trigger}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section aria-labelledby="declarer" className="border border-[#F97316]/40 bg-[#0b0f14] p-6">
              <h2 id="declarer" className="font-serif text-2xl">Déclarer une opportunité</h2>
              <form className="mt-4 grid gap-3" onSubmit={(e) => {
                e.preventDefault();
                call("/api/apport/opportunities", "POST", formBody(e),
                  "Déclaration reçue : le cabinet la qualifie et vous tient informé ici.");
              }}>
                <div><label className={labelCls} htmlFor="decl-title">Titre</label>
                  <input id="decl-title" name="title" required maxLength={180} className={inputCls} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="decl-kind">Nature</label>
                    <select id="decl-kind" name="kind" className={inputCls}>
                      <option value="BESOIN">Besoin</option><option value="OFFRE">Offre</option>
                    </select></div>
                  <div><label className={labelCls} htmlFor="decl-domain">Domaine</label>
                    <select id="decl-domain" name="domain" className={inputCls}>
                      {BUSINESS_DOMAINS.map((d) => <option key={d.code} value={d.code}>{d.code} · {d.label}</option>)}
                    </select></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="decl-sector">Secteur</label>
                    <input id="decl-sector" name="sector" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="decl-country">Pays</label>
                    <input id="decl-country" name="country" className={inputCls} placeholder="France" /></div>
                </div>
                <div><label className={labelCls} htmlFor="decl-company">Entreprise concernée (nom, sans coordonnées)</label>
                  <input id="decl-company" name="companyNameSnapshot" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="decl-keywords">Mots-clés</label>
                  <input id="decl-keywords" name="keywords" className={inputCls} placeholder="distribution, export" /></div>
                <div><label className={labelCls} htmlFor="decl-description">Description</label>
                  <textarea id="decl-description" name="description" required rows={4} className={inputCls}
                    placeholder="Besoin ou offre, contexte, ce qui est recherché…" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="decl-potential">Potentiel estimé (€)</label>
                    <input id="decl-potential" name="potentialAmount" type="number" min="0" step="any" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="decl-basis">Base</label>
                    <select id="decl-basis" name="potentialBasis" className={inputCls}>
                      <option value="DECLARE">Déclaré</option><option value="ESTIME">Estimé</option>
                      <option value="CONSTATE">Constaté</option><option value="OBJECTIF">Objectif</option>
                    </select></div>
                </div>
                <button type="submit" disabled={busy} className={btnCls}>Déclarer au cabinet</button>
                <p className="text-xs leading-5 text-white/50">
                  Ne saisissez pas de coordonnées de tiers : le cabinet les recueillera avec leur
                  provenance et le consentement requis.
                </p>
              </form>
            </section>
          </div>
        </>
      )}
      <section aria-labelledby="assistant-apporteur" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="assistant-apporteur" className="font-serif text-2xl">Assistant commercial</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Réponses locales sur vos seuls dossiers et commissions. Vous êtes notifié par email
          (sans montant ni coordonnée) quand votre profil, un dossier ou une commission évolue.
        </p>
        <form className="mt-4 flex flex-wrap gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget).entries());
          const r = await fetch("/api/apport/assistant", {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
          }).catch(() => null);
          const payload = r ? await r.json().catch(() => ({})) : {};
          setAssistantAnswer(payload.answer || payload.error || "Assistant indisponible.");
        }}>
          <input name="message" required maxLength={500} aria-label="Question à l'assistant commercial"
            className="w-full max-w-xl border border-white/15 bg-[#0b0f14] px-3 py-2.5 text-sm text-white"
            placeholder="Ex. Où en sont mes commissions ?" />
          <button type="submit" className={btnCls}>Demander</button>
        </form>
        {assistantAnswer && <p role="status" className="mt-4 border-l-4 border-[#F97316] bg-white/5 px-4 py-3 text-sm leading-6">{assistantAnswer}</p>}
      </section>
    </section>
  );
}

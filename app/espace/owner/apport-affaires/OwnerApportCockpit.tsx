"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BUSINESS_DOMAINS, STATUS_LABELS, STATUS_TRANSITIONS, commissionAmount,
} from "@/lib/apport-affaires/business";
import BusinessWorldMap from "./BusinessWorldMap";
import EcosystemPanel from "./EcosystemPanel";
import PoleLogo from "@/app/components/PoleLogo";

// Cockpit OWNER Pôle 4 orienté revenus et actions du jour : opportunités
// chaudes, relances dues, négociations, commissions à valider/encaisser,
// matching expliqué à arbitrer, réseau anti-doublons, apporteurs à valider.

type Row = Record<string, any>;
type Data = {
  opportunities: Row[]; companies: Row[]; contacts: Row[]; commissions: Row[];
  contracts: Row[]; invoices: Row[]; payments: Row[]; referrers: Row[];
  matches: Row[]; exchanges: Row[]; indicators: any; profitability?: any; suggestedMatches: Row[];
  mapData: { zones: any[]; unlocatedOpportunities: number; unlocatedCompanies: number };
  assistantBrief: { level: string; title: string; detail: string }[];
  sectorOptions: { code: string; name: string }[];
};

const inputCls = "w-full border border-white/15 bg-[#0b0f14] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#F97316]";
const labelCls = "block text-[10px] font-bold uppercase tracking-[0.14em] text-white/55";
const btnCls = "inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white disabled:opacity-50";
const ghostCls = "inline-flex min-h-11 items-center border border-white/25 px-3 py-2 text-xs font-bold uppercase tracking-[0.08em] text-white/85 hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-50";

function money(totals: Record<string, number> | undefined): string {
  const entries = Object.entries(totals || {});
  if (!entries.length) return "0 €";
  return entries.map(([currency, value]) =>
    new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value)).join(" · ");
}
function fmtAmount(value: number | null | undefined, currency = "EUR"): string {
  if (value === null || value === undefined) return "montant à contractualiser";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
}
function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" }).format(new Date(value));
}

export default function OwnerApportCockpit({ data }: { data: Data }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"TOUTES" | "OWNER" | "EXTERNE">("TOUTES");
  const [selectedId, setSelectedId] = useState<string>(data.opportunities[0]?.id || "");

  const today = useMemo(() => new Date(), []);
  const dueExchanges = data.exchanges.filter((e) => !e.dueAt || new Date(e.dueAt) <= today);
  const overdueOpportunities = data.opportunities.filter((o) =>
    o.outcome === "EN_COURS" && o.nextActionAt && new Date(o.nextActionAt) < today);
  const hotOpportunities = data.opportunities.filter((o) =>
    o.outcome === "EN_COURS" && ["PROPOSITION", "MISE_EN_RELATION", "NEGOCIATION", "CONTRAT"].includes(o.status));
  const toQualify = data.opportunities.filter((o) => o.qualification === "A_QUALIFIER" && o.outcome === "EN_COURS");
  const commissionsToValidate = data.commissions.filter((c) => c.status === "A_VALIDER");
  const referrersPending = data.referrers.filter((r) => r.status === "EN_ATTENTE_VALIDATION");
  const visibleOpportunities = data.opportunities.filter((o) => filter === "TOUTES" || o.ownerKind === filter);
  const selected = data.opportunities.find((o) => o.id === selectedId) || visibleOpportunities[0];
  const ind = data.indicators;

  async function call(url: string, method: string, body: Row, success: string) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const response = await fetch(url, {
        method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const dup = payload.duplicates?.map((d: Row) => `${d.name} (${d.reasons.join(", ")})`).join(" ; ");
        throw new Error([payload.error || "Action refusée.", dup].filter(Boolean).join(" "));
      }
      setMessage(success);
      router.refresh();
      return payload;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action refusée.");
      return null;
    } finally { setBusy(false); }
  }
  function formBody(event: FormEvent<HTMLFormElement>): Row {
    return Object.fromEntries(new FormData(event.currentTarget).entries());
  }

  return (
    <section className="mx-auto w-[min(1280px,calc(100%-40px))] py-12 text-white md:w-[min(1280px,calc(100%-72px))] md:py-16">
      <PoleLogo pole={4} className="mb-6 h-32 w-32" />
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#F97316]">Pôle 4 · Apporteur d&apos;affaires · Cockpit OWNER personnel</p>
      <h1 className="mt-3 font-serif text-4xl md:text-5xl">Apporteur d&apos;affaires & revenus</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-white/60">
        Vos affaires personnelles et celles des apporteurs externes, distinguées. Prévisionnel,
        contractuel, facturé et encaissé ne sont jamais mélangés. Aucun contact n&apos;est automatique :
        chaque mise en relation passe par votre validation.
      </p>
      <datalist id="pole4-sectors">
        {data.sectorOptions.map((sector) => <option key={sector.code} value={sector.name} />)}
      </datalist>
      {message && <p role="status" className="mt-5 border-l-4 border-emerald-400 bg-emerald-400/10 px-4 py-3 text-sm">{message}</p>}
      {error && <p role="alert" className="mt-5 border-l-4 border-red-400 bg-red-400/10 px-4 py-3 text-sm">{error}</p>}

      <div className="mt-8 grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicateurs financiers séparés">
        {[
          ["Prévisionnel commissions", money(ind.forecastCommissions), `Pipeline potentiel : ${money(ind.pipelinePotential)}`],
          ["Contractuel", money(ind.contractual), "Contrats signés + commissions validées"],
          ["Facturé (HT)", money(ind.invoiced), "Factures émises, jamais les brouillons"],
          ["Encaissé net", money(ind.netCollected), `Encaissé ${money(ind.collected)} · reversé ${money(ind.paidOut)}`],
        ].map(([title, value, note]) => (
          <div key={title} className="bg-[#0b0f14] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">{title}</p>
            <p className="mt-2 font-serif text-3xl">{value}</p>
            <p className="mt-1 text-xs text-white/50">{note}</p>
          </div>
        ))}
      </div>
      <div className="mt-px grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicateurs d'activité">
        {[
          ["Opportunités", `${ind.counts.opportunities}`, `${ind.counts.personal} personnelles · ${ind.counts.external} apporteurs`],
          ["Qualifiées → conclues", ind.counts.conversionRate === null ? "—" : `${ind.counts.conversionRate} %`, `${ind.counts.qualified} qualifiées · ${ind.counts.concluded} conclues`],
          ["En négociation", `${ind.counts.inNegotiation}`, "Dossiers au stade négociation"],
          ["À encaisser", money(ind.commissionsToCollect), `À valider : ${money(ind.commissionsToValidate)}`],
        ].map(([title, value, note]) => (
          <div key={title} className="bg-[#111] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">{title}</p>
            <p className="mt-2 font-serif text-2xl">{value}</p>
            <p className="mt-1 text-xs text-white/50">{note}</p>
          </div>
        ))}
      </div>

      <section aria-labelledby="rentabilite" className="mt-10 border border-white/15 bg-[#0b0f14] p-6">
        <h2 id="rentabilite" className="font-serif text-2xl">Rentabilité par domaine et par pays</h2>
        <p className="mt-2 text-sm text-white/55">Prévisionnel, contractuel, facturé, encaissé et net toujours séparés. Retards et litiges comptés.</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {[["Par domaine A-G", data.profitability?.byDomain || []], ["Par pays", data.profitability?.byCountry || []]].map(([title, rows]: any) => (
            <div key={title} className="overflow-x-auto">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#F97316]">{title}</h3>
              <table className="mt-3 w-full text-left text-sm">
                <thead><tr className="text-white/45">{["", "Dossiers", "Négoc.", "Facturé", "Net encaissé", "Retards/litiges"].map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr></thead>
                <tbody>{rows.length === 0 ? <tr><td colSpan={6} className="py-3 text-white/50">Aucune donnée pour l&apos;instant.</td></tr> : rows.map((r: any) => (
                  <tr key={r.key} className="border-t border-white/10">
                    <td className="py-2 pr-3 font-semibold">{r.key}</td><td className="py-2 pr-3">{r.opportunities}</td>
                    <td className="py-2 pr-3">{r.negotiations}</td><td className="py-2 pr-3">{fmtAmount(r.invoiced, "EUR")}</td>
                    <td className="py-2 pr-3">{fmtAmount(r.net, "EUR")}</td><td className="py-2">{r.overdueInvoices} / {r.disputes}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="actions-jour" className="mt-10 border border-[#F97316]/40 bg-[#0b0f14] p-6">
        <h2 id="actions-jour" className="font-serif text-2xl">Actions du jour</h2>
        {dueExchanges.length + overdueOpportunities.length + toQualify.length +
          commissionsToValidate.length + referrersPending.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-white/60">
            Rien en retard. Prochaine étape qui rapporte : créez une opportunité personnelle ou
            ajoutez une entreprise au réseau ci-dessous, puis laissez le matching proposer des
            rapprochements expliqués.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {overdueOpportunities.map((o) => (
              <li key={o.id} className="border border-red-400/40 bg-red-400/5 p-4 text-sm">
                <strong>Relance en retard — {o.reference}</strong> · {o.title}
                <span className="block text-white/55">{o.nextAction || "Prochaine action à définir"} · échéance {fmtDate(o.nextActionAt)}</span>
                <button type="button" className={`${ghostCls} mt-2`} onClick={() => setSelectedId(o.id)}>Ouvrir le dossier</button>
              </li>
            ))}
            {dueExchanges.map((e) => (
              <li key={e.id} className="border border-white/15 p-4 text-sm">
                <strong>{e.kind === "RELANCE" ? "Relance" : "Tâche"} — {e.title}</strong>
                <span className="block text-white/55">Échéance {fmtDate(e.dueAt)}</span>
                <button type="button" disabled={busy} className={`${ghostCls} mt-2`}
                  onClick={() => call("/api/owner/apport/opportunities", "PATCH",
                    { id: e.opportunityId, action: "exchange-done", exchangeId: e.id }, "Tâche marquée comme faite.")}>
                  Marquer fait
                </button>
              </li>
            ))}
            {toQualify.map((o) => (
              <li key={o.id} className="border border-white/15 p-4 text-sm">
                <strong>À qualifier — {o.reference}</strong> · {o.title}
                <span className="block text-white/55">{o.ownerKind === "OWNER" ? "Affaire personnelle" : "Déclaration apporteur"} · domaine {o.domain}</span>
                <button type="button" className={`${ghostCls} mt-2`} onClick={() => setSelectedId(o.id)}>Qualifier</button>
              </li>
            ))}
            {commissionsToValidate.map((c) => (
              <li key={c.id} className="border border-[#c7a15a]/50 bg-[#c7a15a]/5 p-4 text-sm">
                <strong>Commission à arbitrer</strong> · {fmtAmount(commissionAmount({ type: String(c.type || ""), amount: c.amount, ratePercent: c.ratePercent, baseAmount: c.baseAmount }), c.currency)}
                <span className="block text-white/55">Déclencheur : {c.trigger}</span>
                <span className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} className={btnCls}
                    onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "VALIDEE" }, "Commission validée.")}>Valider</button>
                  <button type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "ANNULEE" }, "Commission annulée.")}>Annuler</button>
                </span>
              </li>
            ))}
            {referrersPending.map((r) => (
              <li key={r.id} className="border border-white/15 p-4 text-sm">
                <strong>Apporteur à valider — {r.displayCode}</strong>
                <span className="block text-white/55">{r.activity}</span>
                <span className="mt-2 flex gap-2">
                  <button type="button" disabled={busy} className={btnCls}
                    onClick={() => call("/api/owner/apport/referrers", "PATCH", { id: r.id, to: "VALIDE" }, "Apporteur validé : son espace est ouvert.")}>Valider</button>
                  <button type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/referrers", "PATCH", { id: r.id, to: "REFUSE" }, "Profil apporteur refusé.")}>Refuser</button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {hotOpportunities.length > 0 && (
          <p className="mt-4 text-sm text-white/65">
            <strong className="text-[#F97316]">Opportunités chaudes :</strong>{" "}
            {hotOpportunities.map((o) => `${o.reference} (${STATUS_LABELS[o.status] || o.status})`).join(" · ")}
          </p>
        )}
      </section>

      <section aria-labelledby="assistant-commercial" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="assistant-commercial" className="font-serif text-2xl">Assistant commercial</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Priorités calculées localement à partir de vos compteurs, sans fournisseur IA ni donnée
          personnelle. Il ne contacte personne et n&apos;envoie rien : chaque mise en relation reste
          votre décision tracée.
        </p>
        {data.assistantBrief.length === 0 ? (
          <p className="mt-4 text-sm text-white/60">Aucune priorité détectée : pipeline propre, rien en retard.</p>
        ) : (
          <ol className="mt-4 grid gap-3 md:grid-cols-2">
            {data.assistantBrief.map((priority) => (
              <li key={priority.title} className={`border p-4 text-sm ${priority.level === "HAUTE" ? "border-[#F97316]/60 bg-[#F97316]/5" : "border-white/15"}`}>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">Priorité {priority.level.toLowerCase()}</p>
                <strong className="mt-1 block">{priority.title}</strong>
                <span className="mt-1 block text-white/60">{priority.detail}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="carte-mondiale" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="carte-mondiale" className="font-serif text-2xl">Carte mondiale d&apos;implantation</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Même moteur cartographique et géographique que le Pôle 1, données Pôle 4 uniquement :
          opportunités, entreprises du réseau et partenaires par pays et zones, centroïdes pays
          seulement, aucune coordonnée personnelle.
        </p>
        <div className="mt-4">
          <BusinessWorldMap zones={data.mapData.zones}
            unlocated={data.mapData.unlocatedOpportunities + data.mapData.unlocatedCompanies} />
        </div>
      </section>

      <EcosystemPanel opportunities={data.opportunities} />

      <section aria-labelledby="matching" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="matching" className="font-serif text-2xl">Matching commercial expliqué</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Rapprochements besoin/offre classés par score, avec raisons et écarts. Valider un
          rapprochement n&apos;envoie rien : la mise en relation reste votre geste, tracé.
        </p>
        {data.suggestedMatches.length === 0 ? (
          <p className="mt-4 text-sm text-white/60">
            Aucun rapprochement au seuil pour l&apos;instant. Pour en faire émerger : déclarez au
            moins un besoin et une offre du même domaine, avec secteur, pays et mots-clés renseignés.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {data.suggestedMatches.map((m) => (
              <li key={`${m.sourceId}-${m.targetId}`} className="border border-white/15 p-4 text-sm">
                <p><strong>{m.sourceReference}</strong> {m.sourceTitle} ↔ <strong>{m.targetReference}</strong> {m.targetTitle}</p>
                <p className="mt-1 text-[#F97316]">Score {m.score}/100{m.alreadyDecided ? " · déjà arbitré" : ""}</p>
                <p className="mt-2 text-white/70">Raisons : {m.reasons.join(" · ")}</p>
                {m.gaps.length > 0 && <p className="mt-1 text-white/50">Écarts : {m.gaps.join(" · ")}</p>}
                <span className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} className={btnCls}
                    onClick={() => call("/api/owner/apport/matches", "POST",
                      { sourceId: m.sourceId, targetId: m.targetId, decision: "VALIDE_OWNER" },
                      "Rapprochement validé. Aucun contact automatique : à vous la mise en relation.")}>
                    Valider le rapprochement
                  </button>
                  <button type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/matches", "POST",
                      { sourceId: m.sourceId, targetId: m.targetId, decision: "REFUSE_OWNER" }, "Rapprochement refusé.")}>
                    Refuser
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="pipeline" className="border border-white/15 bg-[#111] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="pipeline" className="font-serif text-2xl">Pipeline des opportunités</h2>
            <div role="group" aria-label="Filtrer les opportunités" className="flex gap-2">
              {(["TOUTES", "OWNER", "EXTERNE"] as const).map((value) => (
                <button key={value} type="button" aria-pressed={filter === value}
                  className={filter === value ? btnCls : ghostCls} onClick={() => setFilter(value)}>
                  {value === "TOUTES" ? "Toutes" : value === "OWNER" ? "Personnelles" : "Apporteurs"}
                </button>
              ))}
            </div>
          </div>
          {visibleOpportunities.length === 0 ? (
            <p className="mt-4 text-sm leading-6 text-white/60">
              Aucune opportunité ici pour l&apos;instant. Créez votre première affaire personnelle
              avec le formulaire ci-contre : besoin ou offre, domaine, secteur et potentiel déclaré.
              Le matching et les relances prendront le relais.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {visibleOpportunities.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => setSelectedId(o.id)} aria-pressed={selected?.id === o.id}
                    className={`w-full border p-4 text-left focus:outline-none focus:ring-2 focus:ring-[#F97316] ${selected?.id === o.id ? "border-[#F97316] bg-[#F97316]/5" : "border-white/15 hover:border-white/40"}`}>
                    <span className="flex flex-wrap justify-between gap-2 text-sm">
                      <strong>{o.reference} · {o.title}</strong>
                      <span className="text-[#F97316]">{STATUS_LABELS[o.status] || o.status}</span>
                    </span>
                    <span className="mt-1 block text-xs text-white/55">
                      {o.kind === "BESOIN" ? "Besoin" : "Offre"} · domaine {o.domain} · {o.sector || "secteur à qualifier"} · {o.country || "pays à qualifier"} ·{" "}
                      {o.ownerKind === "OWNER" ? "affaire personnelle" : "apporteur externe"} · potentiel {fmtAmount(o.potentialAmount, o.potentialCurrency)} ({o.potentialBasis.toLowerCase()})
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="font-serif text-xl">{selected.reference} — {selected.title}</h3>
              <p className="mt-2 text-sm leading-6 text-white/65">{selected.description}</p>
              <p className="mt-2 text-xs text-white/50">
                Provenance : {selected.sourceType.toLowerCase()} · vérification {selected.verificationStatus.toLowerCase()} ·
                qualification {selected.qualification.toLowerCase().replaceAll("_", " ")} · résultat {selected.outcome.toLowerCase().replaceAll("_", " ")}
                {selected.diagnosticSummary ? ` · diagnostic (${(selected.diagnosticBasis || "déclaré").toLowerCase()}) : ${selected.diagnosticSummary}` : ""}
              </p>
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Transitions du cycle">
                {(STATUS_TRANSITIONS[selected.status as keyof typeof STATUS_TRANSITIONS] || []).map((to) => (
                  <button key={to} type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/opportunities", "PATCH",
                      { id: selected.id, action: "transition", to }, `Dossier passé en ${STATUS_LABELS[to] || to}.`)}>
                    → {STATUS_LABELS[to] || to}
                  </button>
                ))}
                {["EN_ATTENTE", "CONCLUE", "PERDUE", "ABANDONNEE", "LITIGIEUSE"].map((to) => (
                  <button key={to} type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/opportunities", "PATCH",
                      { id: selected.id, action: "outcome", to }, "Résultat du dossier mis à jour.")}>
                    {to.toLowerCase().replaceAll("_", " ")}
                  </button>
                ))}
              </div>
              <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
                e.preventDefault();
                call("/api/owner/apport/opportunities", "PATCH",
                  { id: selected.id, action: "qualify", ...formBody(e) }, "Qualification enregistrée.");
              }}>
                <div><label className={labelCls} htmlFor="qualification">Qualification</label>
                  <select id="qualification" name="qualification" className={inputCls} defaultValue={selected.qualification}>
                    <option value="A_QUALIFIER">À qualifier</option><option value="EN_QUALIFICATION">En qualification</option>
                    <option value="QUALIFIE">Qualifié</option><option value="NON_QUALIFIE">Non qualifié</option>
                  </select></div>
                <div><label className={labelCls} htmlFor="verificationStatus">Vérification</label>
                  <select id="verificationStatus" name="verificationStatus" className={inputCls} defaultValue={selected.verificationStatus}>
                    <option value="NON_VERIFIE">Non vérifié</option><option value="DECLARE">Déclaré</option><option value="VERIFIE">Vérifié</option>
                  </select></div>
                <div className="sm:col-span-2"><label className={labelCls} htmlFor="diagnosticSummary">Diagnostic (constaté / déclaré / estimé / objectif)</label>
                  <textarea id="diagnosticSummary" name="diagnosticSummary" rows={2} className={inputCls} defaultValue={selected.diagnosticSummary || ""} /></div>
                <div><label className={labelCls} htmlFor="diagnosticBasis">Base du diagnostic</label>
                  <select id="diagnosticBasis" name="diagnosticBasis" className={inputCls} defaultValue={selected.diagnosticBasis || "DECLARE"}>
                    <option value="CONSTATE">Constaté</option><option value="DECLARE">Déclaré</option>
                    <option value="ESTIME">Estimé</option><option value="OBJECTIF">Objectif</option>
                  </select></div>
                <div className="flex items-end"><button type="submit" disabled={busy} className={btnCls}>Enregistrer</button></div>
              </form>
              <form className="mt-5 grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
                e.preventDefault();
                call("/api/owner/apport/opportunities", "PATCH",
                  { id: selected.id, action: "exchange", ...formBody(e) }, "Échange / relance ajouté au dossier.");
              }}>
                <div><label className={labelCls} htmlFor="exchange-kind">Type</label>
                  <select id="exchange-kind" name="kind" className={inputCls}>
                    <option value="RELANCE">Relance</option><option value="TACHE">Tâche</option>
                    <option value="ECHANGE">Échange</option><option value="RDV">Rendez-vous</option>
                    <option value="APPEL">Appel</option><option value="EMAIL_AUTORISE">E-mail autorisé</option>
                    <option value="NOTE">Note</option>
                  </select></div>
                <div><label className={labelCls} htmlFor="exchange-due">Échéance</label>
                  <input id="exchange-due" name="dueAt" type="date" className={inputCls} /></div>
                <div className="sm:col-span-2"><label className={labelCls} htmlFor="exchange-title">Titre</label>
                  <input id="exchange-title" name="title" required maxLength={300} className={inputCls} placeholder="Relancer sur la proposition" /></div>
                <div className="sm:col-span-2"><button type="submit" disabled={busy} className={btnCls}>Ajouter au dossier</button></div>
              </form>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section aria-labelledby="nouvelle-opportunite" className="border border-[#F97316]/40 bg-[#0b0f14] p-6">
            <h2 id="nouvelle-opportunite" className="font-serif text-2xl">Nouvelle affaire personnelle</h2>
            <form className="mt-4 grid gap-3" onSubmit={async (e) => {
              e.preventDefault();
              const payload = await call("/api/owner/apport/opportunities", "POST", formBody(e), "Opportunité personnelle créée.");
              if (payload?.opportunity?.id) setSelectedId(payload.opportunity.id);
            }}>
              <div><label className={labelCls} htmlFor="opp-title">Titre</label>
                <input id="opp-title" name="title" required maxLength={180} className={inputCls} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="opp-kind">Nature</label>
                  <select id="opp-kind" name="kind" className={inputCls}><option value="BESOIN">Besoin</option><option value="OFFRE">Offre</option></select></div>
                <div><label className={labelCls} htmlFor="opp-domain">Domaine</label>
                  <select id="opp-domain" name="domain" className={inputCls}>
                    {BUSINESS_DOMAINS.map((d) => <option key={d.code} value={d.code}>{d.code} · {d.label}</option>)}
                  </select></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="opp-sector">Secteur</label><input id="opp-sector" name="sector" list="pole4-sectors" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="opp-country">Pays</label><input id="opp-country" name="country" className={inputCls} placeholder="France" /></div>
              </div>
              <div><label className={labelCls} htmlFor="opp-keywords">Mots-clés (matching)</label>
                <input id="opp-keywords" name="keywords" className={inputCls} placeholder="distribution, logistique" /></div>
              <div><label className={labelCls} htmlFor="opp-description">Description</label>
                <textarea id="opp-description" name="description" required rows={3} className={inputCls} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="opp-potential">Potentiel (€)</label>
                  <input id="opp-potential" name="potentialAmount" type="number" min="0" step="any" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="opp-basis">Base du potentiel</label>
                  <select id="opp-basis" name="potentialBasis" className={inputCls}>
                    <option value="DECLARE">Déclaré</option><option value="ESTIME">Estimé</option>
                    <option value="CONSTATE">Constaté</option><option value="OBJECTIF">Objectif</option>
                  </select></div>
              </div>
              <div><label className={labelCls} htmlFor="opp-company">Entreprise du réseau (optionnel)</label>
                <select id="opp-company" name="networkCompanyId" className={inputCls}>
                  <option value="">— aucune —</option>
                  {data.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></div>
              <button type="submit" disabled={busy} className={btnCls}>Créer l&apos;opportunité</button>
            </form>
          </section>

          <section aria-labelledby="reseau" className="border border-white/15 bg-[#111] p-6">
            <h2 id="reseau" className="font-serif text-2xl">Réseau anti-doublons</h2>
            <p className="mt-2 text-sm text-white/60">
              {data.companies.length} entreprise(s), {data.contacts.length} contact(s). Nom normalisé
              et SIREN sont contrôlés : un doublon probable vous est signalé avant création.
            </p>
            <ul className="mt-3 max-h-56 space-y-2 overflow-auto text-sm">
              {data.companies.map((c) => (
                <li key={c.id} className="border border-white/10 p-3">
                  <strong>{c.name}</strong>
                  <span className="block text-xs text-white/55">
                    {c.kind.toLowerCase()} · {c.sector || "secteur ?"} · {c.country || "pays ?"} · {c.verificationStatus.toLowerCase().replaceAll("_", " ")} · {c._count?.contacts ?? 0} contact(s)
                  </span>
                </li>
              ))}
              {data.companies.length === 0 && <li className="text-white/60">Réseau vide : ajoutez votre première entreprise ci-dessous.</li>}
            </ul>
            <form className="mt-4 grid gap-3" onSubmit={(e) => {
              e.preventDefault();
              call("/api/owner/apport/network", "POST", formBody(e), "Entreprise ajoutée au réseau.");
            }}>
              <div><label className={labelCls} htmlFor="net-name">Nom de l&apos;entreprise</label>
                <input id="net-name" name="name" required className={inputCls} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="net-siren">SIREN (si connu)</label><input id="net-siren" name="siren" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="net-kind">Rôle</label>
                  <select id="net-kind" name="kind" className={inputCls}>
                    <option value="CLIENT">Client</option><option value="FOURNISSEUR">Fournisseur</option>
                    <option value="PARTENAIRE">Partenaire</option><option value="PRESTATAIRE">Prestataire</option>
                    <option value="INVESTISSEUR">Investisseur</option><option value="REPRENEUR">Repreneur</option>
                    <option value="AUTRE">Autre</option>
                  </select></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="net-sector">Secteur</label><input id="net-sector" name="sector" list="pole4-sectors" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="net-country">Pays</label><input id="net-country" name="country" className={inputCls} /></div>
              </div>
              <div><label className={labelCls} htmlFor="net-source">Provenance</label>
                <input id="net-source" name="sourceRef" className={inputCls} placeholder="Rencontre, recommandation, source publique…" /></div>
              <label className="flex items-center gap-2 text-sm text-white/70">
                <input type="checkbox" name="confirmDuplicate" value="true" className="h-4 w-4" />
                Créer même si un doublon probable est signalé
              </label>
              <button type="submit" disabled={busy} className={btnCls}>Ajouter au réseau</button>
            </form>
            <form className="mt-6 grid gap-3 border-t border-white/10 pt-5" onSubmit={(e) => {
              e.preventDefault();
              call("/api/owner/apport/network", "POST",
                { ...formBody(e), sourceType: "SOURCING", verificationStatus: "NON_VERIFIE" },
                "Piste de sourcing ajoutée au réseau, à vérifier avant tout contact.");
            }}>
              <h3 className="font-serif text-lg">Sourcing commercial</h3>
              <p className="text-xs leading-5 text-white/55">
                Entreprise repérée par sourcing : provenance obligatoire, statut « non vérifié »
                par défaut, anti-doublons appliqué, aucune coordonnée inventée ni contact automatique.
              </p>
              <div><label className={labelCls} htmlFor="src-name">Entreprise repérée</label>
                <input id="src-name" name="name" required className={inputCls} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="src-sector">Secteur</label>
                  <input id="src-sector" name="sector" list="pole4-sectors" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="src-country">Pays</label>
                  <input id="src-country" name="country" className={inputCls} /></div>
              </div>
              <div><label className={labelCls} htmlFor="src-source">Provenance (source, date, lien public)</label>
                <input id="src-source" name="sourceRef" required className={inputCls} placeholder="Annuaire public, salon, recommandation…" /></div>
              <button type="submit" disabled={busy} className={ghostCls}>Ajouter la piste à vérifier</button>
            </form>
            <form className="mt-6 grid gap-3 border-t border-white/10 pt-5" onSubmit={(e) => {
              e.preventDefault();
              call("/api/owner/apport/network", "POST", { action: "contact", ...formBody(e) }, "Contact ajouté.");
            }}>
              <h3 className="font-serif text-lg">Ajouter un contact</h3>
              <div><label className={labelCls} htmlFor="contact-company">Entreprise</label>
                <select id="contact-company" name="networkCompanyId" required className={inputCls}>
                  {data.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></div>
              <div><label className={labelCls} htmlFor="contact-name">Nom</label>
                <input id="contact-name" name="fullName" required className={inputCls} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={labelCls} htmlFor="contact-email">E-mail (avec provenance)</label>
                  <input id="contact-email" name="email" type="email" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="contact-source">Provenance de la coordonnée</label>
                  <input id="contact-source" name="sourceRef" className={inputCls} placeholder="Carte de visite, site officiel…" /></div>
              </div>
              <button type="submit" disabled={busy || data.companies.length === 0} className={ghostCls}>Ajouter le contact</button>
            </form>
          </section>

          {selected && (
            <section aria-labelledby="finance" className="border border-white/15 bg-[#111] p-6">
              <h2 id="finance" className="font-serif text-2xl">Finances du dossier {selected.reference}</h2>
              <p className="mt-2 text-xs text-white/55">Comptes bancaires et comptabilité : mêmes que le Pôle 1, écritures Pôle 4 distinguées par domaine. <a className="underline" href="/api/owner/apport/comptabilite?format=csv">Exporter la comptabilité Pôle 4 (CSV)</a></p>
              <ul className="mt-3 space-y-2 text-sm">
                {data.commissions.filter((c) => c.opportunityId === selected.id).map((c) => (
                  <li key={c.id} className="border border-white/10 p-3">
                    Commission {c.type.toLowerCase()} · {fmtAmount(commissionAmount({ type: String(c.type || ""), amount: c.amount, ratePercent: c.ratePercent, baseAmount: c.baseAmount }), c.currency)} · {c.status.toLowerCase().replaceAll("_", " ")}
                    <span className="block text-xs text-white/55">Déclencheur : {c.trigger}{c.contractRef ? ` · contrat ${c.contractRef}` : ""}</span>
                    <span className="mt-2 flex flex-wrap gap-2">
                      {c.status === "PREVUE" && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "A_VALIDER" }, "Commission soumise à votre arbitrage.")}>Soumettre à arbitrage</button>}
                      {c.status === "VALIDEE" && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "FACTUREE" }, "Commission marquée facturée.")}>Marquer facturée</button>}
                      {(c.status === "VALIDEE" || c.status === "FACTUREE") && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "ENCAISSEE" }, "Commission marquée encaissée.")}>Marquer encaissée</button>}
                      {c.status === "ENCAISSEE" && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { id: c.id, to: "REVERSEE" }, "Commission marquée reversée.")}>Marquer reversée</button>}
                    </span>
                  </li>
                ))}
                {data.contracts.filter((c) => c.opportunityId === selected.id).map((c) => (
                  <li key={c.id} className="border border-white/10 p-3">Contrat · {c.title} · {fmtAmount(c.amount, c.currency)} · {c.status.toLowerCase().replaceAll("_", " ")}
                    <span className="mt-2 flex flex-wrap gap-2">{[["EN_NEGOCIATION","Négociation"],["SIGNE","Signé"],["EN_COURS","En cours"],["TERMINE","Terminé"],["RESILIE","Résilié"],["LITIGIEUX","Litige"]].map(([to,label]) => (
                      <button key={to} type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { entity: "contract", id: c.id, to }, `Contrat : ${label}.`)}>{label}</button>))}</span></li>
                ))}
                {data.invoices.filter((i) => i.opportunityId === selected.id).map((i) => (
                  <li key={i.id} className="border border-white/10 p-3">Facture {i.reference} · {fmtAmount(i.amountHt, i.currency)} HT · {i.status.toLowerCase().replaceAll("_", " ")}
                    <span className="mt-2 flex flex-wrap gap-2">{[["EMISE","Émise"],["EN_ATTENTE_PAIEMENT","En attente"],["PARTIELLEMENT_PAYEE","Partiellement payée"],["PAYEE","Payée"],["EN_RETARD","En retard"],["LITIGIEUSE","Litige"],["ANNULEE","Annulée"]].map(([to,label]) => (
                      <button key={to} type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { entity: "invoice", id: i.id, to }, `Facture : ${label}.`)}>{label}</button>))}</span></li>
                ))}
                {data.payments.filter((p) => p.opportunityId === selected.id).map((p) => (
                  <li key={p.id} className="border border-white/10 p-3">
                    {p.direction === "ENCAISSEMENT" ? "Encaissement" : "Reversement"} · {fmtAmount(p.amount, p.currency)} · {p.status.toLowerCase()}
                    <span className="mt-2 flex flex-wrap gap-2">{[["ENCAISSE","Encaissé"],["REVERSE","Reversé"],["ECHOUE","Échoué"],["ANNULE","Annulé"]].map(([to,label]) => (
                      <button key={to} type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/finance", "PATCH", { entity: "payment", id: p.id, to }, `Paiement : ${label}.`)}>{label}</button>))}</span>
                  </li>
                ))}
              </ul>
              <form className="mt-5 grid gap-3" onSubmit={(e) => {
                e.preventDefault();
                call("/api/owner/apport/finance", "POST",
                  { action: "commission", opportunityId: selected.id, ...formBody(e) },
                  "Commission enregistrée en prévisionnel, sans taux par défaut.");
              }}>
                <h3 className="font-serif text-lg">Nouvelle commission / honoraire</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="com-type">Type</label>
                    <select id="com-type" name="type" className={inputCls}>
                      <option value="FORFAITAIRE">Forfaitaire</option><option value="PROPORTIONNELLE">Proportionnelle</option>
                    </select></div>
                  <div><label className={labelCls} htmlFor="com-beneficiary">Bénéficiaire</label>
                    <select id="com-beneficiary" name="beneficiaryKind" className={inputCls}>
                      <option value="OWNER">OWNER</option><option value="APPORTEUR">Apporteur du dossier</option>
                      <option value="PARTENAIRE">Partenaire</option><option value="CONSEIL">Conseil</option>
                    </select></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div><label className={labelCls} htmlFor="com-amount">Forfait (€)</label>
                    <input id="com-amount" name="amount" type="number" min="0" step="any" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="com-rate">Taux (%)</label>
                    <input id="com-rate" name="ratePercent" type="number" min="0" max="100" step="any" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="com-base">Assiette (€)</label>
                    <input id="com-base" name="baseAmount" type="number" min="0" step="any" className={inputCls} /></div>
                </div>
                <div><label className={labelCls} htmlFor="com-base-desc">Assiette décrite (si proportionnelle)</label>
                  <input id="com-base-desc" name="baseDescription" className={inputCls} placeholder="Montant HT du contrat signé" /></div>
                <div><label className={labelCls} htmlFor="com-trigger">Déclencheur contractualisé</label>
                  <input id="com-trigger" name="trigger" required className={inputCls} placeholder="Signature du contrat, encaissement…" /></div>
                <div><label className={labelCls} htmlFor="com-contract">Référence du contrat</label>
                  <input id="com-contract" name="contractRef" className={inputCls} /></div>
                <button type="submit" disabled={busy} className={btnCls}>Enregistrer la commission</button>
              </form>
              <form className="mt-6 grid gap-3 border-t border-white/10 pt-5" onSubmit={(e) => {
                e.preventDefault();
                const body = formBody(e);
                call("/api/owner/apport/finance", "POST",
                  { action: body.financeKind, opportunityId: selected.id, ...body }, "Élément financier enregistré.");
              }}>
                <h3 className="font-serif text-lg">Contrat, facture ou paiement</h3>
                <div><label className={labelCls} htmlFor="fin-kind">Élément</label>
                  <select id="fin-kind" name="financeKind" className={inputCls}>
                    <option value="contract">Contrat</option><option value="invoice">Facture</option><option value="payment">Paiement</option>
                  </select></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="fin-title">Titre / référence</label>
                    <input id="fin-title" name="title" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="fin-reference">Référence facture</label>
                    <input id="fin-reference" name="reference" className={inputCls} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="fin-amount">Montant / HT (€)</label>
                    <input id="fin-amount" name="amount" type="number" min="0" step="any" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="fin-direction">Sens du paiement</label>
                    <select id="fin-direction" name="direction" className={inputCls}>
                      <option value="ENCAISSEMENT">Encaissement</option><option value="REVERSEMENT">Reversement</option>
                    </select></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls} htmlFor="fin-status">Statut</label>
                    <select id="fin-status" name="status" className={inputCls}>
                      <option value="">Par défaut selon l&apos;élément</option>
                      <option value="SIGNE">Contrat signé</option><option value="EN_COURS">Contrat en cours</option>
                      <option value="EMISE">Facture émise</option><option value="PAYEE">Facture payée</option>
                      <option value="ENCAISSE">Paiement encaissé</option><option value="REVERSE">Paiement reversé</option>
                      <option value="PREVU">Paiement prévu</option>
                    </select></div>
                  <div><label className={labelCls} htmlFor="fin-due">Échéance</label>
                    <input id="fin-due" name="dueAt" type="date" className={inputCls} /></div>
                </div>
                <button type="submit" disabled={busy} className={ghostCls}>Enregistrer</button>
              </form>
            </section>
          )}

          <section aria-labelledby="apporteurs" className="border border-white/15 bg-[#111] p-6">
            <h2 id="apporteurs" className="font-serif text-2xl">Apporteurs externes</h2>
            {data.referrers.length === 0 ? (
              <p className="mt-3 text-sm text-white/60">
                Aucun apporteur pour l&apos;instant. La page publique /apport-affaires recrute pour
                vous : chaque demande arrivera ici, en attente de votre validation.
              </p>
            ) : (
              <ul className="mt-3 space-y-3 text-sm">
                {data.referrers.map((r) => (
                  <li key={r.id} className="border border-white/10 p-3">
                    <strong>{r.displayCode}</strong> · {r.status.toLowerCase().replaceAll("_", " ")}
                    <span className="block text-xs text-white/55">
                      {r.activity} · {r._count?.opportunities ?? 0} dossier(s) · {r._count?.commissions ?? 0} commission(s)
                    </span>
                    <span className="mt-2 flex gap-2">
                      {r.status === "VALIDE" && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/referrers", "PATCH", { id: r.id, to: "SUSPENDU" }, "Apporteur suspendu.")}>Suspendre</button>}
                      {r.status === "SUSPENDU" && <button type="button" disabled={busy} className={ghostCls}
                        onClick={() => call("/api/owner/apport/referrers", "PATCH", { id: r.id, to: "VALIDE" }, "Apporteur réactivé.")}>Réactiver</button>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { DIAGNOSTIC_STEPS } from "@/lib/apport-affaires/crm";

// Écosystème Pôle 4 dans le cockpit : agenda CRM relances/tâches, diagnostic
// entreprise 10 étapes, sourcing commercial gouverné, assistant local.

const inputCls = "w-full border border-white/15 bg-[#0b0f14] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[#F97316]";
const labelCls = "block text-[10px] font-bold uppercase tracking-[0.14em] text-white/55";
const btnCls = "inline-flex min-h-11 items-center bg-[#F97316] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-white hover:bg-[#e85b0b] disabled:opacity-50";
const ghostCls = "inline-flex min-h-11 items-center border border-white/25 px-3 py-2 text-xs font-bold uppercase tracking-[0.08em] text-white/85 hover:border-[#F97316] hover:text-[#F97316] disabled:opacity-50";
type Row = Record<string, any>;
const BUCKETS: Record<string, string> = {
  EN_RETARD: "En retard", AUJOURD_HUI: "Aujourd'hui", CETTE_SEMAINE: "Cette semaine",
  PLUS_TARD: "Plus tard", SANS_ECHEANCE: "Sans échéance",
};

export default function EcosystemPanel({ opportunities }: { opportunities: Row[] }) {
  const [agenda, setAgenda] = useState<Row[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [diagOpp, setDiagOpp] = useState(opportunities[0]?.id || "");
  const [diagnostic, setDiagnostic] = useState<Row | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [registry, setRegistry] = useState<Row[]>([]);

  async function loadAgenda() {
    const r = await fetch("/api/owner/apport/crm").catch(() => null);
    if (r?.ok) setAgenda((await r.json()).agenda || []);
  }
  async function loadDiagnostic(id: string) {
    if (!id) return;
    const r = await fetch(`/api/owner/apport/crm?opportunityId=${encodeURIComponent(id)}`).catch(() => null);
    if (r?.ok) setDiagnostic((await r.json()).diagnostic);
  }
  useEffect(() => { void loadAgenda(); }, []);
  useEffect(() => { void loadDiagnostic(diagOpp); }, [diagOpp]);

  async function call(url: string, method: string, body: Row, success: string) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const payload = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(payload.error || "Action refusée.");
      setMessage(success);
      await loadAgenda();
      return payload;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action refusée.");
      return null;
    } finally { setBusy(false); }
  }
  const formBody = (e: FormEvent<HTMLFormElement>) =>
    Object.fromEntries(new FormData(e.currentTarget).entries());

  return (
    <>
      <section aria-labelledby="crm-agenda" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="crm-agenda" className="font-serif text-2xl">CRM — relances et tâches</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Agenda classé par échéance. Aucun envoi automatique : vous gardez la main sur chaque contact.
        </p>
        {message && <p role="status" className="mt-3 border-l-4 border-[#F97316] bg-white/5 px-4 py-3 text-sm">{message}</p>}
        {error && <p role="alert" className="mt-3 border-l-4 border-red-500 bg-white/5 px-4 py-3 text-sm">{error}</p>}
        {agenda.length === 0 ? (
          <p className="mt-4 text-sm text-white/60">Aucune relance ni tâche en attente. Ajoutez-en depuis un dossier du pipeline.</p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {agenda.map((item) => (
              <li key={item.id} className={`border p-4 text-sm ${item.bucket === "EN_RETARD" ? "border-[#F97316]/60 bg-[#F97316]/5" : "border-white/15"}`}>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">
                  {BUCKETS[item.bucket]}{item.daysLate ? ` · ${item.daysLate} j` : ""} · {item.reference}
                </p>
                <strong className="mt-1 block">{item.title}</strong>
                <span className="mt-1 block text-white/55">{item.kind}{item.dueAt ? ` · échéance ${new Date(item.dueAt).toLocaleDateString("fr-FR")}` : ""}</span>
                <span className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} className={btnCls}
                    onClick={() => call("/api/owner/apport/crm", "PATCH", { action: "exchange-status", exchangeId: item.id, to: "FAIT" }, "Tâche marquée faite.")}>Fait</button>
                  <button type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/crm", "PATCH", {
                      action: "exchange-status", exchangeId: item.id, to: "A_FAIRE",
                      dueAt: new Date(Date.now() + 7 * 86400000).toISOString(),
                    }, "Relance reportée de 7 jours.")}>Reporter +7 j</button>
                  <button type="button" disabled={busy} className={ghostCls}
                    onClick={() => call("/api/owner/apport/crm", "PATCH", { action: "exchange-status", exchangeId: item.id, to: "ANNULE" }, "Tâche annulée.")}>Annuler</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="diagnostic" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="diagnostic" className="font-serif text-2xl">Diagnostic entreprise outillé</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Parcours en 10 étapes, chaque étape distinguant constaté, déclaré, estimé et objectif.
        </p>
        <div className="mt-4 max-w-md">
          <label className={labelCls} htmlFor="diagOpp">Dossier</label>
          <select id="diagOpp" className={inputCls} value={diagOpp} onChange={(e) => setDiagOpp(e.target.value)}>
            {opportunities.map((o) => <option key={o.id} value={o.id}>{o.reference} — {o.title}</option>)}
          </select>
        </div>
        {diagnostic && (
          <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={async (e) => {
            e.preventDefault();
            const data = formBody(e);
            const steps: Row = {};
            for (const step of DIAGNOSTIC_STEPS) {
              steps[step.code] = {
                done: data[`done-${step.code}`] === "on",
                basis: data[`basis-${step.code}`] || "DECLARE",
                note: data[`note-${step.code}`] || "",
              };
            }
            await call("/api/owner/apport/crm", "PATCH",
              { action: "diagnostic", opportunityId: diagOpp, diagnostic: { steps } }, "Diagnostic enregistré.");
          }}>
            {DIAGNOSTIC_STEPS.map((step, i) => (
              <fieldset key={step.code} className="border border-white/15 p-4">
                <legend className="px-1 text-sm font-bold">{i + 1}. {step.label}</legend>
                <label className="mt-1 flex items-center gap-2 text-sm">
                  <input type="checkbox" name={`done-${step.code}`} defaultChecked={Boolean(diagnostic.steps?.[step.code]?.done)} />
                  Étape réalisée
                </label>
                <label className={`${labelCls} mt-3`} htmlFor={`basis-${step.code}`}>Base</label>
                <select id={`basis-${step.code}`} name={`basis-${step.code}`} className={inputCls}
                  defaultValue={diagnostic.steps?.[step.code]?.basis || "DECLARE"}>
                  <option value="CONSTATE">Constaté</option><option value="DECLARE">Déclaré</option>
                  <option value="ESTIME">Estimé</option><option value="OBJECTIF">Objectif</option>
                </select>
                <label className={`${labelCls} mt-3`} htmlFor={`note-${step.code}`}>Note</label>
                <input id={`note-${step.code}`} name={`note-${step.code}`} className={inputCls}
                  defaultValue={diagnostic.steps?.[step.code]?.note || ""} />
              </fieldset>
            ))}
            <div className="md:col-span-2"><button type="submit" disabled={busy} className={btnCls}>Enregistrer le diagnostic</button></div>
          </form>
        )}
      </section>

      <section aria-labelledby="sourcing" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="sourcing" className="font-serif text-2xl">Sourcing commercial gouverné</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Importez des entreprises (CSV : nom;type;secteur;pays;ville;site;siren;taille) avec leur
          provenance. Statut non vérifié par défaut, anti-doublons, aucune coordonnée inventée,
          aucun contact automatique.
        </p>
        <form className="mt-4 grid gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const payload = await call("/api/owner/apport/sourcing", "POST", formBody(e), "Import terminé.");
          if (payload) setMessage(`Import : ${payload.created} créée(s), ${payload.duplicates} doublon(s), ${payload.rejected} rejetée(s).`);
        }}>
          <div className="grid gap-3 md:grid-cols-2">
            <div><label className={labelCls} htmlFor="sourceType">Provenance</label>
              <select id="sourceType" name="sourceType" className={inputCls} defaultValue="SOURCING">
                <option value="SOURCING">Sourcing</option><option value="RESEAU_OWNER">Réseau OWNER</option>
                <option value="PARTENAIRE">Partenaire</option><option value="PUBLIC">Source publique</option>
                <option value="DECLARATION">Déclaration</option>
              </select></div>
            <div><label className={labelCls} htmlFor="sourceRef">Référence de provenance (obligatoire)</label>
              <input id="sourceRef" name="sourceRef" required className={inputCls} placeholder="Ex. salon, fichier partenaire, annuaire daté…" /></div>
          </div>
          <div><label className={labelCls} htmlFor="csv">Lignes CSV</label>
            <textarea id="csv" name="csv" rows={5} required className={inputCls}
              placeholder={"nom;type;secteur;pays;ville\nExemple SAS;FOURNISSEUR;Agroalimentaire;France;Lille"} /></div>
          <div><button type="submit" disabled={busy} className={btnCls}>Importer dans le réseau</button></div>
        </form>
        <form className="mt-6 flex flex-wrap gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const q = String(formBody(e).registry || "");
          const r = await fetch(`/api/owner/apport/sourcing?registry=${encodeURIComponent(q)}`).catch(() => null);
          const payload = r ? await r.json().catch(() => ({})) : {};
          if (!r?.ok) { setError(payload.error || "Registre public indisponible."); return; }
          setRegistry(payload.registry || []);
        }}>
          <input name="registry" required minLength={2} maxLength={120} className={`${inputCls} max-w-xl`}
            aria-label="Recherche registre public entreprises" placeholder="Passerelle Pôle 1 : rechercher au registre public (nom ou SIREN)…" />
          <button type="submit" disabled={busy} className={ghostCls}>Rechercher</button>
        </form>
        {registry.length > 0 && (
          <ul className="mt-4 grid gap-2">
            {registry.map((row) => (
              <li key={`${row.siren}-${row.siret}`} className="flex flex-wrap items-center justify-between gap-3 border border-white/10 px-4 py-3 text-sm">
                <span>{row.name} · SIREN {row.siren || "—"} · {row.city || "ville non renseignée"}</span>
                <button type="button" disabled={busy || !row.siren} className={ghostCls}
                  onClick={async () => {
                    const payload = await call("/api/owner/apport/sourcing", "POST",
                      { action: "import-registry", siren: row.siren, kind: "CLIENT" }, "Entreprise importée dans le réseau.");
                    if (payload) setRegistry([]);
                  }}>Importer</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="assistant-question" className="mt-10 border border-white/15 bg-[#111] p-6">
        <h2 id="assistant-question" className="font-serif text-2xl">Assistant commercial — question</h2>
        <p className="mt-2 text-sm leading-6 text-white/60">
          Réponses locales sur vos compteurs réels (relances, matching, commissions, carte,
          négociations). Il ne transmet aucune coordonnée et ne contacte personne.
        </p>
        <form className="mt-4 flex flex-wrap gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const payload = await call("/api/owner/apport/assistant", "POST", formBody(e), "Réponse de l'assistant ci-dessous.");
          if (payload) setAnswer(payload.answer);
        }}>
          <input name="message" required maxLength={500} className={`${inputCls} max-w-xl`}
            aria-label="Question à l'assistant commercial" placeholder="Ex. Quelles relances sont en retard ?" />
          <button type="submit" disabled={busy} className={btnCls}>Demander</button>
        </form>
        {answer && <p role="status" className="mt-4 border-l-4 border-[#F97316] bg-white/5 px-4 py-3 text-sm leading-6">{answer}</p>}
      </section>
    </>
  );
}

"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { TRAINING_FAMILIES, TRAINING_FORMATS, TRAINING_LEVELS, TRAINING_MODALITIES } from "@/lib/formation/training";

const field = "w-full border border-white/15 bg-[#081625] px-3 py-2 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
const button = "border border-[#F97316] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F97316] disabled:opacity-60 hover:bg-[#F97316]/10";

export type OwnerProfileView = {
  id: string; displayCode: string; category: string; verificationStatus: string;
  expertise: string; zones: string; modality: string; userName: string | null; userEmail: string; userRole: string;
  documents: { id: string; kind: string; name: string; reviewStatus: string; scanStatus: string }[];
  availabilitiesCount: number; missionsCount: number;
};
export type OwnerMissionView = {
  id: string; companyName: string; family: string; format: string; status: string; headcount: number;
  objectives: string; trainerCode: string | null;
  sessions: { id: string; title: string; startsAt: string; status: string }[];
  learners: { id: string; displayName: string }[];
  certificates: { id: string; learnerId: string; reference: string; status: string }[];
};

export default function OwnerFoundationsBoard({ profiles, missions, companies, requests }: {
  profiles: OwnerProfileView[]; missions: OwnerMissionView[];
  companies: { id: string; name: string }[];
  requests: { id: string; label: string }[];
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/owner/formation/foundations", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) { setError(result?.error || "Action refusée."); setBusy(false); return; }
      window.location.reload();
    } catch { setError("Connexion indisponible."); setBusy(false); }
  }
  const verified = profiles.filter((p) => p.verificationStatus === "VERIFIE");

  return (
    <div className="space-y-10">
      {error && <p role="alert" className="border border-red-400/40 p-4 text-sm text-red-300">{error}</p>}

      <section aria-label="Profils formateurs">
        <h2 className="font-serif text-2xl">Profils formateurs ({profiles.length})</h2>
        <p className="mt-2 text-sm text-white/55">
          Vérification strictement OWNER. Les justificatifs ne sont visibles que par vous et le formateur.
        </p>
        {profiles.length === 0
          ? <p className="mt-4 border border-white/10 p-5 text-sm text-white/45">Aucun profil complémentaire créé.</p>
          : <ul className="mt-4 space-y-4">{profiles.map((p) => (
            <li key={p.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{p.displayCode}</span>
              {" · "}{p.category.replaceAll("_", " ")}{" · "}{p.userName ?? "Sans nom"} ({p.userEmail}, rôle {p.userRole})
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{p.verificationStatus.replaceAll("_", " ")}</span>
              <p className="mt-2 text-white/55">{p.expertise} · {p.zones} · {p.modality.replaceAll("_", " ")}</p>
              <p className="mt-1 text-white/40">{p.availabilitiesCount} plage(s) de disponibilité privée(s) · {p.missionsCount} mission(s)</p>
              <ul className="mt-3 space-y-2">
                {p.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 border border-white/10 p-3">
                    <span>{d.kind.replaceAll("_", " ")} · {d.name} · scan {d.scanStatus}</span>
                    <span className="uppercase tracking-[0.12em] text-white/50">{d.reviewStatus.replaceAll("_", " ")}</span>
                    <a className="text-[#F97316] underline" href={`/api/formation/trainer/documents/${d.id}`}>Ouvrir (OWNER)</a>
                    <button disabled={busy} className={button} onClick={() => act({ action: "document-review", id: d.id, status: "ACCEPTE" })}>Accepter</button>
                    <button disabled={busy} className={button} onClick={() => act({ action: "document-review", id: d.id, status: "REFUSE" })}>Refuser</button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <button disabled={busy} className={button} onClick={() => act({ action: "profile-transition", id: p.id, status: "VERIFIE" })}>Vérifier le profil</button>
                <button disabled={busy} className={button} onClick={() => act({ action: "profile-transition", id: p.id, status: "SUSPENDU" })}>Suspendre</button>
                <button disabled={busy} className={button} onClick={() => act({ action: "profile-transition", id: p.id, status: "REFUSE" })}>Refuser</button>
                <button disabled={busy} className={button} onClick={() => act({ action: "profile-transition", id: p.id, status: "EN_ATTENTE_VERIFICATION" })}>Remettre en attente</button>
              </div>
            </li>))}</ul>}
      </section>

      <section className="border border-white/10 bg-[#0b1725] p-6" aria-label="Créer une mission">
        <h2 className="font-serif text-2xl">Créer une mission</h2>
        <p className="mt-2 text-sm text-white/55">
          Depuis une demande entreprise qualifiée, ou manuellement. Aucun tarif ni engagement n&apos;est fixé ici.
        </p>
        <form className="mt-5 grid gap-4 sm:grid-cols-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget).entries());
          void act({ action: "mission-create", ...data, headcount: Number(data.headcount || 1) });
        }}>
          <label><span className={label}>Demande qualifiée (optionnel)</span>
            <select name="requestRecordId" className={field} defaultValue="">
              <option value="">— Mission manuelle —</option>
              {requests.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select></label>
          <label><span className={label}>Entreprise (si manuelle)</span>
            <select name="companyId" className={field} defaultValue="">
              <option value="">— Depuis la demande —</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label><span className={label}>Famille</span>
            <select name="family" required className={field}>
              {TRAINING_FAMILIES.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
            </select></label>
          <label><span className={label}>Format</span>
            <select name="format" required className={field}>
              {TRAINING_FORMATS.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
            </select></label>
          <label><span className={label}>Modalité</span>
            <select name="modality" required className={field} defaultValue="HYBRIDE">
              {TRAINING_MODALITIES.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}
            </select></label>
          <label><span className={label}>Niveau</span>
            <select name="level" required className={field} defaultValue="MIXTE">
              {TRAINING_LEVELS.map((l) => <option key={l} value={l}>{l.replaceAll("_", " ")}</option>)}
            </select></label>
          <label><span className={label}>Effectif visé</span>
            <input name="headcount" type="number" min={1} defaultValue={1} required className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Objectifs *</span>
            <input name="objectives" required minLength={10} maxLength={3000} className={field} /></label>
          <div><button disabled={busy} className={button}>Créer la mission</button></div>
        </form>
      </section>

      <section aria-label="Missions">
        <h2 className="font-serif text-2xl">Missions ({missions.length})</h2>
        {missions.length === 0
          ? <p className="mt-4 border border-white/10 p-5 text-sm text-white/45">Aucune mission créée.</p>
          : <ul className="mt-4 space-y-4">{missions.map((m) => (
            <li key={m.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{m.family.replaceAll("_", " ")}</span>
              {" · "}{m.companyName}{" · "}{m.headcount} participant(s)
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{m.status.replaceAll("_", " ")}</span>
              <p className="mt-2 text-white/55">{m.objectives}</p>
              <p className="mt-1 text-white/45">
                Formateur : {m.trainerCode ?? "à assigner"} · {m.sessions.length} session(s) · {m.learners.length} salarié(s)
              </p>
              <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget).entries());
                void act({ action: "mission-assign", id: m.id, trainerProfileId: data.trainerProfileId });
              }}>
                <label className="min-w-64"><span className={label}>Assigner un formateur vérifié</span>
                  <select name="trainerProfileId" required className={field}>
                    {verified.map((p) => <option key={p.id} value={p.id}>{p.displayCode} · {p.category.replaceAll("_", " ")}</option>)}
                  </select></label>
                <button disabled={busy || verified.length === 0} className={button}>Assigner</button>
              </form>
              <div className="mt-3 flex flex-wrap gap-2">
                {["PLANIFIEE", "EN_COURS", "TERMINEE", "A_ASSIGNER", "ANNULEE"].map((status) => (
                  <button key={status} disabled={busy} className={button}
                    onClick={() => act({ action: "mission-transition", id: m.id, status })}>
                    {status.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
              <form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={(e: FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget).entries());
                void act({
                  action: "session-create", missionId: m.id, ...data,
                  startsAt: new Date(String(data.startsAt)).toISOString(),
                  endsAt: new Date(String(data.endsAt)).toISOString(),
                });
              }}>
                <label><span className={label}>Session *</span><input name="title" required minLength={2} maxLength={200} className={field} /></label>
                <label><span className={label}>Début *</span><input name="startsAt" type="datetime-local" required className={field} /></label>
                <label><span className={label}>Fin *</span><input name="endsAt" type="datetime-local" required className={field} /></label>
                <label><span className={label}>Modalité</span>
                  <select name="modality" required className={field} defaultValue="HYBRIDE">
                    {TRAINING_MODALITIES.map((mod) => <option key={mod} value={mod}>{mod.replaceAll("_", " ")}</option>)}
                  </select></label>
                <label><span className={label}>Lieu</span><input name="location" maxLength={300} className={field} /></label>
                <div className="flex items-end"><button disabled={busy} className={button}>Ajouter la session</button></div>
              </form>
              <ul className="mt-3 space-y-1 text-white/45">
                {m.sessions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2">
                    <span>{s.title} — {new Date(s.startsAt).toLocaleString("fr-FR")} ({s.status.replaceAll("_", " ")})</span>
                    <button disabled={busy} className={button} onClick={() => act({ action: "session-transition", id: s.id, status: "REALISEE" })}>Réalisée</button>
                    <button disabled={busy} className={button} onClick={() => act({ action: "session-transition", id: s.id, status: "ANNULEE" })}>Annuler</button>
                  </li>
                ))}
              </ul>
              <ul className="mt-3 space-y-1 text-white/45">
                {m.learners.map((l) => {
                  const certificate = m.certificates.find((c) => c.learnerId === l.id);
                  return (
                    <li key={l.id} className="flex flex-wrap items-center gap-2">
                      <span>Salarié : {l.displayName}</span>
                      {certificate
                        ? <>
                            <span>Attestation {certificate.reference} ({certificate.status.replaceAll("_", " ")})</span>
                            <button disabled={busy} className={button}
                              onClick={() => act({ action: "certificate-revoke", id: certificate.id })}>Révoquer</button>
                          </>
                        : <button disabled={busy} className={button}
                            onClick={() => act({ action: "certificate-issue", missionId: m.id, learnerId: l.id })}>
                            Émettre l&apos;attestation de participation
                          </button>}
                    </li>
                  );
                })}
              </ul>
            </li>))}</ul>}
      </section>
    </div>
  );
}

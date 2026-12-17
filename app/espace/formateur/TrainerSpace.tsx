"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import { TRAINER_CATEGORIES, TRAINING_MODALITIES } from "@/lib/formation/training";
import { TRAINER_DOCUMENT_KINDS } from "@/lib/formation/foundations";

const field = "w-full border border-white/15 bg-[#081625] px-4 py-3 text-sm text-white outline-none focus:border-[#F97316]";
const label = "mb-2 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55";
const button = "border border-[#F97316] bg-[#F97316] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#081625] disabled:opacity-60";

async function send(url: string, init: RequestInit): Promise<string | null> {
  try {
    const res = await fetch(url, init);
    const result = await res.json().catch(() => null) as { error?: string } | null;
    if (!res.ok) return result?.error || "Action refusée.";
    window.location.reload();
    return null;
  } catch { return "Connexion indisponible."; }
}

export type TrainerSpaceProfile = {
  displayCode: string; category: string; verificationStatus: string; presentation: string;
  expertise: string; zones: string; modality: string; languages: string | null; publicHeadline: string | null;
} | null;
export type TrainerSpaceDocument = { id: string; kind: string; name: string; reviewStatus: string; createdAt: string };
export type TrainerSpaceAvailability = { id: string; startsAt: string; endsAt: string; kind: string; note: string | null };
export type TrainerSpaceMission = {
  id: string; family: string; format: string; status: string; companyName: string;
  sessions: { id: string; title: string; startsAt: string; endsAt: string; modality: string; status: string }[];
  learners: { id: string; displayName: string }[];
};

export default function TrainerSpace({ profile, documents, availabilities, missions, hasApplication }: {
  profile: TrainerSpaceProfile; documents: TrainerSpaceDocument[];
  availabilities: TrainerSpaceAvailability[]; missions: TrainerSpaceMission[]; hasApplication: boolean;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true); setError("");
    const failure = await action();
    if (failure) { setError(failure); setBusy(false); }
  }
  const json = (body: unknown): RequestInit => ({
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });

  if (!profile) {
    return (
      <section className="border border-white/10 bg-[#0b1725] p-6">
        <h2 className="font-serif text-2xl">Profil complémentaire formateur</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/55">
          Votre compte conserve son rôle actuel : le profil formateur s&apos;y rattache, sans rôle dédié.
          {hasApplication
            ? " Votre candidature est retrouvée : créez le profil pour déposer vos justificatifs privés et vos disponibilités."
            : " Déposez d'abord votre candidature formateur, puis revenez créer le profil."}
        </p>
        {hasApplication
          ? <button disabled={busy} onClick={() => run(() => send("/api/formation/trainer/profile", json({})))} className={`${button} mt-5`}>
              Créer mon profil formateur
            </button>
          : <a href="/espace/formateur/candidature" className={`${button} mt-5 inline-block`}>Déposer ma candidature</a>}
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
      </section>
    );
  }

  return (
    <div className="space-y-10">
      {error && <p role="alert" className="border border-red-400/40 p-4 text-sm text-red-300">{error}</p>}
      <section className="border border-white/10 bg-[#0b1725] p-6" aria-label="Profil formateur">
        <h2 className="font-serif text-2xl">Profil {profile.displayCode}</h2>
        <p className="mt-2 text-sm text-white/55">
          Statut de vérification : <span className="uppercase tracking-[0.12em] text-[#F97316]">{profile.verificationStatus.replaceAll("_", " ")}</span>
          {" · "}Les entreprises voient ce code anonymisé, jamais votre nom, vos justificatifs ni votre calendrier.
        </p>
        <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget).entries());
          void run(() => send("/api/formation/trainer/profile", { ...json(data), method: "PATCH" }));
        }}>
          <label><span className={label}>Catégorie *</span>
            <select name="category" required defaultValue={profile.category} className={field}>
              {TRAINER_CATEGORIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select></label>
          <label><span className={label}>Modalité *</span>
            <select name="modality" required defaultValue={profile.modality} className={field}>
              {TRAINING_MODALITIES.map((m) => <option key={m} value={m}>{m.replaceAll("_", " ")}</option>)}
            </select></label>
          <label className="sm:col-span-2"><span className={label}>Accroche publique anonymisée</span>
            <input name="publicHeadline" maxLength={160} defaultValue={profile.publicHeadline ?? ""} className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Présentation professionnelle *</span>
            <textarea name="presentation" required minLength={20} maxLength={3000} rows={4} defaultValue={profile.presentation} className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Expertises *</span>
            <textarea name="expertise" required minLength={5} maxLength={1500} rows={3} defaultValue={profile.expertise} className={field} /></label>
          <label><span className={label}>Zones *</span>
            <input name="zones" required maxLength={500} defaultValue={profile.zones} className={field} /></label>
          <label><span className={label}>Langues</span>
            <input name="languages" maxLength={300} defaultValue={profile.languages ?? ""} className={field} /></label>
          <div className="sm:col-span-2">
            <button disabled={busy} className={button}>Enregistrer le profil</button>
            <p className="mt-3 text-xs leading-5 text-white/40">
              Changer de catégorie repasse le profil en attente de vérification du cabinet.
            </p>
          </div>
        </form>
      </section>

      <section className="border border-white/10 bg-[#0b1725] p-6" aria-label="Justificatifs privés">
        <h2 className="font-serif text-2xl">Justificatifs privés ({documents.length})</h2>
        <p className="mt-2 text-sm leading-6 text-white/55">
          Visibles par vous et, pour vérification, par l&apos;OWNER uniquement. Contrôle antivirus obligatoire :
          si le scan est indisponible, le dépôt est refusé sans enregistrement.
        </p>
        <form className="mt-5 grid gap-4 sm:grid-cols-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          void run(() => send("/api/formation/trainer/documents", { method: "POST", body: form }));
        }}>
          <label><span className={label}>Type *</span>
            <select name="kind" required className={field}>
              {TRAINER_DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{k.replaceAll("_", " ")}</option>)}
            </select></label>
          <label className="sm:col-span-2"><span className={label}>Fichier PDF, DOC, DOCX ou JPEG, 10 Mo max *</span>
            <input name="file" type="file" required accept=".pdf,.doc,.docx,.jpg,.jpeg" className={field} /></label>
          <div><button disabled={busy} className={button}>Déposer le justificatif</button></div>
        </form>
        <ul className="mt-5 space-y-2 text-sm">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 border border-white/10 p-3">
              <span>{d.kind.replaceAll("_", " ")} · {d.name}</span>
              <span className="uppercase tracking-[0.12em] text-white/50">{d.reviewStatus.replaceAll("_", " ")}</span>
              <a className="text-[#F97316] underline" href={`/api/formation/trainer/documents/${d.id}`}>Télécharger</a>
            </li>
          ))}
        </ul>
      </section>

      <section className="border border-white/10 bg-[#0b1725] p-6" aria-label="Disponibilités privées">
        <h2 className="font-serif text-2xl">Disponibilités privées ({availabilities.length})</h2>
        <p className="mt-2 text-sm leading-6 text-white/55">
          Calendrier privé : les entreprises ne voient que des possibilités agrégées par jour, sans identité ni horaire.
        </p>
        <form className="mt-5 grid gap-4 sm:grid-cols-4" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget).entries());
          void run(() => send("/api/formation/trainer/availability", json({
            ...data,
            startsAt: new Date(String(data.startsAt)).toISOString(),
            endsAt: new Date(String(data.endsAt)).toISOString(),
          })));
        }}>
          <label><span className={label}>Début *</span><input name="startsAt" type="datetime-local" required className={field} /></label>
          <label><span className={label}>Fin *</span><input name="endsAt" type="datetime-local" required className={field} /></label>
          <label><span className={label}>Type *</span>
            <select name="kind" required className={field}>
              <option value="DISPONIBLE">Disponible</option>
              <option value="INDISPONIBLE">Indisponible</option>
            </select></label>
          <label><span className={label}>Note privée</span><input name="note" maxLength={500} className={field} /></label>
          <div><button disabled={busy} className={button}>Ajouter la plage</button></div>
        </form>
        <ul className="mt-5 space-y-2 text-sm">
          {availabilities.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border border-white/10 p-3">
              <span>{new Date(a.startsAt).toLocaleString("fr-FR")} → {new Date(a.endsAt).toLocaleString("fr-FR")}</span>
              <span className="uppercase tracking-[0.12em] text-white/50">{a.kind}</span>
              <button disabled={busy} className="text-red-300 underline"
                onClick={() => run(() => send(`/api/formation/trainer/availability?id=${encodeURIComponent(a.id)}`, { method: "DELETE" }))}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Missions assignées">
        <h2 className="font-serif text-2xl">Missions assignées ({missions.length})</h2>
        {missions.length === 0
          ? <p className="mt-4 border border-white/10 p-5 text-sm text-white/45">
              Aucune mission assignée. L&apos;assignation suit la vérification du profil et la décision du cabinet.
            </p>
          : <ul className="mt-4 space-y-3">{missions.map((m) => (
            <li key={m.id} className="border border-white/10 bg-[#0b1725] p-5 text-sm">
              <span className="text-[#F97316]">{m.family.replaceAll("_", " ")}</span>
              {" · "}{m.format.replaceAll("_", " ")}{" · "}{m.companyName}
              <span className="float-right uppercase tracking-[0.12em] text-white/50">{m.status.replaceAll("_", " ")}</span>
              <p className="mt-2 text-white/55">
                {m.sessions.length} session(s) · {m.learners.length} salarié(s) inscrit(s)
                {m.learners.length > 0 ? ` : ${m.learners.map((l) => l.displayName).join(", ")}` : ""}
              </p>
              <ul className="mt-2 space-y-1 text-white/45">
                {m.sessions.map((s) => (
                  <li key={s.id}>{s.title} — {new Date(s.startsAt).toLocaleString("fr-FR")} ({s.modality.replaceAll("_", " ")}, {s.status.replaceAll("_", " ")})</li>
                ))}
              </ul>
            </li>))}</ul>}
      </section>
    </div>
  );
}

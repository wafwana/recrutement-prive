"use client";

import { useState } from "react";
import type { NotificationCategory } from "@/lib/notifications/service";

export type CategoryView = {
  category: NotificationCategory;
  label: string;
  description: string;
  editable: boolean;
};

type RgpdType = "export" | "suppression";

const RGPD_SECTIONS: Array<{
  type: RgpdType;
  title: string;
  description: string;
  confirmationLabel: string;
  buttonLabel: string;
}> = [
  {
    type: "export",
    title: "Demander l'export de mes données",
    description:
      "Notre équipe préparera une copie des données de votre compte et vous la transmettra après vérification de votre identité, dans un délai cible d'un mois. Aucun export automatique n'est généré depuis cette page.",
    confirmationLabel: "Je confirme demander l'export des données de mon compte.",
    buttonLabel: "Enregistrer ma demande d'export",
  },
  {
    type: "suppression",
    title: "Demander la suppression de mon compte et de mes données",
    description:
      "Votre demande sera tracée et traitée par notre équipe après vérification de votre identité, dans un délai cible d'un mois. Aucune donnée n'est supprimée automatiquement à l'envoi de ce formulaire ; certaines données peuvent devoir être conservées pour des obligations légales, ce qui vous sera expliqué lors du traitement.",
    confirmationLabel:
      "Je confirme demander la suppression de mon compte et de mes données, en sachant qu'elle n'est pas immédiate ni automatique.",
    buttonLabel: "Enregistrer ma demande de suppression",
  },
];

export default function ParametresClient({
  categories,
  initialPreferences,
}: {
  categories: CategoryView[];
  initialPreferences: Record<NotificationCategory, boolean>;
}) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [savingCategory, setSavingCategory] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rgpdState, setRgpdState] = useState<
    Record<RgpdType, { confirmation: boolean; reason: string; sending: boolean; done: string | null }>
  >({
    export: { confirmation: false, reason: "", sending: false, done: null },
    suppression: { confirmation: false, reason: "", sending: false, done: null },
  });

  async function toggle(category: NotificationCategory, enabled: boolean) {
    const previous = preferences;
    setPreferences({ ...preferences, [category]: enabled });
    setSavingCategory(category);
    setNotice(null);
    setError(null);
    try {
      const response = await fetch("/api/compte/preferences-notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [category]: enabled }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { preferences?: Record<NotificationCategory, boolean>; error?: string }
        | null;
      if (!response.ok || !payload?.preferences) {
        throw new Error(payload?.error || "La mise à jour a échoué.");
      }
      setPreferences(payload.preferences);
      setNotice(enabled ? "Notification activée." : "Notification désactivée.");
    } catch (caught) {
      setPreferences(previous);
      setError(
        caught instanceof Error
          ? `${caught.message} Votre réglage précédent a été conservé.`
          : "La mise à jour a échoué. Votre réglage précédent a été conservé.",
      );
    } finally {
      setSavingCategory(null);
    }
  }

  async function submitRgpd(type: RgpdType) {
    const state = rgpdState[type];
    if (!state.confirmation || state.sending) return;
    setRgpdState((current) => ({ ...current, [type]: { ...current[type], sending: true } }));
    setError(null);
    try {
      const response = await fetch("/api/compte/demandes-rgpd", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type,
          confirmation: true,
          reason: state.reason.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;
      if (!response.ok) throw new Error(payload?.error || "La demande n'a pas pu être enregistrée.");
      setRgpdState((current) => ({
        ...current,
        [type]: {
          confirmation: false,
          reason: "",
          sending: false,
          done: payload?.message || "Demande enregistrée.",
        },
      }));
    } catch (caught) {
      setRgpdState((current) => ({ ...current, [type]: { ...current[type], sending: false } }));
      setError(caught instanceof Error ? caught.message : "La demande n'a pas pu être enregistrée.");
    }
  }

  return (
    <div className="mt-10 space-y-10">
      <section aria-labelledby="notifications-title" className="border border-white/10 p-5 sm:p-7">
        <h2 id="notifications-title" className="font-serif text-2xl">
          Notifications par email
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
          Choisissez les emails que vous recevez. Vos coordonnées, votre CV et le contenu de vos
          messages ne sont jamais inclus dans ces emails. Chaque email non transactionnel contient
          aussi un lien de désinscription.
        </p>
        <div aria-live="polite" className="mt-4 min-h-6 text-sm">
          {notice ? <p className="text-emerald-300">{notice}</p> : null}
          {error ? (
            <p role="alert" className="text-red-300">
              {error}
            </p>
          ) : null}
        </div>
        <ul className="mt-2 divide-y divide-white/10">
          {categories.map((item) => {
            const enabled = preferences[item.category];
            const inputId = `notification-${item.category}`;
            return (
              <li key={item.category} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-xl">
                  <label htmlFor={inputId} className="text-sm font-semibold text-white">
                    {item.label}
                  </label>
                  <p className="mt-1 text-sm leading-6 text-white/55">{item.description}</p>
                  {!item.editable ? (
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#f1ce8b]">
                      Toujours actif (transactionnel)
                    </p>
                  ) : null}
                </div>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-xs uppercase tracking-[0.14em] text-white/50" aria-hidden="true">
                    {enabled ? "Activé" : "Désactivé"}
                  </span>
                  <input
                    id={inputId}
                    type="checkbox"
                    role="switch"
                    checked={enabled}
                    disabled={!item.editable || savingCategory !== null}
                    onChange={(event) => void toggle(item.category, event.target.checked)}
                    aria-describedby={`${inputId}-state`}
                    className="h-6 w-11 cursor-pointer appearance-none rounded-full border border-white/25 bg-white/10 transition checked:border-[#c7a15a] checked:bg-[#c7a15a]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b] disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <span id={`${inputId}-state`} className="sr-only">
                    {item.label} : {enabled ? "activé" : "désactivé"}
                    {item.editable ? "" : ", non modifiable"}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="rgpd-title" className="border border-white/10 p-5 sm:p-7">
        <h2 id="rgpd-title" className="font-serif text-2xl">
          Vos données (RGPD)
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
          Ces demandes sont enregistrées et tracées, puis traitées par une personne de notre
          équipe après vérification de votre identité. Délai cible : un mois. Rien n&apos;est
          exporté ni supprimé automatiquement.
        </p>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {RGPD_SECTIONS.map((section) => {
            const state = rgpdState[section.type];
            const confirmId = `rgpd-confirm-${section.type}`;
            const reasonId = `rgpd-reason-${section.type}`;
            return (
              <div key={section.type} className="border border-white/10 p-5">
                <h3 className="text-base font-semibold">{section.title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/55">{section.description}</p>
                {state.done ? (
                  <p role="status" className="mt-4 border border-emerald-300/30 bg-emerald-300/10 p-4 text-sm leading-6 text-emerald-100">
                    {state.done}
                  </p>
                ) : (
                  <>
                    <label htmlFor={reasonId} className="mt-4 block text-xs uppercase tracking-[0.14em] text-white/50">
                      Précision facultative (500 caractères maximum)
                    </label>
                    <textarea
                      id={reasonId}
                      value={state.reason}
                      maxLength={500}
                      rows={3}
                      onChange={(event) =>
                        setRgpdState((current) => ({
                          ...current,
                          [section.type]: { ...current[section.type], reason: event.target.value },
                        }))
                      }
                      className="mt-2 w-full border border-white/15 bg-white/5 p-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
                    />
                    <div className="mt-4 flex items-start gap-3">
                      <input
                        id={confirmId}
                        type="checkbox"
                        checked={state.confirmation}
                        onChange={(event) =>
                          setRgpdState((current) => ({
                            ...current,
                            [section.type]: {
                              ...current[section.type],
                              confirmation: event.target.checked,
                            },
                          }))
                        }
                        className="mt-1 h-5 w-5 shrink-0 accent-[#c7a15a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
                      />
                      <label htmlFor={confirmId} className="text-sm leading-6 text-white/75">
                        {section.confirmationLabel}
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={!state.confirmation || state.sending}
                      onClick={() => void submitRgpd(section.type)}
                      className="mt-5 inline-flex min-h-11 items-center border border-[#c7a15a]/60 px-4 py-2 text-sm font-semibold text-[#f1ce8b] transition hover:bg-[#c7a15a]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {state.sending ? "Enregistrement…" : section.buttonLabel}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

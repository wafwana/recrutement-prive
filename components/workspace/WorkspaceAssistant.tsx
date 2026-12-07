"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";

type WorkspaceAssistantRole = "OWNER" | "ADMIN" | "CONSULTANT" | "ENTREPRISE" | "CANDIDAT";
type MessageAction = { labelKey: string; href: string };
type Message = { role: "assistant" | "user"; text: string; actions?: MessageAction[]; nextSteps?: string[] };

export default function WorkspaceAssistant({ role }: { role: WorkspaceAssistantRole }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = value.trim();
    if (!message || busy) return;
    setError("");
    setBusy(true);
    setMessages((items) => [...items, { role: "user", text: message }]);
    setValue("");
    try {
      const response = await fetch("/api/workspace-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, locale }),
      });
      const result = await response.json() as { answer?: unknown; error?: unknown; questions?: unknown; actions?: unknown; nextSteps?: unknown };
      if (!response.ok || typeof result.answer !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : t("assistant_error"));
      }
      const questions = Array.isArray(result.questions)
        ? result.questions.filter((question): question is string => typeof question === "string")
        : [];
      const actions = Array.isArray(result.actions)
        ? result.actions.filter((action): action is MessageAction =>
            Boolean(action) &&
            typeof action === "object" &&
            typeof (action as MessageAction).labelKey === "string" &&
            typeof (action as MessageAction).href === "string" &&
            ((action as MessageAction).href.startsWith("/espace/") ||
              (role === "OWNER" && (action as MessageAction).href === "/owner/permissions")),
          )
        : [];
      const nextSteps = Array.isArray(result.nextSteps)
        ? result.nextSteps.filter((step): step is string => typeof step === "string").slice(0, 8)
        : [];
      const text = [result.answer, ...questions].join("\n");
      setMessages((items) => [...items, { role: "assistant", text, actions, nextSteps }]);
    } catch (submitError) {
      setMessages((items) => items.slice(0, -1));
      setError(submitError instanceof Error ? submitError.message : t("assistant_error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="fixed bottom-4 end-4 z-50" aria-label={t("assistant_title")}>
      {open ? (
        <section role="dialog" aria-modal="false" aria-labelledby="workspace-assistant-title" className="mb-3 flex max-h-[min(70vh,34rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#111419] shadow-2xl">
          <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <h2 id="workspace-assistant-title" className="text-sm font-semibold text-[#f1ce8b]">{t("assistant_title")}</h2>
              <p className="text-xs text-white/55">{t(`assistant_role_${role.toLowerCase()}`)}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("assistant_close")} className="rounded px-2 py-1 text-white/70 hover:bg-white/10">×</button>
          </header>
          <p className="border-b border-white/10 px-4 py-2 text-xs text-white/55">{t("assistant_privacy")}</p>
          <div className="min-h-28 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.length === 0 ? <p className="text-sm text-white/75">{t("assistant_welcome")}</p> : null}
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`rounded-lg px-3 py-2 text-sm ${item.role === "user" ? "ms-6 bg-white/10" : "me-6 bg-[#c7a15a]/10 text-white/90"}`}>
                <p className="whitespace-pre-line">{item.text}</p>
                {item.nextSteps?.length ? (
                  <div className="mt-3 border-t border-white/10 pt-2">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f1ce8b]">Étapes de prise en charge</p>
                    <ol className="list-inside list-decimal space-y-1 text-xs text-white/65">
                      {item.nextSteps.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                  </div>
                ) : null}
                {item.actions?.length ? (
                  <nav aria-label={t("assistant_actions")} className="mt-2 flex flex-wrap gap-2">
                    {item.actions.map((action) => (
                      <Link key={action.href} href={action.href} className="rounded border border-white/15 px-2 py-1 text-xs text-[#f1ce8b] hover:bg-white/10">
                        {t(action.labelKey)}
                      </Link>
                    ))}
                  </nav>
                ) : null}
              </div>
            ))}
            {busy ? <p className="text-sm text-white/50">{t("assistant_thinking")}</p> : null}
            {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-3">
            <label className="sr-only" htmlFor="workspace-assistant-message">{t("assistant_message_label")}</label>
            <input
              id="workspace-assistant-message"
              maxLength={1000}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={t("assistant_placeholder")}
              className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40"
            />
            <button type="submit" disabled={busy || !value.trim()} className="rounded-md bg-[#c7a15a] px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">
              {t("assistant_send")}
            </button>
          </form>
        </section>
      ) : null}
      <button type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)} className="ms-auto flex min-h-11 items-center gap-2 rounded-full border border-[#f1ce8b]/70 bg-[#17191d] px-4 py-2 text-sm font-semibold text-[#f1ce8b] shadow-lg hover:bg-[#22252a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]">
        <span aria-hidden="true">✦</span>{t("assistant_open")}
      </button>
    </aside>
  );
}

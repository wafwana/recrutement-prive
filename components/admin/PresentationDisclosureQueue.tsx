"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";

type DisclosureRequest = {
  id: string;
  reason: string | null;
  requestedAt: string;
  candidateConsent: boolean;
  candidateAlias: string;
  companyAlias: string;
};

export default function PresentationDisclosureQueue() {
  const { t, locale } = useI18n();
  const [requests, setRequests] = useState<DisclosureRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadRequests = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/trust/disclosure", { cache: "no-store" });
      const result = await response.json() as { requests?: unknown; error?: unknown };
      if (!response.ok || !Array.isArray(result.requests)) {
        throw new Error(typeof result.error === "string" ? result.error : t("presentation_queue_error"));
      }
      const validated = result.requests.filter((item): item is DisclosureRequest => {
        if (!item || typeof item !== "object") return false;
        const request = item as Record<string, unknown>;
        return typeof request.id === "string"
          && (typeof request.reason === "string" || request.reason === null)
          && typeof request.requestedAt === "string"
          && typeof request.candidateConsent === "boolean"
          && typeof request.candidateAlias === "string"
          && typeof request.companyAlias === "string";
      });
      setRequests(validated);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("presentation_queue_error"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function decide(request: DisclosureRequest, decision: "APPROVE" | "REJECT") {
    const confirmation = decision === "APPROVE"
      ? t("presentation_queue_confirm_approve")
      : t("presentation_queue_confirm_reject");
    if (!window.confirm(confirmation)) return;

    setBusyId(request.id);
    setError("");
    try {
      const response = await fetch("/api/trust/disclosure", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: request.id, decision }),
      });
      const result = await response.json() as { error?: unknown };
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : t("presentation_queue_error"));
      }
      setRequests((current) => current.filter((item) => item.id !== request.id));
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : t("presentation_queue_error"));
    } finally {
      setBusyId("");
    }
  }

  return (
    <div>
      <h1 className="mb-3 font-serif text-4xl">{t("presentation_queue_title")}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-7 text-white/55">{t("presentation_queue_description")}</p>
      {loading ? <p role="status" className="text-sm text-white/55">{t("presentation_queue_loading")}</p> : null}
      {error ? <p role="alert" className="mb-4 text-sm text-red-300">{error}</p> : null}
      {!loading && !error && requests.length === 0 ? (
        <p className="border border-white/10 bg-[#111] p-6 text-sm text-white/55">{t("presentation_queue_empty")}</p>
      ) : null}
      <div className="space-y-4">
        {requests.map((request) => (
          <article key={request.id} className="border border-white/10 bg-[#111] p-6">
            <div className="grid gap-4 md:grid-cols-2">
              <p className="text-sm text-white/80"><span className="text-white/45">{t("presentation_queue_candidate")}:</span> {request.candidateAlias}</p>
              <p className="text-sm text-white/80"><span className="text-white/45">{t("presentation_queue_company")}:</span> {request.companyAlias}</p>
              <p className="text-sm text-white/65"><span className="text-white/45">{t("presentation_queue_reason")}:</span> {request.reason || "—"}</p>
              <p className="text-sm text-white/65"><span className="text-white/45">{t("presentation_queue_requested")}:</span> {new Intl.DateTimeFormat(locale).format(new Date(request.requestedAt))}</p>
              <p className={`text-sm ${request.candidateConsent ? "text-emerald-200" : "text-amber-200"}`}>
                {request.candidateConsent ? t("presentation_queue_consent_given") : t("presentation_queue_consent_missing")}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" disabled={busyId === request.id || !request.candidateConsent} onClick={() => void decide(request, "APPROVE")} className="min-h-11 rounded border border-emerald-500/50 px-4 py-2 text-sm text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-50">{t("presentation_queue_approve")}</button>
              <button type="button" disabled={busyId === request.id} onClick={() => void decide(request, "REJECT")} className="min-h-11 rounded border border-white/20 px-4 py-2 text-sm text-white/70 hover:bg-white/5 disabled:opacity-50">{t("presentation_queue_reject")}</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  APPLICATION_STATUS_LABELS_FR,
  CONSULTANT_APPLICATION_STATUSES,
  CONSULTANT_SEARCH_MAX_LENGTH,
  DEFAULT_CONSULTANT_FILTERS,
  applicationStatusLabelFr,
  consultantAllowedTransitions,
  filterConsultantPipeline,
  type ConsultantPipelineFilters,
  type ConsultantPipelineRow,
} from "@/lib/consultant/pipeline";
import { updateConsultantApplicationStatus } from "./pipeline-actions";

type Props = {
  rows: ConsultantPipelineRow[];
  jobs: Array<{ id: string; title: string; companyName: string }>;
  sectors: Array<{ code: string; label: string }>;
  truncated: boolean;
  canManage: boolean;
};

const inputClass =
  "w-full border border-white/10 bg-[#111] px-3 py-2.5 text-sm text-white outline-none focus:border-[#c7a15a]/60";
const labelClass =
  "block text-[10px] uppercase tracking-[0.18em] text-white/45";

function formatDateFr(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "Date inconnue"
    : date.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
}

export default function ConsultantDashboard({
  rows,
  jobs,
  sectors,
  truncated,
  canManage,
}: Props) {
  const router = useRouter();
  const [filters, setFilters] = useState<ConsultantPipelineFilters>(
    DEFAULT_CONSULTANT_FILTERS,
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const filtered = useMemo(
    () => filterConsultantPipeline(rows, filters),
    [rows, filters],
  );
  const counts = CONSULTANT_APPLICATION_STATUSES.map((status) => ({
    status,
    count: rows.filter((row) => row.status === status).length,
  }));
  const hasActiveFilters =
    JSON.stringify(filters) !== JSON.stringify(DEFAULT_CONSULTANT_FILTERS);

  const set = <K extends keyof ConsultantPipelineFilters>(
    key: K,
    value: ConsultantPipelineFilters[K],
  ) => setFilters((current) => ({ ...current, [key]: value }));

  const qualify = (row: ConsultantPipelineRow, toStatus: string) => {
    setFeedback(null);
    setPendingId(row.id);
    startTransition(async () => {
      try {
        await updateConsultantApplicationStatus(row.id, toStatus, row.updatedAt);
        setFeedback(
          `Candidature qualifiée : ${applicationStatusLabelFr(toStatus)}.`,
        );
        router.refresh();
      } catch (error) {
        setFeedback(
          error instanceof Error
            ? error.message
            : "Qualification impossible pour le moment.",
        );
      } finally {
        setPendingId(null);
      }
    });
  };

  return (
    <>
      <div className="mt-12 grid gap-px bg-white/10 sm:grid-cols-2 md:grid-cols-4">
        {[
          ["Candidatures", rows.length],
          ["Entretiens", rows.filter((r) => r.status === "INTERVIEW").length],
          [
            "Présélectionnées",
            rows.filter((r) => r.status === "SHORTLISTED").length,
          ],
          ["Recrutées", rows.filter((r) => r.status === "HIRED").length],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-[#111] p-7">
            <span className="text-[10px] uppercase tracking-[0.22em] text-white/40">
              {label}
            </span>
            <p className="mt-6 font-serif text-4xl text-[#c7a15a]">{value}</p>
          </div>
        ))}
      </div>

      <section
        className="mt-10 border border-white/10 p-5 sm:p-8"
        aria-labelledby="consultant-pipeline-title"
      >
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">
          Pilotage
        </p>
        <h2 id="consultant-pipeline-title" className="mt-3 font-serif text-2xl">
          Pipeline candidats
        </h2>
        <p className="mt-2 max-w-3xl text-xs leading-6 text-white/45">
          Score et explications du moteur de matching unifié existant.
          Qualification étape par étape uniquement : la présentation à
          l&apos;entreprise reste une décision OWNER, le refus et le
          recrutement restent des décisions entreprise/OWNER. Aucune
          coordonnée candidat n&apos;est affichée ici.
        </p>
        {truncated ? (
          <p className="mt-3 border border-[#c7a15a]/30 bg-[#c7a15a]/5 p-3 text-xs text-[#e8cf9a]">
            Fenêtre bornée aux 200 candidatures les plus récemment mises à
            jour : des candidatures plus anciennes peuvent ne pas apparaître.
          </p>
        ) : null}
        {!canManage ? (
          <p className="mt-3 border border-white/10 p-3 text-xs text-white/50">
            Lecture seule : la permission de gestion des candidats
            (CANDIDATES_MANAGE) ne vous a pas été accordée par l&apos;OWNER,
            les actions de qualification sont donc masquées et refusées côté
            serveur.
          </p>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {counts.map(({ status, count }) => (
            <button
              key={status}
              type="button"
              onClick={() =>
                set("status", filters.status === status ? "" : status)
              }
              aria-pressed={filters.status === status}
              className={`border p-4 text-left transition ${
                filters.status === status
                  ? "border-[#c7a15a]/70 bg-[#c7a15a]/10"
                  : "border-white/10 hover:border-white/25"
              }`}
            >
              <span className="text-[10px] uppercase tracking-[0.14em] text-white/45">
                {APPLICATION_STATUS_LABELS_FR[status]}
              </span>
              <span className="mt-3 block font-serif text-2xl">{count}</span>
            </button>
          ))}
        </div>

        <form
          className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(event) => event.preventDefault()}
          aria-label="Filtres du pipeline consultant"
        >
          <div className="sm:col-span-2">
            <label htmlFor="consultant-search" className={labelClass}>
              Recherche (nom, métier, compétence, offre, entreprise)
            </label>
            <input
              id="consultant-search"
              type="search"
              value={filters.search}
              maxLength={CONSULTANT_SEARCH_MAX_LENGTH}
              onChange={(event) => set("search", event.target.value)}
              placeholder="Ex. production, Lille, TypeScript…"
              className={`${inputClass} mt-2`}
            />
          </div>
          <div>
            <label htmlFor="consultant-status" className={labelClass}>
              Statut
            </label>
            <select
              id="consultant-status"
              value={filters.status}
              onChange={(event) => set("status", event.target.value)}
              className={`${inputClass} mt-2`}
            >
              <option value="">Tous les statuts</option>
              {CONSULTANT_APPLICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {APPLICATION_STATUS_LABELS_FR[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="consultant-sort" className={labelClass}>
              Tri
            </label>
            <select
              id="consultant-sort"
              value={filters.sort}
              onChange={(event) =>
                set(
                  "sort",
                  event.target.value as ConsultantPipelineFilters["sort"],
                )
              }
              className={`${inputClass} mt-2`}
            >
              <option value="score">Score décroissant</option>
              <option value="recent">Candidatures récentes</option>
              <option value="oldest">Candidatures anciennes</option>
            </select>
          </div>
          <div>
            <label htmlFor="consultant-job" className={labelClass}>
              Offre
            </label>
            <select
              id="consultant-job"
              value={filters.jobId}
              onChange={(event) => set("jobId", event.target.value)}
              className={`${inputClass} mt-2`}
            >
              <option value="">Toutes les offres</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} · {job.companyName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="consultant-sector" className={labelClass}>
              Secteur / métier (taxonomie)
            </label>
            <select
              id="consultant-sector"
              value={filters.sectorCode}
              onChange={(event) => set("sectorCode", event.target.value)}
              className={`${inputClass} mt-2`}
            >
              <option value="">Tous les secteurs</option>
              {sectors.map((sector) => (
                <option key={sector.code} value={sector.code}>
                  {sector.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="consultant-min-score" className={labelClass}>
              Score minimal
            </label>
            <select
              id="consultant-min-score"
              value={filters.minScore}
              onChange={(event) => set("minScore", Number(event.target.value))}
              className={`${inputClass} mt-2`}
            >
              <option value={0}>Tous les scores</option>
              <option value={50}>50 % et plus</option>
              <option value={70}>70 % et plus</option>
              <option value={85}>85 % et plus</option>
            </select>
          </div>
          <div>
            <label htmlFor="consultant-period" className={labelClass}>
              Date de candidature
            </label>
            <select
              id="consultant-period"
              value={filters.periodDays}
              onChange={(event) =>
                set("periodDays", Number(event.target.value))
              }
              className={`${inputClass} mt-2`}
            >
              <option value={0}>Toutes les dates</option>
              <option value={7}>7 derniers jours</option>
              <option value={30}>30 derniers jours</option>
              <option value={90}>90 derniers jours</option>
            </select>
          </div>
        </form>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <p className="text-xs text-white/50" role="status">
            {filtered.length} candidature{filtered.length > 1 ? "s" : ""}{" "}
            affichée{filtered.length > 1 ? "s" : ""} sur {rows.length}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_CONSULTANT_FILTERS)}
              className="border border-white/15 px-3 py-2 text-[10px] uppercase tracking-[0.14em] text-white/60 hover:border-[#c7a15a]/60 hover:text-[#c7a15a]"
            >
              Réinitialiser les filtres
            </button>
          ) : null}
        </div>
        {feedback ? (
          <p
            className="mt-4 border border-[#c7a15a]/40 bg-[#c7a15a]/5 p-3 text-sm text-[#e8cf9a]"
            role="status"
            aria-live="polite"
          >
            {feedback}
          </p>
        ) : null}

        <div className="mt-8 space-y-3">
          {rows.length === 0 ? (
            <div className="border border-white/10 p-6 text-sm leading-7 text-white/50">
              <p className="font-serif text-lg text-white/75">
                Aucune candidature pour le moment.
              </p>
              <p className="mt-2">
                Dès qu&apos;un candidat postule à une offre, sa candidature
                apparaîtra ici avec son score de compatibilité expliqué.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-white/10 p-6 text-sm leading-7 text-white/50">
              <p className="font-serif text-lg text-white/75">
                Aucune candidature ne correspond à ces filtres.
              </p>
              <p className="mt-2">
                Élargissez la recherche, baissez le score minimal ou
                réinitialisez les filtres pour revoir l&apos;ensemble du
                pipeline.
              </p>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_CONSULTANT_FILTERS)}
                className="mt-4 border border-[#c7a15a]/50 px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] text-[#c7a15a]"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            filtered.map((row) => {
              const transitions = canManage
                ? consultantAllowedTransitions(row.status, row.presented)
                : [];
              return (
                <article key={row.id} className="border border-white/10 p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <p className="font-serif text-xl">
                        {row.candidate.name || "Candidat sans nom renseigné"}
                      </p>
                      <p className="mt-1 text-xs text-white/45">
                        {row.candidate.headline || "Profil professionnel"} ·{" "}
                        {row.candidate.location || "Localisation inconnue"} ·
                        candidature du {formatDateFr(row.createdAt)}
                      </p>
                      <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-[#c7a15a]">
                        {row.job.title} · {row.job.companyName}
                        {row.job.subCategoryLabel || row.job.categoryLabel
                          ? ` · ${row.job.subCategoryLabel ?? row.job.categoryLabel}`
                          : ""}
                      </p>
                      <p className="mt-2 text-xs text-white/50">
                        Compétences : {row.matching.skillMatches}/
                        {row.matching.requiredSkills || "—"} · Expérience :{" "}
                        {row.matching.experienceYears ?? "—"} /{" "}
                        {row.matching.requiredExperienceYears ?? "—"} ans ·
                        Critères évaluables : {row.matching.criteriaCoverage}
                        /100
                      </p>
                      {row.presented ? (
                        <p className="mt-3 inline-block border border-[#c7a15a]/40 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-[#e8cf9a]">
                          Présentée par l&apos;OWNER — statut piloté côté
                          OWNER/entreprise
                        </p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-left md:text-right">
                      <p className="font-serif text-3xl text-[#c7a15a]">
                        {row.matching.score}%
                      </p>
                      <span className="text-[10px] uppercase tracking-[0.16em] text-white/50">
                        {applicationStatusLabelFr(row.status)}
                      </span>
                    </div>
                  </div>

                  <details className="mt-4 border-t border-white/10 pt-4">
                    <summary className="cursor-pointer text-xs text-white/60 hover:text-[#c7a15a]">
                      Pourquoi ce score ? Écarts et critères
                    </summary>
                    <div className="mt-3 grid gap-4 text-xs leading-6 text-white/55 md:grid-cols-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">
                          Raisons
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-4">
                          {row.matching.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                        {row.matching.matchedSkills.length ? (
                          <p className="mt-3">
                            Compétences correspondantes :{" "}
                            {row.matching.matchedSkills.join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.14em] text-white/40">
                          Écarts à vérifier
                        </p>
                        {row.matching.missingSkills.length ? (
                          <p className="mt-2">
                            Compétences requises non confirmées :{" "}
                            {row.matching.missingSkills.join(", ")}
                          </p>
                        ) : (
                          <p className="mt-2">
                            Aucune compétence requise manquante détectée.
                          </p>
                        )}
                        {row.matching.partialCriteria.length ? (
                          <ul className="mt-2 list-disc space-y-1 pl-4">
                            {row.matching.partialCriteria.map((criterion) => (
                              <li key={criterion}>
                                Critère partiel : {criterion}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {row.matching.absentCriteria.length ? (
                          <p className="mt-2">
                            Critères absents de l&apos;offre, non évalués (ni
                            récompensés ni pénalisés) :{" "}
                            {row.matching.absentCriteria.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </details>

                  {transitions.length ? (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                      {transitions.map((toStatus) => (
                        <button
                          key={toStatus}
                          type="button"
                          disabled={pendingId === row.id}
                          onClick={() => qualify(row, toStatus)}
                          className="border border-[#c7a15a]/50 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-[#c7a15a] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {pendingId === row.id
                            ? "Qualification…"
                            : `Passer en « ${APPLICATION_STATUS_LABELS_FR[toStatus]} »`}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </section>
    </>
  );
}

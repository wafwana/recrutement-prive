import Link from "next/link";

type Match = {
  jobId: string;
  title: string;
  companyName: string;
  location: string | null;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
  criteriaCoverage?: number;
  absentCriteria?: string[];
};

const DISPLAY_THRESHOLD = 25;

export default function CandidateJobMatches({ matches }: { matches: Match[] }) {
  return (
    <section className="mt-10 border border-white/10 bg-[#111] p-7">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-[#c7a15a]">Matching candidat</p>
          <h2 className="mt-2 font-serif text-2xl text-white">Les offres qui correspondent à votre profil.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Le classement est calculé à partir de votre profil actuel, critère par critère. Les correspondances partielles restent visibles avec leurs écarts expliqués : aucun score n'est masqué. Vous pouvez ouvrir une offre puis candidater directement, ou écarter une recommandation qui ne vous convient pas.
          </p>
          <Link
            href="/espace/candidat/offres"
            className="mt-3 inline-block border border-[#c7a15a]/50 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7a15a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1ce8b]"
          >
            Rechercher parmi toutes les offres →
          </Link>
        </div>
        <span className="text-[10px] uppercase tracking-[0.16em] text-white/30">{matches.filter((match) => match.score >= DISPLAY_THRESHOLD).length} recommandation{matches.filter((match) => match.score >= DISPLAY_THRESHOLD).length > 1 ? "s" : ""} · {matches.filter((match) => match.score < DISPLAY_THRESHOLD).length} correspondance{matches.filter((match) => match.score < DISPLAY_THRESHOLD).length > 1 ? "s" : ""} partielle{matches.filter((match) => match.score < DISPLAY_THRESHOLD).length > 1 ? "s" : ""}</span>
      </div>

      {matches.length === 0 ? (
        <div className="mt-6 border border-white/10 p-5 text-sm text-white/40">
          Aucune offre ouverte n'est actuellement publiée. Dès qu'une offre paraît, elle apparaîtra ici avec son score expliqué, même en correspondance partielle. Complétez votre profil et vos compétences pour améliorer le matching.
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {matches.map((match) => (
            <article key={match.jobId} className="border border-white/10 p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <p className="font-serif text-xl text-white">{match.title}{match.score < DISPLAY_THRESHOLD && <span className="ml-3 align-middle text-[9px] uppercase tracking-[0.16em] text-amber-300/80">Correspondance partielle</span>}</p>
                  <p className="mt-1 text-xs text-white/45">{match.companyName} · {match.location || "Localisation non précisée"}</p>
                  <p className="mt-3 text-xs leading-5 text-white/50">{match.reasons.join(" ")}</p>
                  {match.matchedSkills.length > 0 && (
                    <p className="mt-2 text-xs text-emerald-300/80">Compétences correspondantes : {match.matchedSkills.slice(0, 6).join(", ")}</p>
                  )}
                  {match.missingSkills.length > 0 && (
                    <p className="mt-2 text-xs text-white/30">Écarts à combler : {match.missingSkills.slice(0, 5).join(", ")}</p>
                  )}
                  {match.absentCriteria && match.absentCriteria.length > 0 && (
                    <p className="mt-2 text-xs text-white/25">Critères non renseignés sur l'offre, donc non évalués : {match.absentCriteria.join(" ")}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="min-w-20 border border-[#c7a15a]/30 px-4 py-3 text-center">
                    <p className="font-serif text-2xl text-[#c7a15a]">{match.score}</p>
                    <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">/100</p>
                  </div>
                  <Link
                    href={`/offres/${match.jobId}`}
                    className="border border-[#c7a15a]/50 px-4 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7a15a]"
                  >
                    Voir l'offre →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

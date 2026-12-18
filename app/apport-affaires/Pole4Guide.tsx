import { POLE4_GUIDES, type GuideAudience } from "@/lib/apport-affaires/guides";

// Guide utilisateur Pôle 4 intégré à chaque espace (OWNER, apporteur,
// entreprise). Replié par défaut pour ne pas gêner le travail quotidien.
export default function Pole4Guide({ audience }: { audience: GuideAudience }) {
  const guide = POLE4_GUIDES[audience];
  return (
    <details className="mx-auto my-8 w-[min(1100px,calc(100%-40px))] border border-white/10 bg-white/5 px-5 py-4 md:w-[min(1100px,calc(100%-72px))]">
      <summary className="cursor-pointer text-sm font-semibold text-white">
        {guide.title}
      </summary>
      <p className="mt-3 text-sm leading-7 text-white/70">{guide.intro}</p>
      <ol className="mt-4 space-y-3">
        {guide.steps.map((step) => (
          <li key={step.title} className="text-sm leading-6 text-white/70">
            <span className="font-semibold text-white">{step.title}.</span> {step.detail}
          </li>
        ))}
      </ol>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm leading-6 text-white/60">
        {guide.guardrails.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}

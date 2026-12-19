const POLE_LOGOS = {
  2: {
    src: "/visuals/pole-2-solutions-technologiques.svg",
    alt: "Logo Pôle 2 — Solutions technologiques, RP Global Partners",
  },
  3: {
    src: "/visuals/pole-3-formation-ia.svg",
    alt: "Logo Pôle 3 — Formation IA, RP Global Partners",
  },
  4: {
    src: "/visuals/pole-4-apporteur-d-affaires.svg",
    alt: "Logo Pôle 4 — Apporteur d'affaires, RP Global Partners",
  },
} as const;

export default function PoleLogo({
  pole,
  className = "h-20 w-20",
}: {
  pole: keyof typeof POLE_LOGOS;
  className?: string;
}) {
  const logo = POLE_LOGOS[pole];
  return (
    <img
      src={logo.src}
      alt={logo.alt}
      width={512}
      height={512}
      loading="lazy"
      className={`${className} shrink-0 rounded-full object-cover shadow-lg ring-1 ring-white/20`}
    />
  );
}

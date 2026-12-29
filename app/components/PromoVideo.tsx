"use client";

import React from "react";

// Vidéo promo paysage (24,5 s) placée juste avant la présentation des
// 4 pôles, sans toucher au hero. Lecture en boucle sans son quand le bloc
// est visible, pause hors écran, respect des animations réduites,
// image de secours si la vidéo ne charge pas.
export default function PromoVideo() {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [soundOn, setSoundOn] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
              video.play().catch(() => undefined);
            }
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [failed]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = soundOn;
    setSoundOn(!soundOn);
    if (video.paused) video.play().catch(() => undefined);
  };

  return (
    <section aria-labelledby="promo-video-heading" className="bg-white py-10 md:px-10 md:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[1.6fr_1fr]">
        <div className="relative w-full">
          {failed ? (
            <img
              src="/visuals/recrutement-prive-promo-poster.webp"
              alt="Poignée de main entre une candidate et un recruteur — inscription gratuite candidat et entreprise"
              width={854}
              height={480}
              loading="lazy"
              decoding="async"
              className="aspect-video w-full object-cover"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                className="aspect-video w-full bg-[#081625] object-cover"
                src="/visuals/recrutement-prive-promo-paysage.mp4"
                poster="/visuals/recrutement-prive-promo-poster.webp"
                muted={!soundOn}
                loop
                playsInline
                preload="none"
                controls={reducedMotion}
                aria-label="Vidéo de présentation Recrutement Privé : l'humain d'abord, inscription gratuite candidat et entreprise"
                onError={() => setFailed(true)}
              />
              <button
                type="button"
                onClick={toggleSound}
                className="absolute bottom-3 right-3 bg-[#081625]/85 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              >
                {soundOn ? "🔇 Couper le son" : "🔊 Activer le son"}
              </button>
            </>
          )}
        </div>
        <div className="px-5 md:px-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F97316]">Recrutement Privé en images</p>
          <h2 id="promo-video-heading" className="mt-3 font-serif text-3xl text-[#081625] md:text-4xl">
            L’humain organise et décide, l’IA lui donne une longueur d’avance.
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            Quatre pôles d’expertise, une exigence : des mises en relation qualifiées, validées par un humain.
            L’inscription est gratuite, pour les candidats comme pour les entreprises.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/inscription" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-[#081625]">
              Inscription gratuite candidat →
            </a>
            <a href="/inscription/entreprise" className="inline-flex min-h-11 items-center border border-[#081625] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#081625] transition hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]">
              Inscription gratuite entreprise →
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

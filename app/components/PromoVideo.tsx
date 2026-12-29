"use client";

import React from "react";

// Vidéo promo paysage (24,5 s) juste avant la présentation des 4 pôles,
// hero intact. Boucle sans son quand visible, pause hors écran,
// animations réduites respectées, image de secours si échec.
// NOTE brouillon : le connecteur GitHub ne dépose que du texte, la vidéo
// allégée (854x480, ~1,1 Mo) est donc livrée en base64 découpé et décodée
// dans le navigateur. Avant fusion production, remplacer par le fichier
// binaire public/visuals/recrutement-prive-promo-paysage.mp4.
const VIDEO_PARTS = [
  "/visuals/recrutement-prive-promo-paysage.mp4.b64.1.txt?v=20261229-safari2",
  "/visuals/recrutement-prive-promo-paysage.mp4.b64.2.txt?v=20261229-safari2",
  "/visuals/recrutement-prive-promo-paysage.mp4.b64.3.txt?v=20261229-safari2",
];
const POSTER_B64 = "/visuals/recrutement-prive-promo-poster.webp.b64.txt?v=20261229-safari2";

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

export default function PromoVideo() {
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [posterUrl, setPosterUrl] = React.useState<string>("/visuals/rp-global-skyline.webp");
  const [soundOn, setSoundOn] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const loadingRef = React.useRef(false);
  const visibleRef = React.useRef(false);
  const soundOnRef = React.useRef(false);

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    media.addEventListener("change", onChange);
    fetch(POSTER_B64)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error("poster"))))
      .then((text) => setPosterUrl(URL.createObjectURL(base64ToBlob(text, "image/webp"))))
      .catch(() => undefined);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const loadVideo = React.useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    Promise.all(
      VIDEO_PARTS.map((part) =>
        fetch(part).then((r) => (r.ok ? r.text() : Promise.reject(new Error(part)))),
      ),
    )
      .then((parts) => setVideoUrl(URL.createObjectURL(base64ToBlob(parts.join(""), "video/mp4"))))
      .catch(() => setFailed(true));
  }, []);

  const playFromStart = React.useCallback(() => {
    const video = videoRef.current;
    if (!video || !visibleRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Safari : attributs posés en dur (React ne pose pas toujours muted),
    // retour à zéro confirmé par "seeked" avant play, sinon play annulé.
    video.muted = !soundOnRef.current;
    video.defaultMuted = !soundOnRef.current;
    if (!soundOnRef.current) video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    const start = () => {
      if (visibleRef.current && video.paused) video.play().catch(() => undefined);
    };
    if (video.readyState >= 1 && video.currentTime > 0.05) {
      video.addEventListener("seeked", start, { once: true });
      try { video.currentTime = 0; } catch { start(); }
      window.setTimeout(start, 350);
    } else {
      try { video.currentTime = 0; } catch { /* pas encore prête */ }
      start();
    }
  }, []);

  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    // Préchargement en avance (sans lecture) pour un démarrage immédiat,
    // lecture seulement quand la vidéo est réellement visible.
    const preloadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadVideo();
      },
      { threshold: 0, rootMargin: "1200px 0px" },
    );
    const playObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = videoRef.current;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.05) {
            if (!visibleRef.current) {
              visibleRef.current = true;
              loadVideo();
              playFromStart();
            }
          } else if (visibleRef.current) {
            visibleRef.current = false;
            if (video) {
              video.pause();
              try {
                video.currentTime = 0;
              } catch {
                // Rien à réinitialiser si pas encore chargée.
              }
            }
          }
        }
      },
      { threshold: [0, 0.05] },
    );
    preloadObserver.observe(wrap);
    playObserver.observe(wrap);
    return () => {
      preloadObserver.disconnect();
      playObserver.disconnect();
    };
  }, [loadVideo, playFromStart]);

  React.useEffect(() => {
    // Source prête pendant que la vidéo est déjà à l'écran : partir du début.
    // Hors écran, ne jamais démarrer (cause du démarrage en cours de lecture).
    if (videoUrl && visibleRef.current && !reducedMotion) playFromStart();
  }, [videoUrl, reducedMotion, playFromStart]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = soundOn;
    soundOnRef.current = !soundOn;
    setSoundOn(!soundOn);
    if (video.paused) video.play().catch(() => undefined);
  };

  return (
    <section aria-labelledby="promo-video-heading" className="bg-white py-10 md:px-10 md:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[1.6fr_1fr]">
        <div ref={wrapRef} className="relative w-full">
          {/* Logo officiel seul, détouré circulaire transparent, sans fond carré,
              en haut à gauche sur la vidéo en permanence, poster compris. */}
          <img
            src="/visuals/rp-global-partners-seal.webp?v=rp-seal-20261229"
            alt="Logo officiel Recrutement Privé — RP Global Partners"
            width={294}
            height={294}
            decoding="async"
            className="pointer-events-none absolute left-3 top-3 z-10 h-20 w-20 rounded-full object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] md:left-4 md:top-4 md:h-24 md:w-24"
          />
          {failed ? (
            <img
              src={posterUrl}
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
                src={videoUrl ?? undefined}
                poster={posterUrl}
                muted={!soundOn}
                loop
                playsInline
                preload="auto"
                controls={reducedMotion}
                aria-label="Vidéo de présentation Recrutement Privé : l'humain d'abord, inscription gratuite candidat et entreprise"
                onLoadedData={() => {
                  if (visibleRef.current && videoRef.current?.paused) playFromStart();
                }}
                onCanPlay={() => {
                  if (visibleRef.current && videoRef.current?.paused) playFromStart();
                }}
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

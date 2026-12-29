"use client";

import React from "react";
import LanguageSelector from "./components/LanguageSelector";
import { useI18n } from "@/lib/i18n/context";
import { getSectorVisual } from "@/lib/taxonomy/sector-visuals";
import { getPublicSectors } from "@/lib/taxonomy/rp-taxonomy";
import PublicLeadForm from "./components/PublicLeadForm";
import PoleLogo from "./components/PoleLogo";
import PromoVideo from "./components/PromoVideo";

const images = {
  hero: "/visuals/rp-global-skyline.webp?v=rp-global-skyline-20261014",
  talents: "https://images.unsplash.com/photo-1770992225308-154250075727?auto=format&fit=crop&fm=jpg&q=88&w=1400",
  enterprise: "https://images.unsplash.com/photo-1521790797524-b2497295b8a0?auto=format&fit=crop&fm=jpg&q=88&w=1400",
  intelligence: "https://images.unsplash.com/photo-1677442135136-760c813028c0?auto=format&fit=crop&fm=jpg&q=88&w=1400",
  confidence: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&fm=jpg&q=88&w=1400",
};

const nav = [["nav_home", "#accueil"], ["nav_cabinet", "/qui-sommes-nous"], ["nav_enterprises", "/inscription/entreprise"], ["nav_candidates", "/inscription"], ["nav_tech", "/inscription/entreprise"], ["nav_contact", "/contact"]] as const;
const reasons = [["⌯", "reason_matching_title", "reason_matching_text"], ["▣", "reason_project_title", "reason_project_text"], ["♙", "reason_longterm_title", "reason_longterm_text"], ["◎", "reason_global_title", "reason_global_text"]] as const;
const assurances = [["assurance_ai_title", "assurance_ai_text"], ["assurance_human_title", "assurance_human_text"], ["assurance_private_title", "assurance_private_text"], ["assurance_global_title", "assurance_global_text"]] as const;
const featureCards = [["feature_talents_eyebrow", images.talents, "feature_talents_title", "feature_talents_text", "feature_talents_cta", "/inscription"], ["feature_enterprise_eyebrow", images.enterprise, "feature_enterprise_title", "feature_enterprise_text", "feature_enterprise_cta", "/inscription/entreprise"], ["feature_ai_eyebrow", images.intelligence, "feature_ai_title", "feature_ai_text", "feature_ai_cta", "/inscription"], ["feature_confidence_eyebrow", images.confidence, "feature_confidence_title", "feature_confidence_text", "feature_confidence_cta", "/inscription"]] as const;
const testimonials = [["testimonial_1_name", "testimonial_1_role", "testimonial_1_quote", "MD"], ["testimonial_2_name", "testimonial_2_role", "testimonial_2_quote", "SL"], ["testimonial_3_name", "testimonial_3_role", "testimonial_3_quote", "JB"]] as const;

function ArrowButton({ children, href, outline = false }: { children: React.ReactNode; href: string; outline?: boolean }) {
  return <a className={`rp-btn ${outline ? "rp-btn-outline" : ""}`} href={href}>{children}</a>;
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return <div className="rp-heading"><span className="rp-heading-line" />{children}</div>;
}

export default function HomePage() {
  const { t, locale } = useI18n();
  // Liste publique unique (codes taxonomiques), identique à /offres.
  const publicSectorCards = getPublicSectors(locale);

  return <main className="rp-home">
    <header className="rp-header">
      <a href="#accueil" className="rp-brand" aria-label="Recrutement Privé - accueil"><img src="/visuals/rp-global-partners-seal.webp?v=rp-seal-20261014" alt="Logo officiel Recrutement Privé — RP Global Partners" width={512} height={512} className="rp-logo-official" /><span className="rp-brand-copy"><strong>RECRUTEMENT PRIVÉ</strong><small>EXPERT RECRUTEMENT</small></span></a>
      <nav className="rp-nav" aria-label="Navigation principale">{nav.map(([key, href], index) => <a key={key} href={href} className={[index === 0 ? "active" : "", key === "nav_cabinet" ? "rp-nav-about" : ""].filter(Boolean).join(" ")}>{t(key)}</a>)}</nav>
      <div className="rp-header-actions"><LanguageSelector /><a className="rp-login" href="/espace"><span aria-hidden="true">●</span> ESPACE CONNECTÉ</a></div>
    </header>

    <section id="accueil" className="rp-hero rp-hero-reference">
      <div className="rp-hero-seal" aria-hidden="true"><img src="/visuals/rp-global-partners-seal.webp?v=rp-seal-20261014" alt="" width={294} height={294} fetchPriority="high" decoding="async" /></div>
      <div className="rp-hero-copy">
        <div className="rp-hero-kicker">CABINET DE RECRUTEMENT</div>
        <h1>Le talent n’a pas de frontières.</h1>
        <p className="rp-hero-statement">Nous connectons les entreprises<br className="rp-hero-desktop-break" /> aux compétences qui font avancer leurs projets<br className="rp-hero-desktop-break" /> en alliant expertise humaine<br className="rp-hero-desktop-break" /> et intelligence artificielle.</p>
        <div className="rp-actions">
          <ArrowButton href="/inscription">▤ &nbsp; {t("hero_cv_btn")} &nbsp; →</ArrowButton>
          <ArrowButton href="/inscription/entreprise" outline>● &nbsp; {t("hero_recruit_btn")} &nbsp; →</ArrowButton>
        </div>
        <p className="rp-hero-privacy">Des mises en relation qualifiées, dans le respect de la confidentialité des candidats et des entreprises.</p>
      </div>
      <div className="rp-hero-image rp-hero-reference-image" role="img" aria-label={t("hero_image_alt")} style={{ backgroundImage: `url(${images.hero})` }} />
    </section>

    <PromoVideo />

    <section id="activites" aria-labelledby="activities-heading" className="bg-[#f8fafc] px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-8 max-w-3xl text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F97316]">Notre cœur de métier</p>
          <h2 id="activities-heading" className="mt-3 font-serif text-3xl text-[#081625] md:text-4xl">Le recrutement et la chasse de talents</h2>
          <p className="mt-3 text-sm leading-7 text-slate-600">Deux piliers au même niveau d'exigence : le recrutement et l'apport d'affaires. Les solutions technologiques et la formation IA les appuient au quotidien.</p>
        </div>
        <nav aria-label="Les quatre pôles" className="mb-8 flex flex-wrap items-center justify-center gap-2">
          <a href="#pole-1" className="border-2 border-[#F97316] bg-[#081625] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]">Pôle 1 · Recrutement</a>
          <a href="#pole-2" className="border border-slate-300 bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#F97316]">Pôle 2 · Technologies</a>
          <a href="#pole-3" className="border border-slate-300 bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#F97316]">Pôle 3 · Formation IA</a>
          <a href="/apport-affaires" className="border-2 border-[#F97316] bg-[#081625] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-white focus:outline-none focus:ring-2 focus:ring-[#F97316]">Pôle 4 · Apporteur d’affaires</a>
        </nav>
        <div className="grid gap-4 md:grid-cols-2">
          <article id="pole-1" className="group flex flex-col border-2 border-[#F97316] bg-[#081625] p-7 text-white shadow-lg md:p-8">
            <img src="/visuals/rp-global-partners-seal.webp?v=rp-seal-20261014" alt="Logo officiel Recrutement Privé — RP Global Partners" width={512} height={512} loading="lazy" className="mb-5 h-28 w-28 shrink-0 rounded-full object-cover shadow-lg ring-1 ring-white/20" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Pôle 1 · Cœur de métier</span>
            <h3 className="mt-4 font-serif text-3xl">Cabinet de recrutement & chasse de têtes</h3>
            <p className="mt-3 text-sm leading-6 text-white/80">Identification de profils qualifiés, recrutement de cadres et profils rares, sourcing ciblé et matching fondé sur les compétences, l’expérience et les critères de mobilité.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="/inscription/entreprise" className="inline-flex items-center bg-[#F97316] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#e85b0b]">Confier un recrutement →</a>
              <a href="/inscription" className="inline-flex items-center border border-white/60 px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:border-[#F97316] hover:text-[#F97316]">Déposer mon CV →</a>
            </div>
          </article>
          <a id="pole-2" href="/solutions-technologiques" className="group border border-slate-200 bg-white p-5 text-[#081625] transition hover:-translate-y-1 hover:border-[#c7a15a] hover:shadow-lg md:p-6">
            <PoleLogo pole={2} className="mb-5 h-24 w-24" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9b793d]">Pôle 2 · Expertise complémentaire</span>
            <h3 className="mt-4 font-serif text-xl">Solutions technologiques</h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">Conception de sites, applications et plateformes métier adaptées aux processus des entreprises.</p>
            <span className="mt-6 inline-flex text-[10px] font-bold uppercase tracking-[0.12em] text-[#9b793d]">Découvrir cette expertise →</span>
          </a>
          <a id="pole-3" href="/formation-ia" className="group border border-slate-200 bg-white p-5 text-[#081625] transition hover:-translate-y-1 hover:border-[#F97316] hover:shadow-lg md:p-6">
            <PoleLogo pole={3} className="mb-5 h-24 w-24" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Pôle 3 · Expertise complémentaire</span>
            <h3 className="mt-4 font-serif text-xl">Formation & accompagnement IA</h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">Accompagnement des organisations dans la compréhension et les usages professionnels de l’intelligence artificielle.</p>
            <span className="mt-6 inline-flex text-[10px] font-bold uppercase tracking-[0.12em] text-[#F97316]">Découvrir cette expertise →</span>
          </a>
          <article id="pole-4" className="group flex flex-col border-2 border-[#F97316] bg-[#081625] p-7 text-white shadow-lg md:p-8">
            <PoleLogo pole={4} className="mb-5 h-28 w-28" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Pôle 4 · Apporteur d’affaires</span>
            <h3 className="mt-4 font-serif text-3xl">Apporteur d’affaires & développement commercial</h3>
            <p className="mt-3 text-sm leading-6 text-white/80">Prospection B2B, fournisseurs et import-export, partenariats, investissements et rentabilité : besoins et offres rapprochés par un matching expliqué, validé par un humain, puis suivis jusqu’au contrat et au paiement.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="/apport-affaires" className="inline-flex items-center bg-[#F97316] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">Présenter un besoin →</a>
              <a href="/inscription" className="inline-flex items-center border border-white/60 px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-white">Devenir apporteur →</a>
            </div>
          </article>
        </div>
        <div className="mt-5 border-l-4 border-[#F97316] bg-white px-5 py-4 text-sm leading-6 text-slate-600">
          <strong className="text-[#081625]">Notre exigence de matching :</strong> chaque mise en relation est étudiée au regard des compétences, de l’expérience, des attentes et de la mobilité. Les coordonnées des candidats ne sont pas commercialisées.
        </div>
        <section aria-labelledby="matching-example-heading" className="mt-8 border border-slate-200 bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F97316]">Démonstration de méthode</p>
              <h3 id="matching-example-heading" className="mt-2 font-serif text-2xl text-[#081625]">À quoi ressemble un matching ?</h3>
            </div>
            <span className="border border-slate-300 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Exemple illustratif · données fictives</span>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="border border-slate-200 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Besoin de l’entreprise</p>
              <h4 className="mt-2 font-semibold text-[#081625]">Responsable logistique</h4>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                <li>• Expérience en pilotage d’entrepôt et gestion des flux</li>
                <li>• Management d’équipe et suivi des indicateurs</li>
                <li>• Mobilité : zone géographique et temps de trajet définis</li>
              </ul>
            </div>
            <div className="border border-slate-200 p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Critères examinés côté candidat</p>
              <h4 className="mt-2 font-semibold text-[#081625]">Profil anonymisé — scénario fictif</h4>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                <li>• Expériences et compétences réellement renseignées dans le CV</li>
                <li>• Niveau de responsabilité et management exercé</li>
                <li>• Zone de mobilité, trajet maximal et disponibilité déclarée</li>
              </ul>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3"><a href="/matching" className="inline-flex bg-[#F97316] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-[#081625]">Découvrir notre matching →</a><a href="/engagements" className="inline-flex border border-[#081625] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#081625] hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]">Nos engagements →</a></div>
          <p className="mt-4 text-xs leading-5 text-slate-500">Le rapprochement met en évidence les critères concordants et les points à vérifier avant toute mise en relation. Cet exemple explique la démarche ; il ne constitue ni un témoignage client ni un résultat de recrutement réel.</p>
        </section>
      </div>
    </section>

    <section id="secteurs" className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-20">
      <SectionHeading><h2>Secteurs d’activité <span>&amp; métiers</span></h2></SectionHeading>
      <p className="mx-auto mt-4 max-w-3xl text-center text-sm leading-7 text-white/50">Aperçu public des principaux secteurs. L’accès aux métiers, sous-métiers et fonctionnalités complètes est réservé aux utilisateurs inscrits.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {publicSectorCards.map((sector) => {
          const visual = getSectorVisual(sector.code, sector.name);
          return (
            <a key={sector.code} href={`/offres#${sector.code}`} className="block overflow-hidden border border-white/10 bg-[#111] transition hover:border-[#F97316]/50">
              <div className="relative h-40 overflow-hidden bg-[#081625]">
                <img
                  src={visual.src}
                  alt={visual.alt}
                  width={960}
                  height={480}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-[1.02]"
                />
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111] via-[#081625]/10 to-transparent" />
              </div>
              <div className="p-6">
                <h3 className="font-serif text-xl text-white">{sector.name}</h3>
                <div className="mt-2 text-[9px] uppercase tracking-[0.18em] text-[#F97316]/80">{sector.positioning}</div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {sector.subcategories.slice(0, 5).map((sub) => (
                    <span key={sub.code} className="border border-white/10 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.08em] text-white/50">
                      {sub.name}
                    </span>
                  ))}
                </div>
                <span className="mt-5 inline-flex text-[10px] font-bold uppercase tracking-[0.14em] text-[#F97316]">Voir cette catégorie →</span>
              </div>
            </a>
          );
        })}
      </div>
      <div className="mt-8 text-center">
        <a href="/inscription" className="inline-flex border border-[#F97316] px-6 py-3 text-[10px] uppercase tracking-[0.2em] text-[#F97316]">S’inscrire pour accéder à tous les secteurs &amp; métiers →</a>
      </div>
    </section>
    <section className="rp-reasons"><SectionHeading><h2>{t("why_prefix")} <span>{t("why_emphasis")}</span> ?</h2></SectionHeading><div className="rp-reason-grid">{reasons.map(([icon, titleKey, textKey]) => <article className="rp-reason" key={titleKey}><div className="rp-reason-icon" aria-hidden="true">{icon}</div><h3>{t(titleKey)}</h3><p>{t(textKey)}</p></article>)}</div></section>
    <section className="rp-assurances" aria-label={t("assurances_label")}>{assurances.map(([titleKey, textKey]) => <div className="rp-assurance" key={titleKey}><span className="rp-assurance-ring" aria-hidden="true" /><div><strong>{t(titleKey)}</strong><small>{t(textKey)}</small></div></div>)}</section>
    <section className="rp-feature-grid" aria-label={t("features_label")}>{featureCards.map(([eyebrowKey, image, titleKey, textKey, ctaKey, href]) => <article id={href.startsWith("#") ? href.slice(1) : undefined} className="rp-feature" key={eyebrowKey}><div className="rp-feature-image" style={{ backgroundImage: `url(${image})` }} role="img" aria-label={t(eyebrowKey)} /><div className="rp-feature-body"><span className="rp-feature-eyebrow">{t(eyebrowKey)}</span><h3>{t(titleKey)}</h3><p>{t(textKey)}</p><a href={href}>{t(ctaKey)}</a></div></article>)}</section>
    <section id="creation-plateforme" aria-labelledby="tech-offer-heading" className="bg-[#081625] px-5 py-16 text-white md:px-10">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
        <div>
          <PoleLogo pole={2} className="mb-6 h-32 w-32" />
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#c7a15a]">Pôle 2 · Solutions technologiques</p>
          <h2 id="tech-offer-heading" className="mt-3 font-serif text-3xl md:text-4xl">Création de plateformes personnalisées</h2>
        </div>
        <div>
          <p className="text-sm leading-7 text-white/70">Nous accompagnons les entreprises de l’analyse de leurs besoins à la conception et à la livraison de leurs outils numériques : sites professionnels, applications web, espaces clients, CRM et plateformes métier. Chaque projet suit un parcours dédié, distinct des activités de recrutement. Ces services sont accessibles aux entreprises après création de leur compte : inscrivez-vous ou connectez-vous pour présenter votre besoin.</p>
          <div className="mt-6 flex flex-wrap gap-3"><a href="/solutions-technologiques" className="inline-flex bg-[#c7a15a] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#081625] transition hover:bg-[#dfc184]">Découvrir le Pôle 2 →</a><a href="/inscription/entreprise" className="inline-flex border border-[#c7a15a] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#e2c68d] transition hover:bg-[#c7a15a] hover:text-[#081625]">Créer mon compte entreprise →</a></div>
        </div>
      </div>
    </section>
    <section id="formation-ia" aria-labelledby="ai-training-heading" className="bg-[#f8fafc] px-5 py-16 md:px-10">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
        <div>
          <PoleLogo pole={3} className="mb-6 h-32 w-32" />
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">Pôle 3 · Formation IA</p>
          <h2 id="ai-training-heading" className="mt-3 font-serif text-3xl text-[#081625] md:text-4xl">Formation à l’intelligence artificielle</h2>
        </div>
        <div>
          <p className="text-sm leading-7 text-slate-600">Des formations et un accompagnement progressif pour comprendre les usages de l’IA, choisir les outils adaptés, gagner en efficacité et intégrer ces solutions dans les activités professionnelles. Le programme est défini selon le niveau et les objectifs de chaque organisation. L’accès à cette offre se fait depuis votre compte entreprise, après inscription.</p>
          <a href="/formation-ia" className="mt-6 inline-flex border border-[#F97316] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c94f0a] transition hover:bg-[#F97316] hover:text-white">Découvrir la formation IA →</a>
        </div>
      </div>
    </section>
    <section id="apport-affaires" aria-labelledby="business-development-heading" className="bg-[#081625] px-5 py-16 text-white md:px-10">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <PoleLogo pole={4} className="mb-6 h-36 w-36" />
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F97316]">Pôle 4 · Apporteur d’affaires & développement commercial</p>
          <h2 id="business-development-heading" className="mt-3 font-serif text-3xl md:text-4xl">Vos prochaines affaires, rapprochées et suivies jusqu’au paiement</h2>
          <p className="mt-4 text-sm leading-7 text-white/75">Sept domaines pilotés par le cabinet : prospection B2B, produits et fournisseurs import-export, partenariats, investissements et cessions, entreprises en difficulté, optimisation des coûts et des stocks, logiciels et IA. Chaque besoin et chaque offre sont qualifiés, rapprochés avec un matching expliqué — raisons et écarts à l’appui — et aucune mise en relation n’a lieu sans validation humaine. Conditions financières contractualisées avant chaque opération ; les opérations réglementées sont traitées avec les professionnels habilités requis.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/apport-affaires" className="inline-flex min-h-11 items-center bg-[#F97316] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition hover:bg-[#e85b0b] focus:outline-none focus:ring-2 focus:ring-white">Découvrir le Pôle 4 →</a>
            <a href="/inscription/entreprise" className="inline-flex min-h-11 items-center border border-white/60 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-white">Présenter un besoin d’entreprise →</a>
            <a href="/inscription" className="inline-flex min-h-11 items-center border border-white/60 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition hover:border-[#F97316] hover:text-[#F97316] focus:outline-none focus:ring-2 focus:ring-white">Devenir apporteur →</a>
          </div>
        </div>
        <ul className="grid gap-3 text-sm" aria-label="Domaines du Pôle 4">
          {["A · Prospection B2B", "B · Produits, fournisseurs & import-export", "C · Apport d’affaires & partenariats", "D · Investissements, acquisitions & cessions", "E · Entreprises en difficulté & rentabilité", "F · Optimisation des coûts & des stocks", "G · Logiciels, transformation numérique & IA"].map((domain) => (
            <li key={domain} className="border border-white/15 bg-white/5 px-4 py-3">{domain}</li>
          ))}
        </ul>
      </div>
    </section>
    <section id="contact" className="mx-auto w-[min(1180px,calc(100%-40px))] py-16 md:w-[min(1180px,calc(100%-72px))] md:py-20" aria-label="Demande de contact pour les quatre pôles"><PublicLeadForm /></section>
    <section className="rp-final-cta"><div className="rp-final-icon" aria-hidden="true">●●●</div><div><strong>{t("final_cta_title")}</strong><span>{t("final_cta_text")}</span></div><ArrowButton href="/contact" outline>{t("final_cta_button")} &nbsp; →</ArrowButton></section>
    <footer className="rp-footer"><div className="rp-footer-brand"><a href="#accueil" className="rp-brand"><img src="/visuals/rp-global-partners-seal.webp?v=rp-seal-20261014" alt="Logo officiel Recrutement Privé — RP Global Partners" width={512} height={512} className="rp-logo-official" /><span className="rp-brand-copy"><strong>RECRUTEMENT PRIVÉ</strong><small>EXPERT RECRUTEMENT</small></span></a><p>{t("footer_tagline_line_1")}<br />{t("footer_tagline_line_2")}</p><div className="rp-socials" aria-label="Partager Recrutement Privé"><a href="https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.recrutement-prive.com" target="_blank" rel="noopener noreferrer" aria-label="Partager sur LinkedIn">in</a><a href="https://twitter.com/intent/tweet?url=https%3A%2F%2Fwww.recrutement-prive.com&text=Recrutement%20Priv%C3%A9%20%E2%80%94%20Le%20talent%20n%27a%20pas%20de%20fronti%C3%A8res" target="_blank" rel="noopener noreferrer" aria-label="Partager sur X">𝕏</a><a href="https://wa.me/?text=Recrutement%20Priv%C3%A9%20https%3A%2F%2Fwww.recrutement-prive.com" target="_blank" rel="noopener noreferrer" aria-label="Partager sur WhatsApp">◎</a><a href="mailto:?subject=Recrutement%20Priv%C3%A9&body=https%3A%2F%2Fwww.recrutement-prive.com" aria-label="Partager par e-mail">✉</a><a href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fwww.recrutement-prive.com" target="_blank" rel="noopener noreferrer" aria-label="Partager sur Facebook">f</a><a href="https://t.me/share/url?url=https%3A%2F%2Fwww.recrutement-prive.com&text=Recrutement%20Priv%C3%A9" target="_blank" rel="noopener noreferrer" aria-label="Partager sur Telegram">➤</a><a href="https://pinterest.com/pin/create/button/?url=https%3A%2F%2Fwww.recrutement-prive.com&description=Recrutement%20Priv%C3%A9" target="_blank" rel="noopener noreferrer" aria-label="Partager sur Pinterest">P</a></div></div><div><h3>{t("footer_navigation")}</h3>{nav.map(([key, href]) => <a key={key} href={href}>{t(key)}</a>)}</div><div><h3>{t("footer_useful_links")}</h3><a href="/offres">{t("footer_jobs")}</a><a href="/formation-ia">{t("footer_training")}</a><a href="/espace/entreprise">{t("footer_company_space")}</a><a href="/espace">{t("footer_candidate_space")}</a><a href="/mentions-legales">{t("footer_legal")}</a><a href="/politique-confidentialite">{t("footer_privacy")}</a><a href="/sitemap.xml">{t("footer_sitemap")}</a></div><div><h3>{t("footer_contact")}</h3><a href="mailto:contact@recrutement-prive.com">✉ &nbsp; contact@recrutement-prive.com</a><span>⌖ &nbsp; Saint-Amand-les-Eaux, France</span></div><div className="rp-copyright">© 2026 Recrutement Privé. {t("footer_rights")}</div></footer>
  </main>;
}

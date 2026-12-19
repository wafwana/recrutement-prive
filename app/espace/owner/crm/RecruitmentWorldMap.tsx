"use client";

import "leaflet/dist/leaflet.css";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type MapProspect = {
  id: string;
  companyName: string;
  country: string | null;
  region: string | null;
  city: string | null;
  sector: string | null;
  status: string;
  priority: string;
  leadSource: string | null;
  createdAt: string;
  updatedAt: string;
  evidenceType: "COMPANY" | "OPEN_JOB" | "RECRUITMENT_SIGNAL" | "PARTNER" | "CANDIDATE_POOL";
  source: string | null;
  sourceUrl: string | null;
  collectedAt: string | null;
  verifiedAt: string | null;
  href: string;
  location: {
    countryCode: string;
    countryName: string;
    continent: string;
    latitude: number;
    longitude: number;
    precision: "COUNTRY_CENTROID";
  } | null;
};

type CountryGroup = {
  countryCode: string;
  countryName: string;
  continent: string;
  latitude: number;
  longitude: number;
  prospects: MapProspect[];
};

type MapResponse = { total: number; capped: boolean; prospects: MapProspect[] };

const selectClass = "w-full border border-white/15 bg-[#081625] px-3 py-2 text-sm text-white";
const typeLabels: Record<MapProspect["evidenceType"], string> = {
  COMPANY: "Entreprise / client",
  OPEN_JOB: "Offre publiée",
  RECRUITMENT_SIGNAL: "Signal sourcé",
  PARTNER: "Partenaire",
  CANDIDATE_POOL: "Vivier candidat agrégé",
};

export function RecruitmentWorldMap() {
  const [prospects, setProspects] = useState<MapProspect[]>([]);
  const [total, setTotal] = useState(0);
  const [capped, setCapped] = useState(false);
  const [countryFilter, setCountryFilter] = useState("");
  const [continentFilter, setContinentFilter] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/owner/recruitment-map", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Chargement de la carte impossible.");
      const result = data as MapResponse;
      setProspects(result.prospects);
      setTotal(result.total);
      setCapped(result.capped);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement de la carte impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !mapElement.current) return;
      leafletRef.current = L;
      mapRef.current = L.map(mapElement.current, {
        center: [20, 0],
        zoom: 2,
        minZoom: 2,
        maxZoom: 12,
        worldCopyJump: true,
        scrollWheelZoom: true,
      });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapRef.current);
      markersRef.current = L.layerGroup().addTo(mapRef.current);
      setMapReady(true);
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  const options = useMemo(() => {
    const countries = new Map<string, string>();
    const continents = new Set<string>();
    const sectors = new Set<string>();
    const statuses = new Set<string>();
    for (const prospect of prospects) {
      if (prospect.location) {
        countries.set(prospect.location.countryCode, prospect.location.countryName);
        continents.add(prospect.location.continent);
      }
      if (prospect.sector) sectors.add(prospect.sector);
      statuses.add(prospect.status);
    }
    return {
      countries: [...countries].sort((a, b) => a[1].localeCompare(b[1], "fr")),
      continents: [...continents].sort(),
      sectors: [...sectors].sort((a, b) => a.localeCompare(b, "fr")),
      statuses: [...statuses].sort(),
    };
  }, [prospects]);

  const groups = useMemo<CountryGroup[]>(() => {
    const byCountry = new Map<string, CountryGroup>();
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    for (const prospect of prospects) {
      const location = prospect.location;
      if (!location) continue;
      if (countryFilter && location.countryCode !== countryFilter) continue;
      if (continentFilter && location.continent !== continentFilter) continue;
      if (sectorFilter && prospect.sector !== sectorFilter) continue;
      if (statusFilter && prospect.status !== statusFilter) continue;
      if (typeFilter && prospect.evidenceType !== typeFilter) continue;
      if (normalizedQuery && ![
        prospect.companyName,
        prospect.city,
        prospect.region,
        prospect.sector,
        location.countryName,
      ].some((value) => value?.toLocaleLowerCase("fr").includes(normalizedQuery))) continue;

      const group = byCountry.get(location.countryCode) ?? {
        countryCode: location.countryCode,
        countryName: location.countryName,
        continent: location.continent,
        latitude: location.latitude,
        longitude: location.longitude,
        prospects: [],
      };
      group.prospects.push(prospect);
      byCountry.set(location.countryCode, group);
    }
    return [...byCountry.values()].sort((a, b) => b.prospects.length - a.prospects.length);
  }, [prospects, countryFilter, continentFilter, sectorFilter, statusFilter, typeFilter, query]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const markers = markersRef.current;
    if (!mapReady || !L || !map || !markers) return;
    markers.clearLayers();
    for (const group of groups) {
      const icon = L.divIcon({
        className: "rp-prospect-map-marker",
        html: `<span>${group.prospects.length}</span>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      });
      L.marker([group.latitude, group.longitude], {
        icon,
        title: `${group.countryName} · ${group.prospects.length} prospect(s)`,
      })
        .addTo(markers)
        .on("click", () => setSelectedCountry(group.countryCode));
    }
  }, [groups, mapReady]);

  const selectedGroup = groups.find((group) => group.countryCode === selectedCountry);
  const unlocatedCount = prospects.filter((prospect) => !prospect.location).length;
  const types = [...new Set(prospects.map((prospect) => prospect.evidenceType))];

  return (
    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,.8fr)]">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="grid gap-1 text-xs text-white/60">Type d’opportunité
            <select className={selectClass} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="">Tous les types</option>
              {types.map((type) => <option key={type} value={type}>{typeLabels[type]}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-white/60">Continent
            <select className={selectClass} value={continentFilter} onChange={(event) => { setContinentFilter(event.target.value); setCountryFilter(""); }}>
              <option value="">Tous les continents</option>
              {options.continents.map((continent) => <option key={continent} value={continent}>{continent}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-white/60">Pays
            <select className={selectClass} value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)}>
              <option value="">Tous les pays</option>
              {options.countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-white/60">Secteur
            <select className={selectClass} value={sectorFilter} onChange={(event) => setSectorFilter(event.target.value)}>
              <option value="">Tous les secteurs</option>
              {options.sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-white/60">Statut / étape
            <select className={selectClass} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">Tous les statuts</option>
              {options.statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-xs text-white/60">Recherche entreprise, offre, secteur, région ou ville
          <input className={selectClass + " mt-1"} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, région, ville…" />
        </label>
        <div className="overflow-hidden border border-white/10 bg-[#dbe7ed]">
          <div ref={mapElement} className="h-[420px] w-full sm:h-[560px]" aria-label="Carte mondiale des entreprises, offres, signaux, partenaires et viviers candidats agrégés" />
        </div>
        <p className="text-[11px] leading-5 text-white/45">
          Carte © OpenStreetMap contributors. Centres de pays issus de{" "}
          <a className="text-[#c7a15a] underline" href="https://github.com/mledoze/countries" target="_blank" rel="noreferrer">world-countries (ODbL 1.0)</a>.
          Les marqueurs regroupent des éléments de recrutement par centroïde de pays; les positions ne sont pas des adresses géocodées.
        </p>
      </div>

      <aside className="space-y-4">
        <div className="border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-xl">Données de recrutement</h2>
            <button type="button" onClick={() => void load()} disabled={loading} className="border border-white/20 px-3 py-2 text-xs disabled:opacity-50">
              {loading ? "Actualisation…" : "Actualiser"}
            </button>
          </div>
          <p className="mt-2 text-xs text-white/55">{groups.reduce((sum, group) => sum + group.prospects.length, 0)} visibles · {total} éléments autorisés</p>
          {unlocatedCount > 0 && <p className="mt-2 text-xs text-amber-200/80">{unlocatedCount} élément(s) sans pays reconnu restent hors carte.</p>}
          {capped && <p className="mt-2 text-xs text-amber-200/80">Certaines couches sont limitées aux entrées les plus récemment modifiées.</p>}
        </div>

        {error && <p role="alert" className="border border-red-400/30 p-3 text-sm text-red-200">{error}</p>}

        {selectedGroup ? (
          <div className="border border-[#c7a15a]/40 bg-white/[0.03] p-4">
            <h3 className="font-serif text-lg">{selectedGroup.countryName}</h3>
            <p className="mt-1 text-xs text-white/45">{selectedGroup.prospects.length} élément(s) · centre approximatif du pays</p>
            <ul className="mt-4 max-h-[440px] space-y-2 overflow-auto">
              {selectedGroup.prospects.map((prospect) => (
                <li key={prospect.id} className="border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-[.12em] text-[#c7a15a]">{typeLabels[prospect.evidenceType]}</p>
                  <p className="mt-1 font-medium">{prospect.companyName}</p>
                  <p className="mt-1 text-xs text-white/55">{[prospect.sector, prospect.region, prospect.city].filter(Boolean).join(" · ") || "Secteur et ville non renseignés"}</p>
                  <p className="mt-2 text-[11px] text-white/45">
                    Statut : {prospect.status} · source : {prospect.source || "non renseignée"}
                  </p>
                  <p className="mt-1 text-[11px] text-white/45">
                    Collecté : {prospect.collectedAt ? new Date(prospect.collectedAt).toLocaleDateString("fr-FR") : "non renseigné"} · vérifié : {prospect.verifiedAt ? new Date(prospect.verifiedAt).toLocaleDateString("fr-FR") : "non vérifié"}
                  </p>
                  {prospect.sourceUrl ? <a className="mt-2 inline-block text-xs text-white/60 underline" href={prospect.sourceUrl} target="_blank" rel="noreferrer">Voir la provenance</a> : null}
                  <Link
                    className="mt-3 inline-block text-xs text-[#c7a15a] underline"
                    href={prospect.href}
                  >
                    Ouvrir le module associé →
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="border border-white/10 p-4 text-sm text-white/50">
            Sélectionnez un marqueur pour explorer les données autorisées de ce pays et ouvrir le module associé.
          </div>
        )}
      </aside>
    </section>
  );
}

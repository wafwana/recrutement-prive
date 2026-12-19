"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";
import type { CountryZone } from "@/lib/apport-affaires/ecosystem";

// Carte mondiale d'implantation Pôle 4 : même moteur cartographique (Leaflet)
// et même résolution pays que la carte CRM du Pôle 1, données Pôle 4
// uniquement (opportunités, entreprises du réseau, partenaires par pays).
// Liste accessible en repli, aucun marqueur de coordonnée personnelle :
// centroïdes pays uniquement.

export default function BusinessWorldMap({ zones, unlocated }: { zones: CountryZone[]; unlocated: number }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [continent, setContinent] = useState("TOUS");
  const continents = [...new Set(zones.map((z) => z.continent))].sort();
  const visibleZones = continent === "TOUS" ? zones : zones.filter((z) => z.continent === continent);

  useEffect(() => {
    let cancelled = false;
    let map: import("leaflet").Map | null = null;
    (async () => {
      try {
        const L = await import("leaflet");
        if (cancelled || !mapElement.current) return;
        map = L.map(mapElement.current, { worldCopyJump: true }).setView([25, 10], 2);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap contributors", maxZoom: 6,
        }).addTo(map);
        for (const zone of visibleZones) {
          const total = zone.opportunities + zone.companies;
          L.circleMarker([zone.latitude, zone.longitude], {
            radius: Math.min(22, 7 + total * 2), color: "#F97316", weight: 2,
            fillColor: "#F97316", fillOpacity: 0.45,
          }).addTo(map).bindPopup(
            `<strong>${zone.countryName}</strong><br/>${zone.opportunities} opportunité(s) ` +
            `(${zone.needs} besoin(s), ${zone.offers} offre(s))<br/>${zone.companies} entreprise(s) du réseau, ` +
            `${zone.partners} partenaire(s)<br/>Domaines : ${zone.domains.join(", ") || "—"}`,
          );
        }
        setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [visibleZones]);

  return (
    <div>
      {continents.length > 1 && (
        <div role="group" aria-label="Filtrer la carte par continent" className="mb-3 flex flex-wrap gap-2">
          {["TOUS", ...continents].map((value) => (
            <button key={value} type="button" aria-pressed={continent === value}
              onClick={() => setContinent(value)}
              className={continent === value
                ? "min-h-11 bg-[#F97316] px-3 py-2 text-xs font-bold uppercase text-white"
                : "min-h-11 border border-white/25 px-3 py-2 text-xs font-bold uppercase text-white/85"}>
              {value === "TOUS" ? "Monde" : value}
            </button>
          ))}
        </div>
      )}
      <div ref={mapElement} role="img" aria-label="Carte mondiale des opportunités et du réseau Pôle 4 par pays"
        className="h-80 w-full border border-white/15 bg-[#0b0f14]" />
      {!ready && !failed && <p className="mt-2 text-xs text-white/50">Chargement de la carte… la liste par pays ci-dessous reste disponible.</p>}
      {failed && <p className="mt-2 text-xs text-white/50">Carte indisponible dans ce navigateur : utilisez la liste par pays ci-dessous.</p>}
      {visibleZones.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-white/60">
          Aucun pays localisé pour l&apos;instant. Renseignez le pays de vos opportunités et de vos
          entreprises du réseau : l&apos;implantation mondiale apparaîtra ici, par zones.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {visibleZones.map((zone) => (
            <li key={zone.countryCode} className="border border-white/10 p-3">
              <strong>{zone.countryName}</strong>
              <span className="block text-xs text-white/55">
                {zone.continent} · {zone.opportunities} opportunité(s) ({zone.needs} besoin(s) / {zone.offers} offre(s)) ·{" "}
                {zone.companies} entreprise(s) · {zone.partners} partenaire(s)
                {zone.potentialEur > 0 ? ` · potentiel ${Math.round(zone.potentialEur).toLocaleString("fr-FR")} €` : ""}
                {zone.domains.length ? ` · domaines ${zone.domains.join(", ")}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
      {unlocated > 0 && (
        <p className="mt-3 text-xs text-white/50">{unlocated} dossier(s)/entreprise(s) sans pays exploitable : à compléter pour la carte.</p>
      )}
    </div>
  );
}

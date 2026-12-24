"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { useApp } from "./AppShell";
import { Card, PageTitle } from "./ui";
import { useFieldData } from "@/lib/store";
import type { LiteratureData } from "@/lib/types";
import {
  communeCountsByYear,
  communeStatusInYear,
  recordedByYear,
  type CommuneYearStatus,
} from "@/lib/communes";

type GeoJson = GeoJSON.FeatureCollection;

const STATUS_STYLE: Record<CommuneYearStatus, { color: string; fill: string; fillOpacity: number; dash?: string }> = {
  severe: { color: "#991b1b", fill: "#b91c1c", fillOpacity: 0.55 },
  low: { color: "#92400e", fill: "#f59e0b", fillOpacity: 0.5 },
  recorded: { color: "#9a3412", fill: "#ea580c", fillOpacity: 0.5 },
  historical: { color: "#475569", fill: "#64748b", fillOpacity: 0.4, dash: "4 3" },
  not_infested_as_published: { color: "#6b7280", fill: "#d1d5db", fillOpacity: 0.35 },
  no_information: { color: "#9ca3af", fill: "#e5e7eb", fillOpacity: 0.25, dash: "2 3" },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export default function MapClient({ literature }: { literature: LiteratureData }) {
  const { t, role } = useApp();
  const { farms, visits } = useFieldData();
  const [showWilayas, setShowWilayas] = useState(true);
  const [showCommunes, setShowCommunes] = useState(true);
  const [showLit, setShowLit] = useState(true);
  const [showFarms, setShowFarms] = useState(true);
  const [showMarkets, setShowMarkets] = useState(true);
  const [year, setYear] = useState(2024);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<Record<string, string> | null>(null);
  const [geoError, setGeoError] = useState("");
  const mapRef = useRef<Leaflet.Map | null>(null);
  const wilayaLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const communeLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const pointsLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const elRef = useRef<HTMLDivElement>(null);
  const geoCacheRef = useRef<Record<string, GeoJson>>({});

  const litPoints = literature.detectionSites.filter((r) => r.latitude && r.longitude);
  const farmPoints = role === "public" ? [] : farms.filter((f) => !f.archived && f.latitude != null && f.longitude != null);
  const communeByCsvName = useMemo(
    () => new Map(literature.communes.map((r) => [r.commune, r])),
    [literature.communes],
  );
  const counts = useMemo(() => communeCountsByYear(literature.communes, year), [literature.communes, year]);
  const recorded = useMemo(() => recordedByYear(literature.communes, year), [literature.communes, year]);

  const statusLabel = (s: CommuneYearStatus) =>
    s === "severe" ? t.severe : s === "low" ? t.low : s === "historical" ? t.historical
    : s === "recorded" ? t.recorded : s === "not_infested_as_published" ? t.notInfestedPublished
    : t.noInformation;

  // Year slider playback
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setYear((y) => {
        if (y >= 2024) { setPlaying(false); return y; }
        return y + 1;
      });
    }, 900);
    return () => clearInterval(id);
  }, [playing]);

  // Map init
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !elRef.current || mapRef.current) return;
      const map = L.map(elRef.current).setView([31.5, 5.5], 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · ' +
          'Boundaries: <a href="https://data.humdata.org/dataset/cod-ab-dza">OCHA COD-AB via HDX</a> (CC BY-IGO)',
        maxZoom: 18,
      }).addTo(map);
      wilayaLayerRef.current = L.layerGroup().addTo(map);
      communeLayerRef.current = L.layerGroup().addTo(map);
      pointsLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    })();
    return () => { cancelled = true; };
  }, []);

  const loadGeo = async (url: string): Promise<GeoJson> => {
    if (!geoCacheRef.current[url]) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(url);
      geoCacheRef.current[url] = (await res.json()) as GeoJson;
    }
    return geoCacheRef.current[url];
  };

  // Wilaya borders (orientation only — never shaded by occurrence/risk)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const group = wilayaLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (!showWilayas) return;
      try {
        const geo = await loadGeo("/geo/algeria-wilayas.geojson");
        if (cancelled) return;
        L.geoJSON(geo, {
          style: (feature) => {
            const isElOued = feature?.properties?.pcode === "DZA.027";
            return {
              color: isElOued ? "#065f46" : "#10243e",
              weight: isElOued ? 2.5 : 1,
              fillColor: "#047857",
              fillOpacity: isElOued ? 0.1 : 0.02,
            };
          },
          onEachFeature: (feature, layer) => {
            layer.bindTooltip(esc(String(feature.properties?.name ?? "")), { sticky: true });
          },
        }).addTo(group);
      } catch {
        if (!cancelled) setGeoError("Wilaya borders could not be loaded.");
      }
    })();
    return () => { cancelled = true; };
  }, [showWilayas]);

  // El Oued communes coloured by literature status in the selected year
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const group = communeLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (!showCommunes) return;
      try {
        const geo = await loadGeo("/geo/el-oued-communes.geojson");
        if (cancelled) return;
        L.geoJSON(geo, {
          style: (feature) => {
            const row = communeByCsvName.get(String(feature?.properties?.csv_name ?? ""));
            const status = row ? communeStatusInYear(row, year) : "no_information";
            const s = STATUS_STYLE[status];
            return { color: s.color, weight: 1.2, fillColor: s.fill, fillOpacity: s.fillOpacity, dashArray: s.dash };
          },
          onEachFeature: (feature, layer) => {
            const csvName = String(feature.properties?.csv_name ?? "");
            const row = communeByCsvName.get(csvName);
            const status = row ? communeStatusInYear(row, year) : "no_information";
            layer.bindTooltip(`${esc(csvName)} — ${esc(statusLabel(status))}`, { sticky: true });
            layer.on("click", () => setSelected(row ?? { commune: csvName }));
          },
        }).addTo(group);
      } catch {
        if (!cancelled) setGeoError("Commune borders could not be loaded.");
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCommunes, year, communeByCsvName, t]);

  // Literature + farm points (public role never receives farm points)
  useEffect(() => {
    (async () => {
      const L = (await import("leaflet")).default;
      const group = pointsLayerRef.current;
      if (!group) return;
      group.clearLayers();
      const icon = (cls: string, label: string) => L.divIcon({ className: "", html: `<div class="ow-marker ${cls}">${label}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
      if (showLit) for (const r of litPoints) {
        L.marker([Number(r.latitude), Number(r.longitude)], { icon: icon("ow-marker-lit", "L") })
          .bindPopup(`<strong>${esc(r.record_id)} — literature record</strong><br>${esc(r.site_name)}, ${esc(r.municipality)}<br>${esc(r.date_text)}<br>${esc(r.coordinates_as_published)}<br><em>${esc(r.citation)}</em>${r.verification_flag ? `<br>Flag: ${esc(r.verification_flag)}` : ""}`)
          .addTo(group);
      }
      if (showFarms) for (const f of farmPoints) {
        const fv = visits.filter((v) => v.farmId === f.id);
        L.marker([f.latitude!, f.longitude!], { icon: icon("ow-marker-farm", "F") })
          .bindPopup(`<strong>${esc(f.code)}</strong><br>${esc(f.municipality)}${f.locality ? ` · ${esc(f.locality)}` : ""}<br>${fv.length} visit(s)${fv.length ? `<br>Latest status: ${esc(fv[fv.length - 1].currentStatus)}` : "<br>Not surveyed yet — no information"}`)
          .addTo(group);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLit, showFarms, farms, visits, role]);

  const toggle = (label: string, value: boolean, set: (v: boolean) => void) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} /> {label}
    </label>
  );

  const legend: CommuneYearStatus[] = year >= 2024
    ? ["severe", "low", "historical", "not_infested_as_published"]
    : ["recorded", "no_information"];

  return (
    <>
      <PageTitle title={t.map}>
        <p>Only coordinates that were actually published or entered are plotted. Locality-only literature records and markets without verified coordinates are listed, never pinned. {t.bordersOrientation}</p>
      </PageTitle>
      <Card className="mb-4 flex flex-wrap gap-x-4 gap-y-2">
        {toggle(t.wilayaBorders, showWilayas, setShowWilayas)}
        {toggle(t.elOuedCommunes, showCommunes, setShowCommunes)}
        {toggle(`${t.literaturePoints} (${litPoints.length})`, showLit, setShowLit)}
        {toggle(`${t.farmPoints} (${farmPoints.length})`, showFarms, setShowFarms)}
        {toggle(`${t.marketsList} (${literature.markets.length})`, showMarkets, setShowMarkets)}
      </Card>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <strong className="text-sm">{t.communeStatus}</strong>
          <button
            type="button"
            className="rounded-lg bg-emerald-800 px-3 py-1.5 text-sm font-semibold text-white"
            onClick={() => { if (year >= 2024) setYear(2012); setPlaying((p) => !p); }}
          >
            {playing ? t.pause : t.play}
          </button>
          <label className="flex min-w-52 flex-1 items-center gap-2 text-sm">
            <span>{t.year}</span>
            <input
              type="range" min={2012} max={2024} step={1} value={year}
              onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }}
              className="w-full" aria-label={t.year}
            />
            <strong className="tabular-nums">{year}</strong>
          </label>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {recorded} / {literature.communes.length} {t.recordedCount}
          {year >= 2024
            ? ` · ${counts.severe} ${t.severe} · ${counts.low} ${t.low} · ${counts.historical} ${t.historical} · ${counts.not_infested_as_published} ${t.notInfestedPublished}`
            : ` · ${counts.no_information} ${t.noInformation}`}
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {legend.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm border" style={{ background: STATUS_STYLE[s].fill, borderColor: STATUS_STYLE[s].color }} />
              {statusLabel(s)}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">{t.clickCommune} {t.verificationPending}.</p>
      </Card>

      <div ref={elRef} className="h-[55vh] w-full overflow-hidden rounded-2xl border border-emerald-900/10" aria-label="Interactive map" />
      {geoError && <p className="mt-2 text-sm text-red-700">{geoError}</p>}
      <p className="mt-2 text-xs text-slate-500">
        Boundaries: OCHA COD-AB Algeria (58 wilayas, El Oued communes) via HDX, CC BY-IGO, retrieved 2026-12-24, simplified for web display — see docs/BOUNDARIES.md.
        El Oued wilaya is highlighted as the study wilaya; no wilaya is shaded by occurrence or risk.
        Unsurveyed areas are no information, never pest-free.
      </p>

      {selected && (
        <Card className="mt-4">
          <h2 className="mb-1 font-bold">{selected.commune}</h2>
          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            <div><dt className="font-medium text-slate-500">{t.communeStatus} ({year})</dt>
              <dd>{statusLabel(communeStatusInYear(selected, year))}</dd></div>
            <div><dt className="font-medium text-slate-500">{t.firstRecord}</dt>
              <dd>{selected.first_record_as_published || t.noInformation}</dd></div>
            <div><dt className="font-medium text-slate-500">{t.severityMay2024}</dt>
              <dd>{selected.status_may_2024 || "—"}</dd></div>
            <div><dt className="font-medium text-slate-500">{t.source}</dt>
              <dd>{selected.citation}{selected.verification_flag ? ` · ${t.verificationPending} (${selected.verification_flag})` : ""}</dd></div>
          </dl>
          {selected.notes && <p className="mt-2 text-sm text-slate-600">{selected.notes}</p>}
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Literature sites without published coordinates ({literature.detectionSites.length - litPoints.length})</h2>
          <ul className="max-h-64 space-y-1 overflow-auto text-sm">
            {literature.detectionSites.filter((r) => !r.latitude).map((r) => (
              <li key={r.record_id}><strong>{r.record_id}</strong> {r.site_name}, {r.municipality} ({r.country}) — {r.status}, {r.coordinate_precision}</li>
            ))}
          </ul>
        </Card>
        {showMarkets && (
          <Card>
            <h2 className="mb-2 font-bold">Date &amp; palm markets — movement context, not occurrence evidence</h2>
            <ul className="max-h-64 space-y-1 overflow-auto text-sm">
              {literature.markets.map((m) => (
                <li key={m.market_name}><strong>{m.market_name}</strong> · {m.basin}, {m.wilaya}{m.market_day ? ` · ${m.market_day}` : ""} — coordinates not yet re-sourced, not plotted</li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

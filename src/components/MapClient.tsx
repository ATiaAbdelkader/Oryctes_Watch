"use client";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { useApp } from "./AppShell";
import { Card, PageTitle } from "./ui";
import { useFieldData } from "@/lib/store";
import type { LiteratureData } from "@/lib/types";

export default function MapClient({ literature }: { literature: LiteratureData }) {
  const { t, role } = useApp();
  const { farms, visits } = useFieldData();
  const [showLit, setShowLit] = useState(true);
  const [showFarms, setShowFarms] = useState(true);
  const [showMarkets, setShowMarkets] = useState(true);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layersRef = useRef<Leaflet.LayerGroup | null>(null);
  const elRef = useRef<HTMLDivElement>(null);

  const litPoints = literature.detectionSites.filter((r) => r.latitude && r.longitude);
  const farmPoints = role === "public" ? [] : farms.filter((f) => !f.archived && f.latitude != null && f.longitude != null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !elRef.current || mapRef.current) return;
      const map = L.map(elRef.current).setView([31.5, 5.5], 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18,
      }).addTo(map);
      layersRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    (async () => {
      const L = (await import("leaflet")).default;
      const group = layersRef.current;
      if (!group) return;
      group.clearLayers();
      const icon = (cls: string, label: string) => L.divIcon({ className: "", html: `<div class="ow-marker ${cls}">${label}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
      if (showLit) for (const r of litPoints) {
        L.marker([Number(r.latitude), Number(r.longitude)], { icon: icon("ow-marker-lit", "L") })
          .bindPopup(`<strong>${r.record_id} — literature record</strong><br>${r.site_name}, ${r.municipality}<br>${r.date_text}<br>${r.coordinates_as_published}<br><em>${r.citation}</em>${r.verification_flag ? `<br>Flag: ${r.verification_flag}` : ""}`)
          .addTo(group);
      }
      if (showFarms) for (const f of farmPoints) {
        const fv = visits.filter((v) => v.farmId === f.id);
        L.marker([f.latitude!, f.longitude!], { icon: icon("ow-marker-farm", "F") })
          .bindPopup(`<strong>${f.code}</strong><br>${f.municipality}${f.locality ? ` · ${f.locality}` : ""}<br>${fv.length} visit(s)${fv.length ? `<br>Latest status: ${fv[fv.length - 1].currentStatus}` : "<br>Not surveyed yet — no information"}`)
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

  return (
    <>
      <PageTitle title={t.map}>
        <p>Only coordinates that were actually published or entered are plotted. Locality-only literature records and markets without verified coordinates are listed, never pinned.</p>
      </PageTitle>
      <Card className="mb-4 flex flex-wrap gap-4">
        {toggle(`Literature points (${litPoints.length}, re-verify flag)`, showLit, setShowLit)}
        {toggle(`Farm points (${farmPoints.length})`, showFarms, setShowFarms)}
        {toggle(`Markets list (${literature.markets.length})`, showMarkets, setShowMarkets)}
      </Card>
      <div ref={elRef} className="h-[55vh] w-full overflow-hidden rounded-2xl border border-emerald-900/10" aria-label="Interactive map" />
      <p className="mt-2 text-xs text-slate-500">
        Wilaya/commune border polygons are a follow-up in this production scaffold (sourced OCHA/HDX GeoJSON, simplified for phone) — borders are never hand-drawn.
        Unsurveyed areas are no information, never pest-free.
      </p>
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

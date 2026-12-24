"use client";
import { useApp } from "./AppShell";
import { Card, PageTitle } from "./ui";
import { toCsv } from "@/lib/csv";
import { useFieldData } from "@/lib/store";
import type { LiteratureData } from "@/lib/types";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsClient({ literature }: { literature: LiteratureData }) {
  const { t, role } = useApp();
  const { farms, visits } = useFieldData();
  const stamp = new Date().toISOString().slice(0, 10);
  const btn = "rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40";

  const farmRows = farms.map((f) => ({ ...f }));
  const visitRows = visits.map((v) => ({
    ...v, evidence: Object.entries(v.evidence).filter(([, on]) => on).map(([k]) => k).join(";"),
    photoNames: v.photoNames.join(";"), verifications: JSON.stringify(v.verifications),
  }));
  const litGeoJson = {
    type: "FeatureCollection",
    features: literature.detectionSites.filter((r) => r.latitude && r.longitude).map((r) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [Number(r.longitude), Number(r.latitude)] },
      properties: { ...r, source: "literature", crs_note: "WGS84 as published; datum not stated in source" },
    })),
  };
  const farmGeoJson = {
    type: "FeatureCollection",
    features: farms.filter((f) => f.latitude != null && f.longitude != null).map((f) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [f.longitude, f.latitude] },
      properties: { code: f.code, municipality: f.municipality, source: "field registry" },
    })),
  };

  return (
    <>
      <PageTitle title={t.reports}>
        <p>Exports always carry evidence status, source and precision. Generated {stamp}. PDF field reports: print this page or the literature module (production adds formatted PDFs).</p>
      </PageTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold">Field data ({farms.length} farms, {visits.length} visits)</h2>
          {role === "public"
            ? <p className="text-sm">{t.publicAggregates}</p>
            : <div className="flex flex-wrap gap-2">
                <button className={btn} disabled={!farms.length} onClick={() => download(`farms-${stamp}.csv`, toCsv(farmRows), "text/csv")}>Farms CSV</button>
                <button className={btn} disabled={!visits.length} onClick={() => download(`visits-${stamp}.csv`, toCsv(visitRows), "text/csv")}>Visits CSV</button>
                <button className={btn} disabled={!farmGeoJson.features.length} onClick={() => download(`farms-${stamp}.geojson`, JSON.stringify(farmGeoJson, null, 2), "application/geo+json")}>Farms GeoJSON</button>
              </div>}
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Literature datasets (published, cited)</h2>
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={() => download(`literature-timeline-${stamp}.csv`, toCsv(literature.timeline), "text/csv")}>Timeline CSV</button>
            <button className={btn} onClick={() => download(`literature-detection-sites-${stamp}.csv`, toCsv(literature.detectionSites), "text/csv")}>Detection sites CSV</button>
            <button className={btn} onClick={() => download(`literature-communes-${stamp}.csv`, toCsv(literature.communes), "text/csv")}>Communes CSV</button>
            <button className={btn} onClick={() => download(`literature-points-${stamp}.geojson`, JSON.stringify(litGeoJson, null, 2), "application/geo+json")}>Literature points GeoJSON</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Only sites with published coordinates appear in the GeoJSON. Tolga remains unconfirmed in the CSV and is never a confirmed point.</p>
        </Card>
      </div>
    </>
  );
}

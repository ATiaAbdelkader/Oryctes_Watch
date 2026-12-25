"use client";
import { useState, type FormEvent } from "react";
import { useApp } from "@/components/AppShell";
import { Card, Field, PageTitle, PublicGate, inputCls } from "@/components/ui";
import { uid, useFieldData } from "@/lib/store";
import { canCreateFieldData, canEditRecord } from "@/lib/permissions";
import type { Farm } from "@/lib/types";

const blank = {
  code: "", municipality: "", locality: "", latitude: "", longitude: "", gpsAccuracyM: "",
  areaHa: "", palmCount: "", varieties: "", irrigation: "", management: "", residueManagement: "",
  offshootOrigin: "", plantingMaterialSource: "", manureOrigin: "", notes: "",
};

export default function FarmsPage() {
  const { t, role, backend, userId } = useApp();
  const { farms, createFarm, updateFarm, loaded, error: loadError } = useFieldData();
  const [form, setForm] = useState(blank);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (role === "public") return <><PageTitle title={t.farms} /><PublicGate /></>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const lat = form.latitude === "" ? null : Number(form.latitude);
    const lng = form.longitude === "" ? null : Number(form.longitude);
    if (!form.code.trim() || !form.municipality.trim()) return setError("Farm code and municipality are required. Use an anonymous code — never a farmer name.");
    if ((lat == null) !== (lng == null)) return setError("GPS latitude and longitude must be entered together, or both left blank. A position is never estimated.");
    if (lat != null && (lat < -90 || lat > 90 || lng! < -180 || lng! > 180)) return setError("GPS coordinates out of range (WGS84).");
    if (farms.some((f) => f.code.toLowerCase() === form.code.trim().toLowerCase())) return setError("That farm code already exists.");
    const farm: Farm = {
      id: uid(), code: form.code.trim(), municipality: form.municipality.trim(), locality: form.locality.trim(),
      latitude: lat, longitude: lng,
      gpsAccuracyM: form.gpsAccuracyM === "" ? null : Number(form.gpsAccuracyM),
      areaHa: form.areaHa === "" ? null : Number(form.areaHa),
      palmCount: form.palmCount === "" ? null : Number(form.palmCount),
      varieties: form.varieties, irrigation: form.irrigation, management: form.management,
      residueManagement: form.residueManagement, offshootOrigin: form.offshootOrigin,
      plantingMaterialSource: form.plantingMaterialSource, manureOrigin: form.manureOrigin,
      registeredOn: new Date().toISOString().slice(0, 10), notes: form.notes, archived: false,
    };
    try { await createFarm(farm); setForm(blank); setError(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Saving farm failed."); }
  };

  const visible = farms.filter((f) => `${f.code} ${f.municipality} ${f.locality}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageTitle title={t.farms}><p>Anonymous codes only — no farmer names or contact details. {backend ? "Saved to the research database; access follows your account role." : "Demo mode: saved in this browser only."}</p></PageTitle>
      {loadError && <Card className="mb-4"><p className="text-sm font-medium text-red-700" role="alert">{loadError}</p></Card>}
      {!canCreateFieldData(role) && <Card className="mb-4"><p className="text-sm">Your role can view farms but not register them.</p></Card>}
      {canCreateFieldData(role) && (<Card className="mb-4">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Farm code *"><input className={inputCls} value={form.code} onChange={set("code")} placeholder="e.g. OW-TL-001" /></Field>
          <Field label="Municipality *"><input className={inputCls} value={form.municipality} onChange={set("municipality")} placeholder="e.g. Taleb Larbi" /></Field>
          <Field label="Locality"><input className={inputCls} value={form.locality} onChange={set("locality")} /></Field>
          <Field label="GPS latitude (WGS84)"><input className={inputCls} inputMode="decimal" value={form.latitude} onChange={set("latitude")} /></Field>
          <Field label="GPS longitude (WGS84)"><input className={inputCls} inputMode="decimal" value={form.longitude} onChange={set("longitude")} /></Field>
          <Field label="GPS accuracy (m)"><input className={inputCls} inputMode="decimal" value={form.gpsAccuracyM} onChange={set("gpsAccuracyM")} /></Field>
          <Field label="Approx. area (ha)"><input className={inputCls} inputMode="decimal" value={form.areaHa} onChange={set("areaHa")} /></Field>
          <Field label="Number of date palms"><input className={inputCls} inputMode="numeric" value={form.palmCount} onChange={set("palmCount")} /></Field>
          <Field label="Palm varieties"><input className={inputCls} value={form.varieties} onChange={set("varieties")} placeholder="Deglet Nour, Ghars…" /></Field>
          <Field label="Irrigation system"><input className={inputCls} value={form.irrigation} onChange={set("irrigation")} /></Field>
          <Field label="Grove management"><input className={inputCls} value={form.management} onChange={set("management")} /></Field>
          <Field label="Organic residue management"><input className={inputCls} value={form.residueManagement} onChange={set("residueManagement")} /></Field>
          <Field label="Offshoot origin"><input className={inputCls} value={form.offshootOrigin} onChange={set("offshootOrigin")} placeholder="Where did planting offshoots come from?" /></Field>
          <Field label="Planting-material source"><input className={inputCls} value={form.plantingMaterialSource} onChange={set("plantingMaterialSource")} /></Field>
          <Field label="Manure origin"><input className={inputCls} value={form.manureOrigin} onChange={set("manureOrigin")} /></Field>
          <Field label="Notes"><input className={inputCls} value={form.notes} onChange={set("notes")} /></Field>
          <div className="flex items-end"><button className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white">{t.save}</button></div>
          {error && <p className="text-sm font-medium text-red-700 sm:col-span-2 lg:col-span-3" role="alert">{error}</p>}
        </form>
      </Card>)}
      <input className={`${inputCls} mb-3 max-w-sm`} placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      {loaded && visible.length === 0 && <Card><p className="text-sm text-slate-600">{t.noRecords}</p></Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {visible.map((f) => (
          <Card key={f.id} className={f.archived ? "opacity-60" : ""}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">{f.code} {f.archived && <span className="text-xs text-slate-500">({t.archived})</span>}</p>
                <p className="text-sm text-slate-600">{f.municipality}{f.locality ? ` · ${f.locality}` : ""} · registered {f.registeredOn}</p>
                <p className="text-sm text-slate-600">{f.latitude != null ? `GPS ${f.latitude}, ${f.longitude}` : "No GPS recorded — listed, never plotted"}{f.palmCount != null ? ` · ${f.palmCount} palms` : ""}</p>
                {(f.offshootOrigin || f.manureOrigin) && <p className="text-xs text-slate-500">Offshoot origin: {f.offshootOrigin || "—"} · Manure origin: {f.manureOrigin || "—"}</p>}
              </div>
              {canEditRecord(role, { userId, createdBy: f.createdBy }) && (
              <button className="rounded-lg border px-2 py-1 text-xs" onClick={async () => {
                try { await updateFarm({ ...f, archived: !f.archived }); }
                catch (err) { setError(err instanceof Error ? err.message : "Updating farm failed."); }
              }}>
                {f.archived ? "Restore" : t.archive}
              </button>)}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

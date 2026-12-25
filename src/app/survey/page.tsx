"use client";
import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useApp } from "@/components/AppShell";
import { Card, Field, PageTitle, PublicGate, SeasonStrip, StatusBadge, inputCls } from "@/components/ui";
import { deriveSubmittedStatus } from "@/lib/evidence";
import { uid, useFieldData } from "@/lib/store";
import { canCreateFieldData } from "@/lib/permissions";
import type { PestEvidence, Visit } from "@/lib/types";

export default function SurveyPage() {
  const { t, role, backend } = useApp();
  const { farms, createVisit } = useFieldData();
  const active = farms.filter((f) => !f.archived);
  const [farmId, setFarmId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [observer, setObserver] = useState("");
  const [duration, setDuration] = useState("");
  const [palms, setPalms] = useState("0");
  const [palm, setPalm] = useState({ id: "", variety: "", age: "", condition: "", damage: "" });
  const [eco, setEco] = useState({ irrigation: "", soil: "", moisture: "", maintenance: "", sanitation: "", offshootOrigin: "", plantingSource: "", manureOrigin: "" });
  const [flags, setFlags] = useState({ manure: false, residues: false, decomposing: false });
  const [evidence, setEvidence] = useState<PestEvidence>({ adult: false, larva: false, pupa: false, galleries: false, characteristicDamage: false, farmerReport: false });
  const [photos, setPhotos] = useState<{ name: string; url: string; file: File }[]>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const derived = useMemo(() => deriveSubmittedStatus(evidence, Number(palms) || 0), [evidence, palms]);
  if (role === "public") return <><PageTitle title={t.survey} /><PublicGate /></>;
  if (!canCreateFieldData(role)) return <><PageTitle title={t.survey} /><Card><p className="text-sm">Reviewers verify evidence; they do not submit visits. Open Verification instead.</p></Card></>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!farmId) return setError("Select a registered farm first.");
    if (!observer.trim()) return setError("Observer is required (provenance).");
    const visit: Visit = {
      id: uid(), farmId, date, observer: observer.trim(),
      durationMin: duration === "" ? null : Number(duration), palmsInspected: Number(palms) || 0,
      palmId: palm.id, palmVariety: palm.variety, palmAgeYears: palm.age === "" ? null : Number(palm.age),
      palmCondition: palm.condition, visibleDamage: palm.damage,
      irrigationType: eco.irrigation, soilTexture: eco.soil, soilMoisture: eco.moisture,
      manurePresent: flags.manure, organicResidues: flags.residues, decomposingMaterial: flags.decomposing,
      groveMaintenance: eco.maintenance, sanitation: eco.sanitation,
      offshootOrigin: eco.offshootOrigin, plantingMaterialSource: eco.plantingSource, manureOrigin: eco.manureOrigin,
      evidence, photoNames: photos.map((p) => p.name),
      submittedStatus: derived, currentStatus: derived, verifications: [],
    };
    try {
      await createVisit(visit, photos.map((p) => p.file));
      setSaved(`Visit saved as ${derived.replace("_", " ")}. Submission can never be confirmed — a reviewer must verify it.`);
      setError(""); setPhotos([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Saving visit failed.");
    }
  };

  const check = (label: string, key: keyof PestEvidence) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={evidence[key]} onChange={(e) => setEvidence({ ...evidence, [key]: e.target.checked })} /> {label}
    </label>
  );

  return (
    <>
      <PageTitle title={t.survey}><p>Mobile field form. A submission can never be confirmed; farmer report or damage alone is suspected.</p></PageTitle>
      <Card className="mb-4"><SeasonStrip /></Card>
      {active.length === 0 && (
        <Card className="mb-4 border-dashed"><p className="text-sm">No farms registered yet. <Link className="font-semibold text-emerald-800 underline" href="/farms">Register a farm first</Link> — every visit must link to an existing farm.</p></Card>
      )}
      <Card>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Farm *">
            <select className={inputCls} value={farmId} onChange={(e) => setFarmId(e.target.value)}>
              <option value="">Select farm…</option>
              {active.map((f) => <option key={f.id} value={f.id}>{f.code} — {f.municipality}</option>)}
            </select>
          </Field>
          <Field label="Visit date *"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Observer *"><input className={inputCls} value={observer} onChange={(e) => setObserver(e.target.value)} /></Field>
          <Field label="Inspection duration (min)"><input className={inputCls} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
          <Field label="Palms inspected"><input className={inputCls} inputMode="numeric" value={palms} onChange={(e) => setPalms(e.target.value)} /></Field>
          <Field label="Palm ID"><input className={inputCls} value={palm.id} onChange={(e) => setPalm({ ...palm, id: e.target.value })} /></Field>
          <Field label="Palm variety"><input className={inputCls} value={palm.variety} onChange={(e) => setPalm({ ...palm, variety: e.target.value })} /></Field>
          <Field label="Estimated palm age (years)"><input className={inputCls} inputMode="numeric" value={palm.age} onChange={(e) => setPalm({ ...palm, age: e.target.value })} /></Field>
          <Field label="Palm condition"><input className={inputCls} value={palm.condition} onChange={(e) => setPalm({ ...palm, condition: e.target.value })} /></Field>
          <Field label="Visible damage"><input className={inputCls} value={palm.damage} onChange={(e) => setPalm({ ...palm, damage: e.target.value })} /></Field>
          <Field label="Irrigation type"><input className={inputCls} value={eco.irrigation} onChange={(e) => setEco({ ...eco, irrigation: e.target.value })} /></Field>
          <Field label="Soil texture"><input className={inputCls} value={eco.soil} onChange={(e) => setEco({ ...eco, soil: e.target.value })} placeholder="e.g. Ghout sandy" /></Field>
          <Field label="Soil moisture"><input className={inputCls} value={eco.moisture} onChange={(e) => setEco({ ...eco, moisture: e.target.value })} /></Field>
          <Field label="Grove maintenance"><input className={inputCls} value={eco.maintenance} onChange={(e) => setEco({ ...eco, maintenance: e.target.value })} /></Field>
          <Field label="Sanitation practices"><input className={inputCls} value={eco.sanitation} onChange={(e) => setEco({ ...eco, sanitation: e.target.value })} /></Field>
          <Field label="Offshoot origin"><input className={inputCls} value={eco.offshootOrigin} onChange={(e) => setEco({ ...eco, offshootOrigin: e.target.value })} /></Field>
          <Field label="Planting-material source"><input className={inputCls} value={eco.plantingSource} onChange={(e) => setEco({ ...eco, plantingSource: e.target.value })} /></Field>
          <Field label="Manure origin"><input className={inputCls} value={eco.manureOrigin} onChange={(e) => setEco({ ...eco, manureOrigin: e.target.value })} /></Field>
          <fieldset className="space-y-1">
            <legend className="mb-1 text-sm font-medium">Ecological presence</legend>
            {(["manure", "residues", "decomposing"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={flags[k]} onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })} />
                {k === "manure" ? "Manure present" : k === "residues" ? "Organic residues" : "Decomposing plant material"}
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-1">
            <legend className="mb-1 text-sm font-medium">Pest evidence</legend>
            {check("Adult observed", "adult")}{check("Larva observed", "larva")}{check("Pupa observed", "pupa")}
            {check("Galleries observed", "galleries")}{check("Characteristic damage", "characteristicDamage")}{check("Farmer report", "farmerReport")}
          </fieldset>
          <Field label="Photographic evidence">
            <input type="file" accept="image/*" multiple className={inputCls}
              onChange={(e) => setPhotos(Array.from(e.target.files ?? []).map((f) => ({ name: f.name, url: URL.createObjectURL(f), file: f })))} />
          </Field>
          {photos.length > 0 && (
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
              {photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.url} src={p.url} alt={p.name} className="h-20 w-20 rounded-lg object-cover" />
              ))}
              <p className="w-full text-xs text-slate-500">{backend ? "Photos upload to private storage linked to this visit; only authorised roles can open them (signed URLs)." : "Demo mode: preview + file names only, nothing leaves this browser."}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
            <span className="text-sm">Derived submission status:</span><StatusBadge status={derived} />
            <button className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white">{t.save}</button>
          </div>
          {error && <p className="text-sm font-medium text-red-700 sm:col-span-2 lg:col-span-3" role="alert">{error}</p>}
          {saved && <p className="text-sm font-medium text-emerald-800 sm:col-span-2 lg:col-span-3">{saved}</p>}
        </form>
      </Card>
    </>
  );
}

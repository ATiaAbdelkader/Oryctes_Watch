"use client";
import { useApp } from "@/components/AppShell";
import { Card, PageTitle, StatCard } from "@/components/ui";
import { RISK_MINIMA, riskReadiness } from "@/lib/evidence";
import { useFieldData } from "@/lib/store";

export default function RiskPage() {
  const { t } = useApp();
  const { farms, visits } = useFieldData();
  const r = riskReadiness(visits);
  const gpsSurveyed = new Set(visits.map((v) => v.farmId)).size
    ? farms.filter((f) => f.latitude != null && visits.some((v) => v.farmId === f.id)).length : 0;
  const bar = (label: string, value: number, min: number) => (
    <div>
      <p className="flex justify-between text-sm"><span>{label}</span><span>{value} / {min}</span></p>
      <div className="mt-1 h-2 rounded bg-slate-200"><div className="h-2 rounded bg-emerald-800" style={{ width: `${Math.min(100, (value / min) * 100)}%` }} /></div>
    </div>
  );
  return (
    <>
      <PageTitle title={t.risk}>
        <p>Modelled ecological risk is distinct from occurrence. No scores are invented below documented data minima.</p>
      </PageTitle>
      <Card className="mb-4 border-amber-300 bg-amber-50">
        <p className="text-lg font-bold">{t.insufficientRisk}</p>
        <p className="mt-1 text-sm">A logistic-regression framework activates only with at least {RISK_MINIMA.verifiedVisits} verified visits, {RISK_MINIMA.confirmed} confirmed and {RISK_MINIMA.notDetected} not-detected outcomes. Spatial analysis (KDE, Moran&apos;s I, hotspots) requires at least {RISK_MINIMA.gpsSurveyedFarms} GPS-surveyed farms and claims significance only from calculated tests.</p>
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Verified visits" value={r.verified} />
        <StatCard label="Confirmed" value={r.confirmed} />
        <StatCard label="Not detected" value={r.notDetected} />
        <StatCard label="GPS-surveyed farms" value={gpsSurveyed} />
      </div>
      <Card className="mt-4 space-y-3">
        {bar("Verified visits", r.verified, RISK_MINIMA.verifiedVisits)}
        {bar("Confirmed outcomes", r.confirmed, RISK_MINIMA.confirmed)}
        {bar("Not-detected outcomes", r.notDetected, RISK_MINIMA.notDetected)}
        {bar("GPS-surveyed farms (spatial)", gpsSurveyed, RISK_MINIMA.gpsSurveyedFarms)}
      </Card>
      <Card className="mt-4 text-sm">
        <h2 className="mb-1 font-bold">Candidate predictors (from literature, to test — not assumed)</h2>
        <p>Soil texture/moisture (Ghout sandy humid soils), manure and organic residues, irrigation type, grove maintenance/sanitation, palm variety/age, offshoot and manure origin, geography, season. Each future model version will record training-data reference, predictors, validation method, performance, limitations and classification method.</p>
      </Card>
    </>
  );
}

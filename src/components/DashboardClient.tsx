"use client";
import Link from "next/link";
import { useApp } from "./AppShell";
import { Card, PageTitle, SeasonStrip, StatCard, StatusBadge } from "./ui";
import { useFieldData } from "@/lib/store";
import type { LiteratureData } from "@/lib/types";

export default function DashboardClient({ literature }: { literature: LiteratureData }) {
  const { t, role } = useApp();
  const { farms, visits, loaded } = useFieldData();
  const active = farms.filter((f) => !f.archived);
  const surveyed = new Set(visits.map((v) => v.farmId)).size;
  const byStatus = (s: string) => visits.filter((v) => v.currentStatus === s).length;
  const confirmedFarms = new Set(visits.filter((v) => v.currentStatus === "confirmed").map((v) => v.farmId)).size;
  const gpsPoints = literature.detectionSites.filter((r) => r.latitude && r.longitude).length;
  const everConfirmed = literature.communes.filter((c) => c.record_status === "verified" || c.record_status === "historical").length;
  const latest = [...visits].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const farmCode = (id: string) => farms.find((f) => f.id === id)?.code ?? id;

  return (
    <>
      <PageTitle title={t.dashboard}>
        <p>Every field statistic below is calculated from entered records. Literature is shown separately and never merged into field numbers.</p>
      </PageTitle>
      {role === "public" && <Card className="mb-4"><p className="text-sm">{t.publicAggregates}</p></Card>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label={t.farmsRegistered} value={active.length} />
        <StatCard label={t.farmsSurveyed} value={surveyed} />
        <StatCard label={t.fieldVisits} value={visits.length} />
        <StatCard label={t.palmsInspected} value={visits.reduce((n, v) => n + v.palmsInspected, 0)} />
        <StatCard label={t.confirmedFarms} value={confirmedFarms} />
        <StatCard label={t.suspected} value={byStatus("suspected")} />
        <StatCard label={t.notDetected} value={byStatus("not_detected")} hint="Never “pest-free”" />
        <StatCard label={t.uncertain} value={byStatus("uncertain")} />
      </div>

      {loaded && visits.length === 0 && (
        <Card className="mt-4 border-dashed">
          <p className="font-semibold">No records yet</p>
          <p className="mt-1 text-sm text-slate-600">{t.noRecords}</p>
          {role !== "public" && (
            <p className="mt-3 flex gap-2">
              <Link className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white" href="/farms">Register a farm</Link>
              <Link className="rounded-lg bg-[#10243e] px-3 py-2 text-sm font-semibold text-white" href="/survey">Record a visit</Link>
            </p>
          )}
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-bold text-[#0b2e2a]">{t.literatureBaseline}</h2>
          <ul className="space-y-1 text-sm">
            <li>El Oued is the only wilaya with confirmed published occurrence.</li>
            <li>{everConfirmed} of {literature.communes.length} El Oued communes ever recorded (literature, re-verify flags apply).</li>
            <li>{gpsPoints} literature sites with published GPS; all other records are locality/commune level.</li>
            <li>{literature.timeline.length} dated timeline events, Tunisia → El Oued; {literature.markets.length} markets (context, not evidence).</li>
          </ul>
          <Link className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline" href="/literature">Open literature evidence</Link>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold text-[#0b2e2a]">Seasonal calendar</h2>
          <SeasonStrip />
        </Card>
      </div>

      {latest.length > 0 && role !== "public" && (
        <Card className="mt-4">
          <h2 className="mb-2 font-bold text-[#0b2e2a]">Latest field observations</h2>
          <ul className="divide-y text-sm">
            {latest.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="font-medium">{farmCode(v.farmId)}</span><span>{v.date}</span>
                <span>{v.palmsInspected} palms</span><StatusBadge status={v.currentStatus} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

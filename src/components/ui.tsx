"use client";
import type { ReactNode } from "react";
import { useApp } from "./AppShell";
import type { EvidenceStatus } from "@/lib/types";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-bold text-[#0b2e2a]">{title}</h1>
      {children && <div className="mt-1 text-sm text-slate-600">{children}</div>}
    </header>
  );
}
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm ${className}`}>{children}</section>;
}
export function StatCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-[#0b2e2a]">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}
const STATUS_STYLE: Record<EvidenceStatus, string> = {
  confirmed: "bg-red-100 text-red-900", suspected: "bg-amber-100 text-amber-900",
  not_detected: "bg-emerald-100 text-emerald-900", uncertain: "bg-slate-200 text-slate-800",
};
export function StatusBadge({ status }: { status: EvidenceStatus }) {
  const { t } = useApp();
  const label = status === "confirmed" ? t.confirmed : status === "suspected" ? t.suspected
    : status === "not_detected" ? t.notDetected : t.uncertain;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>{label}</span>;
}
export function PublicGate() {
  const { t } = useApp();
  return <Card><p className="text-sm">{t.publicAggregates}</p></Card>;
}
export const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none";
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm"><span className="mb-1 block font-medium text-slate-700">{label}</span>{children}</label>;
}
export function SeasonStrip() {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const kind = (i: number) => (i < 3 ? "bg-sky-200" : i === 7 ? "bg-red-400" : i === 6 ? "bg-amber-300" : "bg-amber-100");
  return (
    <div>
      <div className="grid grid-cols-12 gap-1" aria-label="Seasonal flight calendar">
        {months.map((m, i) => (
          <div key={m} title={i < 3 ? "Hibernation" : i === 7 ? "Peak flight (El Oued)" : "Flight season"}
            className={`rounded px-0.5 py-2 text-center text-[10px] font-semibold ${kind(i)}`}>{m}</div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">Flight April–December · peak August (El Oued) · hibernation January–March. Literature-derived (Rais 2025; Ehsine et al. 2014).</p>
    </div>
  );
}

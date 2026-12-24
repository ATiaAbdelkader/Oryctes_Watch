"use client";
import { useApp } from "@/components/AppShell";
import { Card, PageTitle, inputCls } from "@/components/ui";
import type { Role } from "@/lib/types";

const ROLES: { role: Role; label: string; can: string }[] = [
  { role: "admin", label: "Admin", can: "Full access, user management, configuration, verification approval." },
  { role: "researcher", label: "Researcher", can: "Scientific database, analysis, maps, reports, risk models." },
  { role: "field_technician", label: "Field technician", can: "Register farms, submit observations, upload photos, view assigned farms." },
  { role: "reviewer", label: "Reviewer", can: "Verify observations, review evidence, update identification status." },
  { role: "public", label: "Public", can: "Approved public maps and aggregated statistics only — never farm locations or unverified records." },
];

export default function TeamPage() {
  const { t, role, setRole } = useApp();
  return (
    <>
      <PageTitle title={t.team}>
        <p>Scaffold preview only: this switcher demonstrates role-gated UI. Production enforces roles server-side from verified identity — a client switch can never grant access.</p>
      </PageTitle>
      <Card className="mb-4 max-w-md">
        <label className="block text-sm font-medium">{t.workingRole}
          <select className={`${inputCls} mt-1`} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => <option key={r.role} value={r.role}>{r.label}</option>)}
          </select>
        </label>
        <p className="mt-2 text-xs text-slate-500">Try Public, then open Farm Registry or Field Survey: farm-level modules close and only aggregates remain.</p>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {ROLES.map((r) => (
          <Card key={r.role} className={role === r.role ? "ring-2 ring-emerald-700" : ""}>
            <p className="font-bold">{r.label}</p><p className="mt-1 text-sm text-slate-600">{r.can}</p>
          </Card>
        ))}
      </div>
    </>
  );
}

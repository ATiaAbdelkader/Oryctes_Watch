"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useApp, roleLabel } from "@/components/AppShell";
import { Card, PageTitle, inputCls } from "@/components/ui";
import { canManageRoles } from "@/lib/permissions";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Role } from "@/lib/types";

const ROLES: { role: Role; can: string }[] = [
  { role: "admin", can: "Full access, user/role management, configuration, verification." },
  { role: "researcher", can: "Scientific database, analysis, maps, reports, risk models; creates field data." },
  { role: "field_technician", can: "Register farms, submit observations, upload photos; edits own records." },
  { role: "reviewer", can: "Verify observations (never own submissions), review evidence, update identification status." },
  { role: "public", can: "Approved public maps and aggregated statistics only — never farm locations or unverified records." },
];
const ASSIGNABLE: Role[] = ["admin", "researcher", "field_technician", "reviewer"];

interface ProfileRow { id: string; email: string; display_name: string; role: Role | null; is_active: boolean }

export default function TeamPage() {
  const { t, role, setRole, backend, email, displayName, pendingRole } = useApp();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [message, setMessage] = useState("");

  const loadProfiles = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("profiles").select("id, email, display_name, role, is_active")
      .order("created_at", { ascending: true });
    if (error) setMessage(error.message);
    else setProfiles((data ?? []) as ProfileRow[]);
  }, []);

  useEffect(() => {
    if (!backend || !canManageRoles(role)) return;
    let cancelled = false;
    const supabase = getSupabaseBrowserClient();
    supabase?.from("profiles").select("id, email, display_name, role, is_active")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setMessage(error.message);
        else setProfiles((data ?? []) as ProfileRow[]);
      });
    return () => { cancelled = true; };
  }, [backend, role]);

  const assignRole = async (id: string, next: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { error } = await supabase.from("profiles")
      .update({ role: next === "" ? null : next }).eq("id", id);
    if (error) setMessage(error.message);
    else { setMessage("Role updated."); void loadProfiles(); }
  };

  return (
    <>
      <PageTitle title={t.team}>
        <p>{backend
          ? "Roles are enforced by database policies from each account's profile. Accounts are invite-only; there is no guest sign-in and no self-claimed admin."
          : "Demo preview only: this switcher demonstrates role-gated UI. With the backend configured, roles come from real accounts and are enforced server-side — a client switch can never grant access."}</p>
      </PageTitle>

      {backend ? (
        <Card className="mb-4 max-w-2xl">
          <p className="text-sm">{t.signedInAs} <strong>{displayName || email}</strong> · {roleLabel(t, role)}</p>
          {pendingRole && <p className="mt-1 text-sm text-amber-800">{t.pendingRole}</p>}
          {canManageRoles(role) ? (
            <>
              <h2 className="mt-4 font-bold">Assign roles</h2>
              <p className="text-xs text-slate-500">
                Invite people first in the Supabase dashboard (Authentication → Users → Invite),
                then assign their role here. A new account sees only the public view until assigned.
              </p>
              <ul className="mt-3 divide-y text-sm">
                {profiles.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 truncate">{p.display_name || p.email}
                      <span className="block truncate text-xs text-slate-500">{p.email}</span></span>
                    <select className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      value={p.role ?? ""} onChange={(e) => void assignRole(p.id, e.target.value)}
                      aria-label={`Role for ${p.email}`}>
                      <option value="">No role (public view)</option>
                      {ASSIGNABLE.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
              {profiles.length === 0 && <p className="mt-2 text-sm text-slate-600">No profiles loaded yet.</p>}
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-600">Only the admin assigns roles.</p>
          )}
          {message && <p className="mt-3 text-sm font-medium" role="status">{message}</p>}
        </Card>
      ) : (
        <Card className="mb-4 max-w-md">
          <label className="block text-sm font-medium">{t.workingRole}
            <select className={`${inputCls} mt-1`} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => <option key={r.role} value={r.role}>{roleLabel(t, r.role)}</option>)}
            </select>
          </label>
          <p className="mt-2 text-xs text-slate-500">Try Public, then open Farm Registry or Field Survey: farm-level modules close and only aggregates remain. <Link className="underline" href="/login">{t.login}</Link></p>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {ROLES.map((r) => (
          <Card key={r.role} className={role === r.role ? "ring-2 ring-emerald-700" : ""}>
            <p className="font-bold">{roleLabel(t, r.role)}</p><p className="mt-1 text-sm text-slate-600">{r.can}</p>
          </Card>
        ))}
      </div>
    </>
  );
}

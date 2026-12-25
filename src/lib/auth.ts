"use client";
import { useCallback, useEffect, useState } from "react";
import type { Role } from "./types";
import { roleFromProfile } from "./permissions";
import { isBackendConfigured } from "./supabase/config";
import { getSupabaseBrowserClient } from "./supabase/client";

export interface SessionProfile {
  /** true when Supabase env vars are set (real login), false = demo mode. */
  backend: boolean;
  loading: boolean;
  userId: string | null;
  email: string | null;
  displayName: string;
  /** Role from profiles.role; "public" when signed out or unassigned. */
  role: Role;
  /** Signed in but no role assigned yet: no field-data access. */
  pendingRole: boolean;
  signOut: () => Promise<void>;
}

const DEMO: Omit<SessionProfile, "signOut"> = {
  backend: false, loading: false, userId: null, email: null,
  displayName: "", role: "public", pendingRole: false,
};

/**
 * Session + profile role. In demo mode this reports backend:false and the
 * AppShell falls back to the labelled role switcher. In backend mode the
 * role comes only from the profiles table (RLS-enforced server-side);
 * there is no anonymous guest session and no self-claimed admin.
 */
export function useSessionProfile(): SessionProfile {
  const [state, setState] = useState<Omit<SessionProfile, "signOut">>(
    isBackendConfigured ? { ...DEMO, backend: true, loading: true } : DEMO,
  );

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setState(DEMO); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setState({ ...DEMO, backend: true, loading: false });
      return;
    }
    const { data: profile } = await supabase
      .from("profiles").select("role, display_name, email, is_active")
      .eq("id", user.id).maybeSingle();
    const active = profile?.is_active !== false;
    const role = active ? roleFromProfile(profile?.role as string | null) : "public";
    setState({
      backend: true, loading: false, userId: user.id,
      email: user.email ?? (profile?.email as string | undefined) ?? null,
      displayName: (profile?.display_name as string | undefined) ?? "",
      role, pendingRole: role === "public",
    });
  }, []);

  useEffect(() => {
    if (!isBackendConfigured) return;
    // onAuthStateChange fires INITIAL_SESSION immediately, which loads.
    const supabase = getSupabaseBrowserClient();
    const { data } = supabase?.auth.onAuthStateChange(() => { void load(); }) ?? { data: null };
    return () => data?.subscription.unsubscribe();
  }, [load]);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    setState({ ...DEMO, backend: isBackendConfigured, loading: false });
  }, []);

  return { ...state, signOut };
}

"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Farm, PublicAggregates, Role, Verification, Visit } from "./types";
import { isBackendConfigured } from "./supabase/config";
import { getSupabaseBrowserClient } from "./supabase/client";
import {
  SupabaseFarmRepository, SupabaseVisitRepository, fetchPublicAggregates,
} from "./supabase/repositories";

/**
 * Data layer with two implementations behind the same async interfaces:
 *  - backend mode (NEXT_PUBLIC_SUPABASE_URL + ANON_KEY set): Supabase
 *    Postgres/PostGIS + Auth + RLS; the database enforces roles and the
 *    evidence safeguards.
 *  - local/demo mode (no env vars): browser localStorage, clearly labelled
 *    in the UI; role switcher previews role-gated screens only.
 * UI code depends only on useFieldData(), so the swap stays contained here.
 */
export interface FarmRepository {
  list(): Promise<Farm[]>;
  create(farm: Farm): Promise<Farm>;
  update(farm: Farm): Promise<Farm>;
}
export interface VisitRepository {
  list(): Promise<Visit[]>;
  create(visit: Visit, photoFiles?: File[]): Promise<Visit>;
  addVerification(visit: Visit, verification: Verification): Promise<void>;
}

export { isBackendConfigured };

/* ---------------- local/demo repositories ---------------- */

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const readRaw = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  emit();
};
const parse = <T,>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
};

const parseCache = new Map<string, { raw: string | null; value: unknown }>();
/** Cached snapshot so useSyncExternalStore sees a stable reference. */
function useStored<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  const hit = parseCache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  const value = parse(raw, fallback);
  parseCache.set(key, { raw, value });
  return value;
}

export const localFarmRepository: FarmRepository = {
  list: async () => parse<Farm[]>(readRaw("orycteswatch.farms"), []),
  create: async (farm) => {
    const farms = await localFarmRepository.list();
    write("orycteswatch.farms", [...farms, farm]);
    return farm;
  },
  update: async (farm) => {
    const farms = await localFarmRepository.list();
    write("orycteswatch.farms", farms.map((f) => (f.id === farm.id ? farm : f)));
    return farm;
  },
};
export const localVisitRepository: VisitRepository = {
  list: async () => parse<Visit[]>(readRaw("orycteswatch.visits"), []),
  // Demo mode: photo preview + file names only, nothing leaves the browser.
  create: async (visit) => {
    const visits = await localVisitRepository.list();
    write("orycteswatch.visits", [...visits, visit]);
    return visit;
  },
  addVerification: async (visit, verification) => {
    const visits = await localVisitRepository.list();
    write("orycteswatch.visits", visits.map((v) => v.id === visit.id
      ? { ...v, currentStatus: verification.result, verifications: [...v.verifications, verification] }
      : v));
  },
};

function repositories(): { farms: FarmRepository; visits: VisitRepository } {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    return {
      farms: new SupabaseFarmRepository(supabase),
      visits: new SupabaseVisitRepository(supabase),
    };
  }
  return { farms: localFarmRepository, visits: localVisitRepository };
}

/* ---------------- field data hook ---------------- */

const EMPTY_FARMS: Farm[] = [];
const EMPTY_VISITS: Visit[] = [];

export function useFieldData() {
  // Demo mode keeps the synchronous localStorage snapshot (stable identity,
  // no loading flash); backend mode loads asynchronously under RLS.
  const localFarms = useStored<Farm[]>("orycteswatch.farms", EMPTY_FARMS);
  const localVisits = useStored<Visit[]>("orycteswatch.visits", EMPTY_VISITS);
  const [remote, setRemote] = useState<{ farms: Farm[]; visits: Visit[] } | null>(null);
  const [aggregates, setAggregates] = useState<PublicAggregates | null>(null);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (!isBackendConfigured) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    try {
      const repos = repositories();
      const [farms, visits, agg] = await Promise.all([
        repos.farms.list(), repos.visits.list(), fetchPublicAggregates(supabase),
      ]);
      if (!mounted.current) return;
      setRemote({ farms, visits });
      setAggregates(agg);
      setError("");
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : "Loading field data failed.");
    }
  }, []);

  useEffect(() => {
    if (!isBackendConfigured) return;
    // onAuthStateChange fires INITIAL_SESSION immediately, which refreshes.
    const supabase = getSupabaseBrowserClient();
    const { data } = supabase?.auth.onAuthStateChange(() => { void refresh(); }) ?? { data: null };
    return () => data?.subscription.unsubscribe();
  }, [refresh]);

  const createFarm = useCallback(async (farm: Farm) => {
    const saved = await repositories().farms.create(farm);
    if (isBackendConfigured) await refresh();
    return saved;
  }, [refresh]);
  const updateFarm = useCallback(async (farm: Farm) => {
    const saved = await repositories().farms.update(farm);
    if (isBackendConfigured) await refresh();
    return saved;
  }, [refresh]);
  const createVisit = useCallback(async (visit: Visit, photoFiles: File[] = []) => {
    const saved = await repositories().visits.create(visit, photoFiles);
    if (isBackendConfigured) await refresh();
    return saved;
  }, [refresh]);
  const addVerification = useCallback(async (visit: Visit, verification: Verification) => {
    await repositories().visits.addVerification(visit, verification);
    if (isBackendConfigured) await refresh();
  }, [refresh]);

  if (!isBackendConfigured) {
    return {
      farms: localFarms, visits: localVisits, aggregates: null as PublicAggregates | null,
      loaded: true, error: "", backend: false,
      createFarm, updateFarm, createVisit, addVerification, refresh,
    };
  }
  return {
    farms: remote?.farms ?? EMPTY_FARMS,
    visits: remote?.visits ?? EMPTY_VISITS,
    aggregates,
    loaded: remote !== null, error, backend: true,
    createFarm, updateFarm, createVisit, addVerification, refresh,
  };
}

/** Demo-mode working role (preview only; backend role comes from profiles). */
export function useWorkingRole() {
  const role = useStored<Role>("orycteswatch.role", "admin");
  const setRole = useCallback((r: Role) => write("orycteswatch.role", r), []);
  return { role, setRole };
}

export function useStoredLang() {
  const lang = useStored<string>("orycteswatch.lang", "en");
  const setLang = useCallback((l: string) => write("orycteswatch.lang", l), []);
  return { lang, setLang };
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);

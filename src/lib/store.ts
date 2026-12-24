"use client";
import { useCallback, useSyncExternalStore } from "react";
import type { Farm, Role, Visit } from "./types";

/**
 * Repository interfaces: the scaffold persists to browser localStorage.
 * TODO(production): implement ApiFarmRepository / ApiVisitRepository against
 * the PostGIS backend (db/schema.sql) with server-enforced roles; UI code
 * depends only on these interfaces, so the swap is contained here.
 */
export interface FarmRepository { list(): Farm[]; save(farms: Farm[]): void }
export interface VisitRepository { list(): Visit[]; save(visits: Visit[]): void }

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
  list: () => parse<Farm[]>(readRaw("orycteswatch.farms"), []),
  save: (farms) => write("orycteswatch.farms", farms),
};
export const localVisitRepository: VisitRepository = {
  list: () => parse<Visit[]>(readRaw("orycteswatch.visits"), []),
  save: (visits) => write("orycteswatch.visits", visits),
};

const EMPTY_FARMS: Farm[] = [];
const EMPTY_VISITS: Visit[] = [];

export function useFieldData() {
  const farms = useStored<Farm[]>("orycteswatch.farms", EMPTY_FARMS);
  const visits = useStored<Visit[]>("orycteswatch.visits", EMPTY_VISITS);
  const setFarms = useCallback((next: Farm[]) => localFarmRepository.save(next), []);
  const setVisits = useCallback((next: Visit[]) => localVisitRepository.save(next), []);
  return { farms, visits, setFarms, setVisits, loaded: true };
}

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

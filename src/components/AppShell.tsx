"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { DICT, LANGS, type Dict, type Lang } from "@/lib/i18n";
import { useStoredLang, useWorkingRole } from "@/lib/store";
import type { Role } from "@/lib/types";

interface Ctx { lang: Lang; t: Dict; role: Role; setRole: (r: Role) => void }
const AppCtx = createContext<Ctx>({ lang: "en", t: DICT.en, role: "admin", setRole: () => {} });
export const useApp = () => useContext(AppCtx);

const NAV: { href: string; key: keyof Dict }[] = [
  { href: "/", key: "dashboard" }, { href: "/map", key: "map" }, { href: "/farms", key: "farms" },
  { href: "/survey", key: "survey" }, { href: "/verification", key: "verification" },
  { href: "/literature", key: "literature" }, { href: "/risk", key: "risk" },
  { href: "/recommendations", key: "recommendations" }, { href: "/reports", key: "reports" },
  { href: "/team", key: "team" },
];
const ROLES: Role[] = ["admin", "researcher", "field_technician", "reviewer", "public"];

export default function AppShell({ children }: { children: ReactNode }) {
  const { lang: storedLang, setLang: storeLang } = useStoredLang();
  const lang: Lang = DICT[storedLang as Lang] ? (storedLang as Lang) : "en";
  const setLang = (l: Lang) => storeLang(l);
  const { role, setRole } = useWorkingRole();
  const pathname = usePathname();
  const t = DICT[lang];
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGS.find((l) => l.code === lang)?.dir ?? "ltr";
  }, [lang]);

  const nav = (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Main">
      {NAV.map((item) => (
        <Link key={item.href} href={item.href}
          className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${pathname === item.href ? "bg-emerald-800 text-white" : "text-emerald-50/90 hover:bg-white/10"}`}>
          {t[item.key]}
        </Link>
      ))}
    </nav>
  );

  return (
    <AppCtx.Provider value={{ lang, t, role, setRole }}>
      <div className="min-h-screen bg-[#f6f1e7] text-slate-900 lg:flex">
        <aside className="bg-[#0b2e2a] text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:gap-4 lg:p-4">
          <div className="flex items-center justify-between gap-3 p-4 lg:p-0">
            <div>
              <p className="text-lg font-bold leading-tight">OryctesWatch</p>
              <p className="text-xs text-emerald-100/80">{t.subtitle}</p>
            </div>
            <div className="flex gap-1" role="group" aria-label="Language">
              {LANGS.map((l) => (
                <button key={l.code} onClick={() => setLang(l.code)}
                  className={`rounded px-2 py-1 text-xs ${lang === l.code ? "bg-amber-200 text-slate-900" : "bg-white/10 text-white"}`}>{l.label}</button>
              ))}
            </div>
          </div>
          <div className="px-3 pb-3 lg:px-0">{nav}</div>
          <label className="mt-auto hidden px-1 text-xs text-emerald-100/80 lg:block">
            {t.workingRole}
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}
              className="mt-1 w-full rounded bg-white p-2 text-sm text-slate-900">
              {ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
            </select>
          </label>
        </aside>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </AppCtx.Provider>
  );
}

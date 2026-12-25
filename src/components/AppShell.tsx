"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { DICT, LANGS, type Dict, type Lang } from "@/lib/i18n";
import { useStoredLang, useWorkingRole } from "@/lib/store";
import { useSessionProfile } from "@/lib/auth";
import type { Role } from "@/lib/types";

interface Ctx {
  lang: Lang; t: Dict; role: Role; setRole: (r: Role) => void;
  /** true = Supabase backend + real login; false = local demo mode. */
  backend: boolean;
  userId: string | null; email: string | null; displayName: string;
  pendingRole: boolean; authLoading: boolean;
}
const AppCtx = createContext<Ctx>({
  lang: "en", t: DICT.en, role: "admin", setRole: () => {},
  backend: false, userId: null, email: null, displayName: "",
  pendingRole: false, authLoading: false,
});
export const useApp = () => useContext(AppCtx);

const NAV: { href: string; key: keyof Dict }[] = [
  { href: "/", key: "dashboard" }, { href: "/map", key: "map" }, { href: "/farms", key: "farms" },
  { href: "/survey", key: "survey" }, { href: "/verification", key: "verification" },
  { href: "/literature", key: "literature" }, { href: "/risk", key: "risk" },
  { href: "/recommendations", key: "recommendations" }, { href: "/reports", key: "reports" },
  { href: "/team", key: "team" },
];
const ROLES: Role[] = ["admin", "researcher", "field_technician", "reviewer", "public"];

export function roleLabel(t: Dict, role: Role): string {
  return {
    admin: t.roleAdmin, researcher: t.roleResearcher,
    field_technician: t.roleFieldTechnician, reviewer: t.roleReviewer,
    public: t.rolePublic,
  }[role];
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { lang: storedLang, setLang: storeLang } = useStoredLang();
  const lang: Lang = DICT[storedLang as Lang] ? (storedLang as Lang) : "en";
  const setLang = (l: Lang) => storeLang(l);
  const demo = useWorkingRole();
  const session = useSessionProfile();
  const router = useRouter();
  // Backend mode: role comes only from profiles.role (RLS-enforced).
  // Demo mode: the labelled switcher previews role-gated screens.
  const role: Role = session.backend ? session.role : demo.role;
  const pathname = usePathname();
  const t = DICT[lang];
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGS.find((l) => l.code === lang)?.dir ?? "ltr";
  }, [lang]);

  const signOut = async () => {
    await session.signOut();
    router.push("/");
    router.refresh();
  };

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

  const authBox = session.backend ? (
    <div className="px-3 pb-3 text-xs text-emerald-100/90 lg:px-1 lg:pb-0">
      {session.userId ? (
        <>
          <p>{t.signedInAs} <span className="font-semibold text-white">{session.displayName || session.email}</span>
            {" · "}{roleLabel(t, role)}</p>
          {session.pendingRole && <p className="mt-1 text-amber-200">{t.pendingRole}</p>}
          <button onClick={signOut}
            className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20">
            {t.logout}
          </button>
        </>
      ) : (
        <Link href="/login"
          className="inline-block rounded-lg bg-amber-200 px-3 py-1.5 text-sm font-semibold text-slate-900">
          {t.login}
        </Link>
      )}
    </div>
  ) : (
    <label className="block px-3 pb-3 text-xs text-emerald-100/80 lg:px-1 lg:pb-0">
      {t.workingRole}
      <select value={role} onChange={(e) => demo.setRole(e.target.value as Role)}
        className="mt-1 w-full max-w-xs rounded bg-white p-2 text-sm text-slate-900">
        {ROLES.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}
      </select>
    </label>
  );

  return (
    <AppCtx.Provider value={{
      lang, t, role, setRole: demo.setRole,
      backend: session.backend, userId: session.userId, email: session.email,
      displayName: session.displayName, pendingRole: session.pendingRole,
      authLoading: session.loading,
    }}>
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
          <div className="lg:mt-auto">{authBox}</div>
        </aside>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <p className={`mb-4 rounded-lg px-3 py-2 text-xs ${session.backend ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
            {session.backend ? t.backendMode : t.demoMode}
          </p>
          {children}
        </main>
      </div>
    </AppCtx.Provider>
  );
}

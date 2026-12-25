import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isBackendConfigured } from "./config";

/**
 * Server Supabase client bound to the request cookies (session refresh is
 * handled by src/proxy.ts). Returns null in local/demo mode so pages keep
 * building and rendering without any env vars.
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient | null> {
  if (!isBackendConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component render: cookie writes are not
          // allowed there; src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

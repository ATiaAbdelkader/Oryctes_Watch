"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isBackendConfigured } from "./config";

let client: SupabaseClient | null = null;

/** Browser Supabase client, or null in local/demo mode (no env vars). */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isBackendConfigured) return null;
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}

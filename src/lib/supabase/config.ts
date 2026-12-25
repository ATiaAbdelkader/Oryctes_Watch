/**
 * Backend switch. The app runs in clearly-labelled local/demo mode until
 * BOTH public Supabase variables are set (Vercel env vars, see
 * docs/SUPABASE-SETUP.md). Only the anon (publishable) key belongs here —
 * it is safe in the browser because Row Level Security enforces access.
 * The service_role key must NEVER be used in this app or any NEXT_PUBLIC_
 * variable: it bypasses RLS completely.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isBackendConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const PHOTO_BUCKET = "evidence-photos";

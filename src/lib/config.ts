// Public (browser-safe) configuration only. Secret keys are read in server files
// under src/lib/server and src/app/api — never import those from client components.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Publishable (anon) key: safe for the browser because RLS protects every user table.
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** When false the app runs in demo mode: data lives in this browser's localStorage. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

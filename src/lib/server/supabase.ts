import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/config";

/** Per-request client acting as the signed-in user (RLS applies). */
export async function getServerSupabase(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a context that cannot set cookies; proxy.ts refreshes the session.
        }
      },
    },
  });
}

/** Verified user id for the current request, or null. Uses getUser(), which checks the JWT with Supabase Auth. */
export async function getRequestUser() {
  const supabase = await getServerSupabase();
  if (!supabase) return { supabase: null, user: null };
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : data.user };
}

/**
 * Service-role client. Bypasses RLS — only for webhooks, cron and account deletion.
 * SUPABASE_SECRET_KEY must never be exposed with a NEXT_PUBLIC_ prefix.
 */
export function getAdminSupabase(): SupabaseClient | null {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Server-side access check: trial or paid subscription, decided by the database. */
export async function hasActiveAccess(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_active_access", { uid: userId });
  if (error) return false;
  return data === true;
}

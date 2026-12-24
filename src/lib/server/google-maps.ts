import "server-only";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { getRequestUser } from "@/lib/server/supabase";

// Google Maps Platform key: server-only, never sent to the browser.
// Docs: Places API (New) autocomplete, Maps Static API.
export function mapsKey(): string | null {
  return process.env.GOOGLE_MAPS_API_KEY || null;
}

// Place IDs are URL/filename-safe strings; Google allows storing them indefinitely.
export const PLACE_ID_RE = /^[A-Za-z0-9_-]{10,300}$/;

// Per-instance limiter; move to a shared store when scaling out.
const hits = new Map<string, number[]>();
function rateLimited(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > limit;
}

/**
 * Shared guard for the Maps proxy routes. Returns a response to send back when
 * the request must stop, or null when it may go on to Google.
 * - No key: 501, the UI falls back to plain text input.
 * - Supabase mode: a signed-in user is required.
 * - Demo mode (no auth): off unless ALLOW_DEMO_MAPS=true, so an open endpoint
 *   cannot spend the project's Google credit.
 */
export async function guardMapsRequest(req: Request, bucket: string, limit: number): Promise<NextResponse | null> {
  if (!mapsKey()) return NextResponse.json({ error: "Harita servisi yapılandırılmamış." }, { status: 501 });
  let rateKey = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (isSupabaseConfigured) {
    const { user } = await getRequestUser();
    if (!user) return NextResponse.json({ error: "Oturum açman gerekiyor." }, { status: 401 });
    rateKey = user.id;
  } else if (process.env.ALLOW_DEMO_MAPS !== "true") {
    return NextResponse.json({ error: "Harita servisi demo modunda kapalı." }, { status: 501 });
  }
  if (rateLimited(`${bucket}:${rateKey}`, limit)) {
    return NextResponse.json({ error: "Kısa sürede çok fazla istek. Biraz sonra tekrar dene." }, { status: 429 });
  }
  return null;
}

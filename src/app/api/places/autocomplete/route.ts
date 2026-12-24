import { NextResponse } from "next/server";
import { guardMapsRequest, mapsKey } from "@/lib/server/google-maps";

// Proxies Places API (New) Autocomplete so the key stays on the server.
// POST https://places.googleapis.com/v1/places:autocomplete
export interface PlaceSuggestion {
  placeId: string;
  main: string;
  secondary: string | null;
}

const TOKEN_RE = /^[A-Za-z0-9_-]{8,64}$/;

export async function POST(req: Request) {
  const blocked = await guardMapsRequest(req, "places", 60);
  if (blocked) return blocked;

  const body = (await req.json().catch(() => null)) as { input?: unknown; sessionToken?: unknown } | null;
  const input = typeof body?.input === "string" ? body.input.trim().slice(0, 120) : "";
  if (input.length < 3) return NextResponse.json({ suggestions: [] });
  const sessionToken = typeof body?.sessionToken === "string" && TOKEN_RE.test(body.sessionToken) ? body.sessionToken : undefined;

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": mapsKey()!,
        "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.text.text",
      },
      body: JSON.stringify({ input, languageCode: "tr", regionCode: "tr", sessionToken }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[places autocomplete] google error", res.status, detail.slice(0, 300));
      return NextResponse.json({ error: "Konum önerileri şu an alınamıyor." }, { status: 502 });
    }
    const data = (await res.json()) as {
      suggestions?: {
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
        };
      }[];
    };
    const suggestions: PlaceSuggestion[] = (data.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<typeof p> => !!p?.placeId)
      .map((p) => ({
        placeId: p.placeId!,
        main: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
        secondary: p.structuredFormat?.secondaryText?.text ?? null,
      }))
      .filter((s) => s.main)
      .slice(0, 5);
    return NextResponse.json({ suggestions });
  } catch (err) {
    console.error("[places autocomplete] request failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Konum önerileri şu an alınamıyor." }, { status: 502 });
  }
}

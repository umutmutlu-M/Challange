import { NextResponse } from "next/server";
import { PLACE_ID_RE, guardMapsRequest, mapsKey } from "@/lib/server/google-maps";

// Proxies a Maps Static API image for a stored place ID, so the key never
// reaches the browser and no coordinates need to be stored.
// GET https://maps.googleapis.com/maps/api/staticmap
export async function GET(req: Request) {
  const blocked = await guardMapsRequest(req, "staticmap", 30);
  if (blocked) return blocked;

  const place = new URL(req.url).searchParams.get("place") ?? "";
  if (!PLACE_ID_RE.test(place)) return NextResponse.json({ error: "Geçersiz konum." }, { status: 400 });

  const params = new URLSearchParams({
    center: `place_id:${place}`,
    zoom: "15",
    size: "640x280",
    scale: "2",
    markers: `color:0x2b3fc7|place_id:${place}`,
    language: "tr",
    region: "tr",
    key: mapsKey()!,
  });

  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/staticmap?${params}`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) {
      const detail = await res.text().catch(() => "");
      console.error("[static map] google error", res.status, detail.slice(0, 300));
      return NextResponse.json({ error: "Harita şu an yüklenemiyor." }, { status: 502 });
    }
    return new NextResponse(await res.arrayBuffer(), {
      headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600" },
    });
  } catch (err) {
    console.error("[static map] request failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Harita şu an yüklenemiyor." }, { status: 502 });
  }
}

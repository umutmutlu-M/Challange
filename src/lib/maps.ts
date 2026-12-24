import type { EventItem } from "@/lib/types";

// Maps URLs: open Google Maps without an API key.
// https://www.google.com/maps/search/?api=1&query=…&query_place_id=…
export function mapsSearchUrl(e: Pick<EventItem, "venue" | "city" | "place_id">): string | null {
  if (!e.place_id) return null;
  const query = [e.venue, e.city].filter(Boolean).join(", ") || "Etkinlik mekanı";
  const params = new URLSearchParams({ api: "1", query, query_place_id: e.place_id });
  return `https://www.google.com/maps/search/?${params}`;
}

export function staticMapSrc(placeId: string): string {
  return `/api/maps/static?${new URLSearchParams({ place: placeId })}`;
}

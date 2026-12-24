"use client";

import { ExternalLink } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { mapsSearchUrl, staticMapSrc } from "@/lib/maps";
import type { EventItem } from "@/lib/types";

/** Venue card: static map (server-proxied, from the place ID) + Google Maps link. */
export function EventMap({ e }: { e: Pick<EventItem, "venue" | "city" | "place_id"> }) {
  const [failed, setFailed] = useState(false);
  const href = mapsSearchUrl(e);
  if (!e.place_id || !href) return null;

  return (
    <div className="panel overflow-hidden">
      {!failed && (
        <Image
          src={staticMapSrc(e.place_id)}
          alt={`${e.venue ?? "Etkinlik mekanı"} haritası`}
          width={640}
          height={280}
          unoptimized
          className="block aspect-[640/280] w-full border-b border-line bg-sunk object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <div className="p-4">
        <h2 className="font-medium">Konum</h2>
        <p className="mt-1 text-ink-2">{[e.venue, e.city].filter(Boolean).join(", ") || "Mekan adı yok"}</p>
        {failed && <p className="mt-1 text-xs text-ink-3">Harita şu an yüklenemiyor.</p>}
        <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
          Google Maps&apos;te aç <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}

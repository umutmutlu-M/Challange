"use client";

import { Bookmark, BookmarkCheck, Globe2, MapPin } from "lucide-react";
import Link from "next/link";
import { eventTypeLabel } from "@/lib/constants";
import { dateParts, fmtTime, tzShort } from "@/lib/format";
import { MATCH_LEVEL_LABEL, type EventMatch } from "@/lib/matching";
import { useNow } from "@/lib/store/provider";
import type { EventItem } from "@/lib/types";

/** Programme-style date: the day is the first thing a reader needs. */
export function DateLeaf({ iso, tz, size = "md" }: { iso: string; tz: string; size?: "sm" | "md" }) {
  const p = dateParts(iso, tz);
  const sm = size === "sm";
  return (
    <div className={`flex shrink-0 flex-col self-start text-center leading-none ${sm ? "w-10" : "w-12 sm:w-16"}`} aria-hidden>
      <span className={`font-semibold text-brand ${sm ? "text-xs" : "text-sm"}`}>{p.month}</span>
      <span className={`font-display font-normal ${sm ? "text-[1.63rem]" : "text-[2.32rem] sm:text-[2.92rem]"} leading-[0.95]`}>{p.day}</span>
      <span className={`text-ink-3 ${sm ? "text-xs" : "mt-0.5 text-sm"}`}>{p.weekday}</span>
    </div>
  );
}

export function MatchChip({ match }: { match: EventMatch }) {
  const cls = match.level === "strong" ? "chip-ok" : match.level === "possible" ? "chip-brand" : "";
  return <span className={`chip ${cls}`}>{MATCH_LEVEL_LABEL[match.level]}</span>;
}

export const STALE_DAYS = 21;
export function isStale(e: EventItem) {
  return !e.last_verified_at || Date.now() - new Date(e.last_verified_at).getTime() > STALE_DAYS * 86_400_000;
}

export function priceText(e: EventItem) {
  if (e.price_label) return e.price_label;
  if (e.is_free === true) return "Ücretsiz";
  return "Ücret bilgisi yok";
}

export function placeText(e: EventItem) {
  if (e.is_online) return "Çevrim içi";
  return [e.city, e.venue].filter(Boolean).join(" · ") || "Konum bilgisi yok";
}

export function EventCard({
  event,
  match,
  saved,
  onToggleSave,
  compact = false,
  framed = false,
}: {
  event: EventItem;
  match?: EventMatch;
  saved: boolean;
  onToggleSave: () => void;
  compact?: boolean;
  /** Own panel (grid view); otherwise a row inside a shared list panel. */
  framed?: boolean;
}) {
  const now = useNow();
  const past = new Date(event.starts_at).getTime() < now;
  return (
    <article
      className={`relative flex gap-3 p-4 transition-colors has-[h3_a:focus-visible]:outline-[2.5px] has-[h3_a:focus-visible]:-outline-offset-2 has-[h3_a:focus-visible]:outline-brand sm:gap-5 sm:px-5 sm:py-5 ${
        framed ? "panel hover:border-line-strong" : "first:rounded-t-[var(--radius-panel)] last:rounded-b-[var(--radius-panel)] hover:bg-sunk"
      }`}
    >
      <DateLeaf iso={event.starts_at} tz={event.timezone} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          <span className="chip">{eventTypeLabel(event.event_type)}</span>
          {match && !past && <MatchChip match={match} />}
          {past && <span className="chip">Geçmiş etkinlik</span>}
        </div>
        <h3 className="text-[1.29rem] font-medium leading-[1.1]">
          <Link href={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-ink-2">
          <span>
            {fmtTime(event.starts_at, event.timezone)} <span className="text-ink-3">{tzShort(event.starts_at, event.timezone)}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            {event.is_online ? <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden /> : <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {placeText(event)}
          </span>
          <span>{priceText(event)}</span>
        </p>
        {match && !compact && (
          <p className="mt-2 text-sm text-ink">
            <span className="font-semibold">Neden uygun? </span>
            {match.summary}
          </p>
        )}
        {!compact && (
          <p className="mt-1.5 text-xs text-ink-3">
            Kaynak: {event.source_name}
            {isStale(event) && <span className="ml-2 font-semibold text-wait">Bilgi eski olabilir, kaynaktan kontrol et</span>}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onToggleSave}
        aria-pressed={saved}
        aria-label={saved ? `${event.title} kaydedildi, kayıttan çıkar` : `${event.title} etkinliğini kaydet`}
        className={`btn btn-icon relative z-10 self-start ${saved ? "btn-secondary border-brand text-brand" : "btn-ghost"}`}
      >
        {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
      </button>
    </article>
  );
}

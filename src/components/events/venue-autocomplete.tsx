"use client";

import { MapPin, X } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

interface Suggestion {
  placeId: string;
  main: string;
  secondary: string | null;
}

type Status = "ready" | "loading" | "off" | "error";

function newToken() {
  return crypto.randomUUID();
}

/**
 * Venue input with Google Places suggestions (via /api/places/autocomplete).
 * Typing stays free text; picking a suggestion also fills the hidden place_id.
 * When the service is not configured, it behaves as a plain text input.
 */
export function VenueAutocomplete({ id }: { id: string }) {
  const listId = useId();
  const [value, setValue] = useState("");
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState<Status>("ready");
  const [token, setToken] = useState(newToken);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  function query(text: string) {
    if (timer.current) clearTimeout(timer.current);
    if (status === "off" || text.trim().length < 3) {
      setItems([]);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(async () => {
      const mine = ++seq.current;
      setStatus("loading");
      try {
        const res = await fetch("/api/places/autocomplete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: text, sessionToken: token }),
        });
        if (mine !== seq.current) return;
        if (res.status === 501 || res.status === 401) {
          setStatus("off");
          setOpen(false);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { suggestions: Suggestion[] };
        setItems(data.suggestions);
        setActive(-1);
        setOpen(true);
        setStatus("ready");
      } catch {
        if (mine !== seq.current) return;
        setItems([]);
        setOpen(false);
        setStatus("error");
      }
    }, 300);
  }

  function pick(s: Suggestion) {
    setValue(s.main);
    setPlaceId(s.placeId);
    setOpen(false);
    setItems([]);
    setToken(newToken()); // a session ends once a place is chosen
  }

  function clearPick() {
    setPlaceId(null);
    setValue("");
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (!open || !items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }

  const showList = open && status !== "off";

  return (
    <div className="relative">
      <div className="relative">
        <input
          id={id}
          name="venue"
          className="input pr-9"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          value={value}
          placeholder={status === "off" ? undefined : "Mekan adı veya adres ara"}
          onChange={(e) => {
            setValue(e.target.value);
            setPlaceId(null); // edited text no longer matches the chosen place
            query(e.target.value);
          }}
          onKeyDown={onKey}
          onBlur={() => setOpen(false)}
          onFocus={() => items.length && setOpen(true)}
        />
        {placeId && (
          <button type="button" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-3 hover:text-ink" onClick={clearPick} aria-label="Seçilen konumu temizle">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <input type="hidden" name="place_id" value={placeId ?? ""} />

      {showList && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-[10px] border border-line-strong bg-surface shadow-lg">
          {items.length ? (
            <ul id={listId} role="listbox" aria-label="Konum önerileri">
              {items.map((s, i) => (
                <li
                  key={s.placeId}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`flex cursor-pointer items-start gap-2 px-3 py-2 text-sm ${i === active ? "bg-brand-wash" : "hover:bg-sunk"}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(s)}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" aria-hidden />
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{s.main}</span>
                    {s.secondary && <span className="block truncate text-ink-3">{s.secondary}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p id={listId} className="px-3 py-2 text-sm text-ink-3">Eşleşen konum yok. Mekanı elle yazabilirsin.</p>
          )}
          <p className="border-t border-line px-3 py-1.5 text-right text-xs text-ink-3">Google Maps</p>
        </div>
      )}

      <p className="field-hint" aria-live="polite">
        {status === "error"
          ? "Konum önerileri şu an alınamıyor. Mekanı elle yazabilirsin."
          : placeId
            ? "Konum seçildi; etkinlik sayfasında harita gösterilecek."
            : status === "off"
              ? null
              : "Öneri seçersen etkinlik sayfasında harita gösterilir."}
      </p>
    </div>
  );
}

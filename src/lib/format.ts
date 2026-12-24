// Date/time formatting is centralised here so another locale can be added later.

export const LOCALE = "tr-TR";

export function fmtDate(iso: string, tz?: string, opts: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric", timeZone: tz, ...opts }).format(new Date(iso));
}

export function fmtDateTime(iso: string, tz?: string) {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  }).format(new Date(iso));
}

export function fmtTime(iso: string, tz?: string) {
  return new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));
}

/** e.g. "GMT+3" for the event's own zone. */
export function tzShort(iso: string, tz: string) {
  const part = new Intl.DateTimeFormat(LOCALE, { timeZone: tz, timeZoneName: "short" })
    .formatToParts(new Date(iso))
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? tz;
}

export function dateParts(iso: string, tz?: string) {
  const d = new Date(iso);
  const get = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, { ...o, timeZone: tz }).format(d);
  return { day: get({ day: "numeric" }), month: get({ month: "short" }), weekday: get({ weekday: "short" }) };
}

export function relativeDay(iso: string, now = new Date()) {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOf(new Date(iso)) - startOf(now)) / 86_400_000);
  return new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" }).format(diff, "day");
}

export function daysUntil(iso: string, now = new Date()) {
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

/** Value for <input type="datetime-local"> in the browser's zone. */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string) {
  return new Date(v).toISOString();
}

export function addDays(base: Date, days: number, hour = 10) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase(LOCALE))
    .join("");
}

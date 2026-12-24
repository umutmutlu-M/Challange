import type { EventItem } from "./types";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** One-way calendar export (RFC 5545). Two-way sync is out of MVP scope. */
export function eventToIcs(e: EventItem, appUrl: string): string {
  const end = e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 2 * 3_600_000).toISOString();
  const location = e.is_online ? "Çevrim içi" : [e.venue, e.city, e.country].filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Networking Asistani//TR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.id}@networking-asistani`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(e.starts_at)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`,
    location ? `LOCATION:${esc(location)}` : "",
    `DESCRIPTION:${esc([e.description ?? "", e.registration_url ? `Kayıt: ${e.registration_url}` : "", `${appUrl}/events/${e.id}`].filter(Boolean).join("\n\n"))}`,
    e.registration_url ? `URL:${e.registration_url}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return lines.join("\r\n");
}

export function downloadText(filename: string, text: string, type = "text/calendar;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

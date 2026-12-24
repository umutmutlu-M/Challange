"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { VenueAutocomplete } from "@/components/events/venue-autocomplete";
import { Dialog, Field } from "@/components/ui";
import { EVENT_TYPES } from "@/lib/constants";
import { fromLocalInput } from "@/lib/format";
import { useAction, useApp } from "@/lib/store/provider";
import type { EventType } from "@/lib/types";

export function AddEventDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile } = useApp();
  const act = useAction();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [online, setOnline] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    const starts = String(f.get("starts_at") ?? "");
    const url = String(f.get("registration_url") ?? "").trim();
    const errs: Record<string, string> = {};
    if (title.length < 3) errs.title = "Etkinlik adını yaz (en az 3 karakter).";
    if (!starts) errs.starts_at = "Başlangıç tarihi ve saatini seç.";
    if (url && !/^https?:\/\//i.test(url)) errs.registration_url = "Bağlantı http:// veya https:// ile başlamalı.";
    if (!online && !String(f.get("city") ?? "").trim()) errs.city = "Şehri yaz veya “Çevrim içi” seç.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    const ev = await act(
      (s) =>
        s.createEvent({
          title,
          description: String(f.get("description") ?? "").trim() || null,
          event_type: f.get("event_type") as EventType,
          starts_at: fromLocalInput(starts),
          timezone: profile?.timezone ?? "Europe/Istanbul",
          city: String(f.get("city") ?? "").trim() || null,
          venue: String(f.get("venue") ?? "").trim() || null,
          place_id: String(f.get("place_id") ?? "").trim() || null,
          is_online: online,
          registration_url: url || null,
          price_label: String(f.get("price_label") ?? "").trim() || null,
          topics: String(f.get("topics") ?? "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 8),
        }),
      "Etkinlik eklendi. Yalnız sen görebilirsin.",
    );
    setBusy(false);
    if (ev) {
      await act((s) => s.saveEvent(ev.id, "going"));
      onClose();
      router.push(`/events/${ev.id}`);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Etkinlik ekle" description="Katalogda olmayan bir etkinliği kendi listene ekle. Eklediğin etkinlikleri yalnız sen görürsün.">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Etkinlik adı" htmlFor="ev-title" error={errors.title}>
          <input id="ev-title" name="title" className="input" aria-invalid={!!errors.title} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Başlangıç" htmlFor="ev-start" error={errors.starts_at} hint={`Saat dilimi: ${profile?.timezone ?? "Europe/Istanbul"}`}>
            <input id="ev-start" name="starts_at" type="datetime-local" className="input" aria-invalid={!!errors.starts_at} required />
          </Field>
          <Field label="Tür" htmlFor="ev-type">
            <select id="ev-type" name="event_type" className="input" defaultValue="meetup">
              {EVENT_TYPES.map((t) => (
                <option key={t.key} value={t.key}>{t.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
          Çevrim içi etkinlik
        </label>
        {!online && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Şehir" htmlFor="ev-city" error={errors.city}>
              <input id="ev-city" name="city" className="input" defaultValue={profile?.city ?? ""} aria-invalid={!!errors.city} />
            </Field>
            <Field label="Mekan" htmlFor="ev-venue" optional>
              <VenueAutocomplete id="ev-venue" />
            </Field>
          </div>
        )}
        <Field label="Kayıt / kaynak bağlantısı" htmlFor="ev-url" optional error={errors.registration_url}>
          <input id="ev-url" name="registration_url" type="url" inputMode="url" className="input" placeholder="https://" aria-invalid={!!errors.registration_url} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ücret" htmlFor="ev-price" optional hint="ör. Ücretsiz, 300 TL">
            <input id="ev-price" name="price_label" className="input" />
          </Field>
          <Field label="Konular" htmlFor="ev-topics" optional hint="Virgülle ayır">
            <input id="ev-topics" name="topics" className="input" placeholder="SaaS, Yatırım" />
          </Field>
        </div>
        <Field label="Açıklama" htmlFor="ev-desc" optional>
          <textarea id="ev-desc" name="description" className="input" rows={3} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Ekleniyor…" : "Etkinliği ekle"}</button>
        </div>
      </form>
    </Dialog>
  );
}

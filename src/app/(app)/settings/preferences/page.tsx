"use client";

import { useState } from "react";
import { ErrorState, Field, ListSkeleton } from "@/components/ui";
import { CITIES, EVENT_TYPES, INDUSTRIES, TIMEZONES } from "@/lib/constants";
import { useApp, useData } from "@/lib/store/provider";
import type { EventType, NotificationPreferences, Profile } from "@/lib/types";

type Prefs = Omit<NotificationPreferences, "user_id">;

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-ink-3">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-line-strong transition-colors peer-checked:bg-brand peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[transform,background-color] peer-checked:translate-x-5 peer-checked:bg-on-brand" />
      </span>
    </label>
  );
}

export default function PreferencesPage() {
  const { profile } = useApp();
  const prefs = useData((s) => s.getNotificationPrefs());
  if (prefs.error) return <ErrorState message={prefs.error} onRetry={prefs.reload} />;
  if (!profile || !prefs.data) return <ListSkeleton rows={3} height={160} />;
  return <PreferencesForm profile={profile} prefs={prefs.data} />;
}

function PreferencesForm({ profile, prefs }: { profile: Profile; prefs: NotificationPreferences }) {
  const { store, reloadProfile, toast, refresh } = useApp();
  const [p, setP] = useState<Partial<Profile>>(profile);
  const [n, setN] = useState<Prefs>(prefs);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  const setProfile = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setP((d) => ({ ...d, [k]: v }));
    setState("idle");
  };
  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setN((d) => ({ ...d, [k]: v }));
    setState("idle");
  };

  async function save() {
    setState("saving");
    try {
      await store.updateProfile({
        city: p.city?.trim() || null,
        industry: p.industry || null,
        timezone: p.timezone,
        include_online: p.include_online,
        event_types: p.event_types,
        event_frequency: p.event_frequency ?? null,
        ai_notes_consent: p.ai_notes_consent,
      });
      await store.updateNotificationPrefs({
        event_reminders: n.event_reminders,
        follow_up_reminders: n.follow_up_reminders,
        product_updates: n.product_updates,
        email_opt_in: n.email_opt_in,
      });
      await reloadProfile();
      refresh();
      setState("saved");
    } catch (e) {
      setState("idle");
      toast(e instanceof Error ? e.message : "Kaydedilemedi.", "error");
    }
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-[1.98rem] font-normal sm:text-[2.41rem]">Tercihler</h1>

      <section className="panel grid gap-5 p-5 sm:p-6" aria-labelledby="pr-disc">
        <h2 id="pr-disc" className="text-[1.2rem] font-medium">Etkinlik önerileri</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Şehir" htmlFor="pr-city">
            <input id="pr-city" className="input" list="pr-cities" value={p.city ?? ""} onChange={(e) => setProfile("city", e.target.value)} />
            <datalist id="pr-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Sektör" htmlFor="pr-industry">
            <select id="pr-industry" className="input" value={p.industry ?? ""} onChange={(e) => setProfile("industry", e.target.value || null)}>
              <option value="">Seç</option>
              {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
            </select>
          </Field>
          <Field label="Dil" htmlFor="pr-lang" hint="İngilizce yakında eklenecek.">
            <select id="pr-lang" className="input" value="tr" disabled>
              <option value="tr">Türkçe</option>
            </select>
          </Field>
          <Field label="Saat dilimi" htmlFor="pr-tz" hint="Etkinlik ve hatırlatma saatleri bu dilime göre gösterilir.">
            <select id="pr-tz" className="input" value={p.timezone} onChange={(e) => setProfile("timezone", e.target.value)}>
              {Array.from(new Set([p.timezone ?? "Europe/Istanbul", ...TIMEZONES])).map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Etkinlik sıklığı" htmlFor="pr-freq">
            <select id="pr-freq" className="input" value={p.event_frequency ?? ""} onChange={(e) => setProfile("event_frequency", (e.target.value || null) as Profile["event_frequency"])}>
              <option value="">Fark etmez</option>
              <option value="weekly">Haftada bir</option>
              <option value="biweekly">İki haftada bir</option>
              <option value="monthly">Ayda bir</option>
            </select>
          </Field>
        </div>
        <fieldset>
          <legend className="field-label">Etkinlik türleri</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {EVENT_TYPES.map((t) => (
              <label key={t.key} className="toggle-chip">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={(p.event_types ?? []).includes(t.key)}
                  onChange={() => setProfile("event_types", (p.event_types ?? []).includes(t.key) ? (p.event_types ?? []).filter((x) => x !== t.key) : [...(p.event_types ?? []), t.key as EventType])}
                />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="divide-y divide-line">
          <Toggle id="pr-online" label="Çevrim içi etkinlikleri öner" checked={p.include_online ?? true} onChange={(v) => setProfile("include_online", v)} />
        </div>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="pr-notif">
        <h2 id="pr-notif" className="text-[1.2rem] font-medium">Bildirimler</h2>
        <p className="text-sm text-ink-2">Uygulama içi bildirimler açıkken üst çubuktaki zil simgesinde görünür.</p>
        <div className="mt-2 divide-y divide-line">
          <Toggle id="pr-ev" label="Etkinlik hatırlatmaları" hint="Kaydettiğin etkinlikten bir gün önce" checked={n.event_reminders} onChange={(v) => setPref("event_reminders", v)} />
          <Toggle id="pr-fu" label="Takip zamanı" hint="Planladığın takip tarihi geldiğinde" checked={n.follow_up_reminders} onChange={(v) => setPref("follow_up_reminders", v)} />
          <Toggle id="pr-prod" label="Ürün güncellemeleri" hint="Yeni özellikler hakkında ara sıra" checked={n.product_updates} onChange={(v) => setPref("product_updates", v)} />
          <Toggle
            id="pr-email"
            label="Hatırlatmaları e-postayla da gönder"
            hint={n.email_opt_in && n.email_opt_in_at ? `İzin verildi: ${new Date(n.email_opt_in_at).toLocaleDateString("tr-TR")}. Her e-postada çıkış bağlantısı bulunur.` : "Açık iznin olmadan e-posta gönderilmez."}
            checked={n.email_opt_in}
            onChange={(v) => setPref("email_opt_in", v)}
          />
        </div>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="pr-ai">
        <h2 id="pr-ai" className="text-[1.2rem] font-medium">Yapay zekâ ve gizlilik</h2>
        <p className="text-sm text-ink-2">
          Mesaj taslakları için yapay zekâ sağlayıcısına yalnız kişinin adı, rolü, şirketi, etkinlik adı ve senin amacın gönderilir. Özel notların varsayılan olarak gönderilmez.
        </p>
        <div className="mt-2 divide-y divide-line">
          <Toggle
            id="pr-ai-notes"
            label="Özel notlarımı taslaklarda kullanmaya izin ver"
            hint="Açıksa, taslak oluştururken her seferinde ayrıca onay kutusunu işaretlediğinde son 3 notun gönderilir."
            checked={p.ai_notes_consent ?? false}
            onChange={(v) => setProfile("ai_notes_consent", v)}
          />
        </div>
      </section>

      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-[var(--radius-panel)] border border-line bg-surface/95 p-3 backdrop-blur lg:bottom-4">
        <span role="status" className="text-sm text-ink-3">{state === "saved" ? "Tercihler kaydedildi." : state === "saving" ? "Kaydediliyor…" : ""}</span>
        <button className="btn btn-primary" onClick={save} disabled={state === "saving"}>Tercihleri kaydet</button>
      </div>
    </div>
  );
}

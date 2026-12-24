"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, Logo } from "@/components/ui";
import { CITIES, EVENT_TYPES, GOALS, INDUSTRIES, TIMEZONES } from "@/lib/constants";
import { useApp } from "@/lib/store/provider";
import type { EventType, GoalKey, Profile } from "@/lib/types";

const STEPS = ["Seni tanıyalım", "Nerede networking yapıyorsun?", "Ne arıyorsun?", "İlgi alanları ve ritim"];
const INTEREST_SUGGESTIONS = ["SaaS", "Yapay zekâ", "Fintech", "B2B satış", "Yatırım", "E-ticaret", "Growth", "Ürün", "İşe alım", "Sağlık teknolojisi", "Mentor", "Kurumsal inovasyon"];

export default function OnboardingPage() {
  const { status, profile } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed_out") router.replace("/auth/sign-in?next=/onboarding");
  }, [status, router]);

  if (!profile) return <div className="mx-auto mt-24 max-w-xl px-4"><div className="skeleton h-96" /></div>;
  return <Onboarding profile={profile} />;
}

function Onboarding({ profile }: { profile: Profile }) {
  const { store, reloadProfile, toast } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Partial<Profile>>(() => ({
    ...profile,
    timezone: profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    country: profile.country ?? "Türkiye",
  }));
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [interestInput, setInterestInput] = useState("");

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggle = <T,>(list: T[] | undefined, v: T) => (list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v];

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (step === 0 && !draft.display_name?.trim()) e.display_name = "Görünen adını yaz.";
    if (step === 1 && !draft.city?.trim() && !draft.include_online) e.city = "Bir şehir yaz ya da çevrim içi etkinlikleri seç.";
    if (step === 2 && !(draft.networking_goals ?? []).length) e.goals = "En az bir hedef seç.";
    if (step === 2 && (draft.networking_goals ?? []).includes("custom") && !draft.goal_note?.trim()) e.goal_note = "Özel hedefini kısaca yaz.";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function persist(final: boolean) {
    setBusy(true);
    try {
      await store.updateProfile({
        display_name: draft.display_name?.trim() ?? "",
        job_title: draft.job_title?.trim() || null,
        company: draft.company?.trim() || null,
        industry: draft.industry || null,
        city: draft.city?.trim() || null,
        country: draft.country?.trim() || null,
        timezone: draft.timezone ?? "Europe/Istanbul",
        include_online: draft.include_online ?? true,
        networking_goals: draft.networking_goals ?? [],
        goal_note: draft.goal_note?.trim() || null,
        interests: draft.interests ?? [],
        event_types: draft.event_types ?? [],
        event_frequency: draft.event_frequency ?? null,
        ...(final ? { onboarded_at: new Date().toISOString() } : {}),
      });
      if (final) await store.updateNotificationPrefs({ email_opt_in: emailOptIn });
      setBusy(false);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Kaydedilemedi.", "error");
      setBusy(false);
      return false;
    }
  }

  async function next() {
    if (!validate()) return;
    if (step < STEPS.length - 1) {
      if (await persist(false)) setStep(step + 1);
      return;
    }
    if (await persist(true)) {
      setDone(true);
      await reloadProfile();
      setTimeout(() => router.replace("/dashboard"), 1400);
    }
  }

  function addInterest(v: string) {
    const t = v.trim();
    if (!t || (draft.interests ?? []).some((x) => x.toLocaleLowerCase("tr") === t.toLocaleLowerCase("tr"))) return;
    set("interests", [...(draft.interests ?? []), t].slice(0, 15));
  }

  if (done) {
    return (
      <div className="mx-auto mt-28 max-w-md px-5 text-center" role="status">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok-wash text-ok">
          <Check className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-4 text-[2.24rem] font-normal">Hazırsın, {draft.display_name?.split(" ")[0]}</h1>
        <p className="mt-2 text-ink-2">Hedeflerine ve şehrine göre etkinlik önerilerini hazırlıyoruz…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <Logo />
      <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Kurulum adımları">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`} />
            <span className={`mt-2 hidden text-xs font-semibold sm:block ${i === step ? "text-ink" : "text-ink-3"}`}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm font-semibold text-ink-3">Adım {step + 1} / {STEPS.length}</p>
      <h1 className="mt-1 text-[2.24rem] font-normal">{STEPS[step]}</h1>

      <div className="panel mt-6 grid gap-5 p-5 sm:p-6">
        {step === 0 && (
          <>
            <p className="text-sm text-ink-2">Mesaj taslaklarında kendini doğru tanıtabilmemiz ve sana uygun kişileri önerebilmemiz için.</p>
            <Field label="Görünen ad" htmlFor="ob-name" error={errors.display_name}>
              <input id="ob-name" className="input" value={draft.display_name ?? ""} onChange={(e) => set("display_name", e.target.value)} maxLength={80} aria-invalid={!!errors.display_name} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Rol / ünvan" htmlFor="ob-title" optional hint="ör. Kurucu, Satış Direktörü">
                <input id="ob-title" className="input" value={draft.job_title ?? ""} onChange={(e) => set("job_title", e.target.value)} maxLength={120} />
              </Field>
              <Field label="Şirket" htmlFor="ob-company" optional>
                <input id="ob-company" className="input" value={draft.company ?? ""} onChange={(e) => set("company", e.target.value)} maxLength={120} />
              </Field>
            </div>
            <Field label="Sektör" htmlFor="ob-industry" optional hint="Sektörünün konuşulduğu etkinlikleri öne çıkarırız.">
              <select id="ob-industry" className="input" value={draft.industry ?? ""} onChange={(e) => set("industry", e.target.value || null)}>
                <option value="">Seç</option>
                {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
              </select>
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <p className="text-sm text-ink-2">Yakınındaki etkinlikleri göstermek ve saatleri doğru saat diliminde yazmak için.</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Şehir" htmlFor="ob-city" error={errors.city}>
                <input id="ob-city" className="input" list="ob-cities" value={draft.city ?? ""} onChange={(e) => set("city", e.target.value)} aria-invalid={!!errors.city} />
                <datalist id="ob-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Ülke" htmlFor="ob-country" optional>
                <input id="ob-country" className="input" value={draft.country ?? ""} onChange={(e) => set("country", e.target.value)} />
              </Field>
            </div>
            <Field label="Saat dilimi" htmlFor="ob-tz">
              <select id="ob-tz" className="input" value={draft.timezone} onChange={(e) => set("timezone", e.target.value)}>
                {Array.from(new Set([draft.timezone ?? "Europe/Istanbul", ...TIMEZONES])).map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-brand)]" checked={draft.include_online ?? true} onChange={(e) => set("include_online", e.target.checked)} />
              <span>
                Çevrim içi etkinlikleri de göster
                <span className="block text-ink-3">Webinar ve uzaktan buluşmalar önerilere eklenir.</span>
              </span>
            </label>
          </>
        )}

        {step === 2 && (
          <>
            <fieldset>
              <legend className="field-label">Networking hedeflerin</legend>
              <p className="field-hint mb-3 mt-0">Birden fazla seçebilirsin. Önerilerdeki “neden uygun?” açıklamaları bu seçimlere dayanır.</p>
              <div className="flex flex-wrap gap-2">
                {GOALS.map((g) => (
                  <label key={g.key} className="toggle-chip">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={(draft.networking_goals ?? []).includes(g.key)}
                      onChange={() => set("networking_goals", toggle<GoalKey>(draft.networking_goals, g.key))}
                    />
                    {g.label}
                  </label>
                ))}
              </div>
              {errors.goals && <p className="field-error">{errors.goals}</p>}
            </fieldset>
            <Field
              label="Biraz daha anlat"
              htmlFor="ob-goal-note"
              optional={!(draft.networking_goals ?? []).includes("custom")}
              hint="ör. “İstanbul’daki lojistik şirketlerinde operasyon direktörleriyle tanışmak istiyorum.”"
              error={errors.goal_note}
            >
              <textarea id="ob-goal-note" className="input" rows={3} maxLength={500} value={draft.goal_note ?? ""} onChange={(e) => set("goal_note", e.target.value)} aria-invalid={!!errors.goal_note} />
            </Field>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <label className="field-label" htmlFor="ob-interest">Konular ve anahtar kelimeler <span className="font-normal text-ink-3">(isteğe bağlı)</span></label>
              <div className="flex gap-2">
                <input
                  id="ob-interest"
                  className="input"
                  value={interestInput}
                  onChange={(e) => setInterestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addInterest(interestInput);
                      setInterestInput("");
                    }
                  }}
                  placeholder="Yaz ve Enter’a bas"
                />
                <button type="button" className="btn btn-secondary" onClick={() => { addInterest(interestInput); setInterestInput(""); }}>Ekle</button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from(new Set([...(draft.interests ?? []), ...INTEREST_SUGGESTIONS])).map((t) => {
                  const on = (draft.interests ?? []).includes(t);
                  return (
                    <button key={t} type="button" aria-pressed={on} className="toggle-chip" onClick={() => set("interests", toggle(draft.interests, t))}>
                      {on && <Check className="h-3.5 w-3.5" aria-hidden />} {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <fieldset>
              <legend className="field-label">Tercih ettiğin etkinlik türleri <span className="font-normal text-ink-3">(isteğe bağlı)</span></legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {EVENT_TYPES.map((t) => (
                  <label key={t.key} className="toggle-chip">
                    <input type="checkbox" className="sr-only" checked={(draft.event_types ?? []).includes(t.key)} onChange={() => set("event_types", toggle<EventType>(draft.event_types, t.key))} />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Ne sıklıkla etkinliğe gitmek istersin?" htmlFor="ob-freq" optional>
              <select id="ob-freq" className="input" value={draft.event_frequency ?? ""} onChange={(e) => set("event_frequency", (e.target.value || null) as Profile["event_frequency"])}>
                <option value="">Fark etmez</option>
                <option value="weekly">Haftada bir</option>
                <option value="biweekly">İki haftada bir</option>
                <option value="monthly">Ayda bir</option>
              </select>
            </Field>
            <fieldset className="rounded-[var(--radius-control)] border border-line p-3">
              <legend className="px-1 text-sm font-semibold">Hatırlatmalar</legend>
              <p className="text-sm text-ink-2">Takip ve etkinlik hatırlatmaları uygulama içinde her zaman görünür.</p>
              <label className="mt-2 flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-brand)]" checked={emailOptIn} onChange={(e) => setEmailOptIn(e.target.checked)} />
                <span>
                  Hatırlatmaları e-postayla da almak istiyorum
                  <span className="block text-ink-3">İstediğin zaman Tercihler’den kapatabilirsin.</span>
                </span>
              </label>
            </fieldset>
            <p className="text-sm text-ink-2">Bitirdiğinde bu bilgilere göre sana özel etkinlik önerileri hazırlanır. Hepsini sonradan Profil ve Tercihler’den değiştirebilirsin.</p>
          </>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <button className="btn btn-ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || busy}>
          Geri
        </button>
        <div className="flex gap-2">
          {step === 3 && (
            <button className="btn btn-ghost" onClick={next} disabled={busy}>Bu adımı atla</button>
          )}
          <button className="btn btn-primary" onClick={next} disabled={busy}>
            {busy ? "Kaydediliyor…" : step === STEPS.length - 1 ? "Kurulumu bitir" : "Devam"}
          </button>
        </div>
      </div>
    </div>
  );
}

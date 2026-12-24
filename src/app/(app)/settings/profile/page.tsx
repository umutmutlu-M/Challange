"use client";

import { BadgeCheck, Camera, Download, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Avatar, Field } from "@/components/ui";
import { CITIES, GOALS, INDUSTRIES, TIMEZONES } from "@/lib/constants";
import { resizeToJpeg } from "@/lib/image";
import { downloadText } from "@/lib/ics";
import { useApp } from "@/lib/store/provider";
import type { GoalKey, Profile } from "@/lib/types";

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

export default function ProfileSettingsPage() {
  const { profile } = useApp();
  if (!profile) return <div className="skeleton h-96" />;
  return <ProfileForm profile={profile} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { store, reloadProfile, toast, refresh } = useApp();
  const [draft, setDraft] = useState<Profile>(profile);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [interests, setInterests] = useState(profile.interests.join(", "));
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setState("idle");
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!draft.display_name.trim()) errs.display_name = "Görünen ad boş olamaz.";
    const username = draft.username?.trim().toLowerCase() || null;
    if (username && !USERNAME_RE.test(username)) errs.username = "3–30 karakter; yalnız küçük harf, rakam ve alt çizgi.";
    if (!draft.networking_goals.length) errs.goals = "En az bir hedef seç.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setState("saving");
    try {
      await store.updateProfile({
        display_name: draft.display_name.trim(),
        username,
        job_title: draft.job_title?.trim() || null,
        company: draft.company?.trim() || null,
        industry: draft.industry || null,
        city: draft.city?.trim() || null,
        country: draft.country?.trim() || null,
        timezone: draft.timezone,
        bio: draft.bio?.trim() || null,
        networking_goals: draft.networking_goals,
        goal_note: draft.goal_note?.trim() || null,
        interests: interests.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 15),
      });
      await reloadProfile();
      refresh();
      setState("saved");
    } catch (err) {
      setState("idle");
      const msg = err instanceof Error ? err.message : "Kaydedilemedi.";
      if (/kullanıcı adı|username|kullanılıyor/i.test(msg)) setErrors({ username: "Bu kullanıcı adı alınmış." });
      else toast(msg, "error");
    }
  }

  async function onAvatar(file: File | undefined) {
    if (!file) return;
    try {
      const { blob, dataUrl } = await resizeToJpeg(file);
      const url = await store.uploadAvatar(blob, dataUrl);
      await store.updateProfile({ avatar_url: url });
      await reloadProfile();
      set("avatar_url", url);
      toast("Profil fotoğrafı güncellendi.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Fotoğraf yüklenemedi.", "error");
    }
  }

  async function removeAvatar() {
    await store.updateProfile({ avatar_url: null });
    await reloadProfile();
    set("avatar_url", null);
  }

  return (
    <div className="grid gap-6">
      <h1 className="text-[1.98rem] font-normal sm:text-[2.41rem]">Profil</h1>
      <form onSubmit={save} className="grid gap-6" noValidate>
        <section className="panel grid gap-5 p-5 sm:p-6" aria-labelledby="ps-about">
          <h2 id="ps-about" className="text-[1.2rem] font-medium">Hakkında</h2>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={draft.display_name} src={draft.avatar_url} size={72} />
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="ps-avatar" onChange={(e) => onAvatar(e.target.files?.[0])} />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <Camera className="h-4 w-4" aria-hidden /> Fotoğraf yükle
              </button>
              {draft.avatar_url && <button type="button" className="btn btn-ghost btn-sm" onClick={removeAvatar}>Kaldır</button>}
            </div>
            <p className="w-full text-xs text-ink-3">Fotoğraf yoksa baş harflerin gösterilir. Görsel 256 px’e küçültülür.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Görünen ad" htmlFor="ps-name" hint="“Merhaba, [Ad]” ve mesaj taslaklarında kullanılır." error={errors.display_name}>
              <input id="ps-name" className="input" value={draft.display_name} onChange={(e) => set("display_name", e.target.value)} maxLength={80} aria-invalid={!!errors.display_name} />
            </Field>
            <Field label="Kullanıcı adı" htmlFor="ps-username" optional hint="Benzersiz hesap tanımlayıcın. Şimdilik başka kimseye gösterilmez." error={errors.username}>
              <input id="ps-username" className="input" value={draft.username ?? ""} onChange={(e) => set("username", e.target.value.toLowerCase())} autoComplete="username" aria-invalid={!!errors.username} />
            </Field>
            <Field label="Rol / ünvan" htmlFor="ps-title" optional>
              <input id="ps-title" className="input" value={draft.job_title ?? ""} onChange={(e) => set("job_title", e.target.value)} />
            </Field>
            <Field label="Şirket" htmlFor="ps-company" optional>
              <input id="ps-company" className="input" value={draft.company ?? ""} onChange={(e) => set("company", e.target.value)} />
            </Field>
            <Field label="Sektör" htmlFor="ps-industry" optional>
              <select id="ps-industry" className="input" value={draft.industry ?? ""} onChange={(e) => set("industry", e.target.value || null)}>
                <option value="">Seç</option>
                {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
              </select>
            </Field>
            <Field label="Şehir" htmlFor="ps-city" optional>
              <input id="ps-city" className="input" list="ps-cities" value={draft.city ?? ""} onChange={(e) => set("city", e.target.value)} />
              <datalist id="ps-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Ülke" htmlFor="ps-country" optional>
              <input id="ps-country" className="input" value={draft.country ?? ""} onChange={(e) => set("country", e.target.value)} />
            </Field>
            <Field label="Saat dilimi" htmlFor="ps-tz">
              <select id="ps-tz" className="input" value={draft.timezone} onChange={(e) => set("timezone", e.target.value)}>
                {Array.from(new Set([draft.timezone, ...TIMEZONES])).map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Kısa tanıtım" htmlFor="ps-bio" optional hint={`${(draft.bio ?? "").length}/500`}>
            <textarea id="ps-bio" className="input" rows={3} maxLength={500} value={draft.bio ?? ""} onChange={(e) => set("bio", e.target.value)} />
          </Field>
        </section>

        <section id="hedefler" className="panel grid scroll-mt-20 gap-5 p-5 sm:p-6" aria-labelledby="ps-goals">
          <h2 id="ps-goals" className="text-[1.2rem] font-medium">Networking hedefleri ve ilgi alanları</h2>
          <fieldset>
            <legend className="field-label">Hedefler</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {GOALS.map((g) => (
                <label key={g.key} className="toggle-chip">
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={draft.networking_goals.includes(g.key)}
                    onChange={() =>
                      set("networking_goals", draft.networking_goals.includes(g.key) ? draft.networking_goals.filter((x) => x !== g.key) : [...draft.networking_goals, g.key as GoalKey])
                    }
                  />
                  {g.label}
                </label>
              ))}
            </div>
            {errors.goals && <p className="field-error">{errors.goals}</p>}
          </fieldset>
          <Field label="Hedef açıklaması" htmlFor="ps-goal-note" optional>
            <textarea id="ps-goal-note" className="input" rows={2} maxLength={500} value={draft.goal_note ?? ""} onChange={(e) => set("goal_note", e.target.value)} />
          </Field>
          <Field label="İlgi alanları" htmlFor="ps-interests" optional hint="Virgülle ayır">
            <input id="ps-interests" className="input" value={interests} onChange={(e) => { setInterests(e.target.value); setState("idle"); }} />
          </Field>
        </section>

        <section className="panel grid gap-4 p-5 sm:p-6" aria-labelledby="ps-account">
          <h2 id="ps-account" className="text-[1.2rem] font-medium">Hesap</h2>
          <div>
            <p className="field-label">Hesap e-postası</p>
            <p className="flex items-center gap-2">
              {profile.email}
              {profile.email_verified ? (
                <span className="chip chip-ok"><BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Doğrulandı</span>
              ) : (
                <span className="chip chip-wait">Doğrulanmadı</span>
              )}
            </p>
            <p className="field-hint">Giriş ve hatırlatmalar için kullanılır; görünen adından ayrıdır.</p>
          </div>
          <fieldset>
            <legend className="field-label">Profil görünürlüğü</legend>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="visibility" checked readOnly className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
              <span>Özel <span className="block text-ink-3">Profilin yalnız sana görünür. Topluluk profili ileride açılırsa ayrıca etkinleştirmen gerekir.</span></span>
            </label>
          </fieldset>
        </section>

        <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-[var(--radius-panel)] border border-line bg-surface/95 p-3 backdrop-blur lg:bottom-4">
          <span role="status" className="text-sm text-ink-3">
            {state === "saved" ? "Değişiklikler kaydedildi." : state === "saving" ? "Kaydediliyor…" : ""}
          </span>
          <button className="btn btn-primary" disabled={state === "saving"}>Profili kaydet</button>
        </div>
      </form>
      <DataControls />
    </div>
  );
}

function DataControls() {
  const { store, toast } = useApp();
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function exportAll() {
    try {
      const data = await store.exportData();
      downloadText(`networking-asistani-verilerim-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Veriler indirilemedi.", "error");
    }
  }

  async function del() {
    setBusy(true);
    try {
      await store.deleteAccount();
      router.replace("/?hesap=silindi");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Hesap silinemedi.", "error");
      setBusy(false);
    }
  }

  return (
    <section className="panel grid gap-4 p-5 sm:p-6" aria-labelledby="ps-data">
      <h2 id="ps-data" className="text-[1.2rem] font-medium">Verilerin</h2>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[48ch] text-sm text-ink-2">Profilin, kişilerin, notların, takiplerin ve taslaklarının bir kopyasını JSON olarak indir.</p>
        <button className="btn btn-secondary" onClick={exportAll}>
          <Download className="h-4 w-4" aria-hidden /> Verilerimi indir
        </button>
      </div>
      <div className="border-t border-line pt-4">
        {!open ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-[48ch] text-sm text-ink-2">Hesabını ve tüm kişisel verilerini kalıcı olarak sil. Aktif bir aboneliğin varsa iptal edilir.</p>
            <button className="btn btn-danger" onClick={() => setOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden /> Hesabı sil
            </button>
          </div>
        ) : (
          <div className="grid gap-3 rounded-[var(--radius-control)] border border-alert/30 bg-alert-wash p-4">
            <p className="font-semibold text-alert">Bu işlem geri alınamaz.</p>
            <p className="text-sm">Profilin, kişilerin, özel notların, takiplerin, taslakların ve eklediğin etkinlikler silinir. Onaylamak için kutuya <strong>SİL</strong> yaz.</p>
            <label htmlFor="del-confirm" className="sr-only">Onay</label>
            <input id="del-confirm" className="input max-w-xs" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            <div className="flex gap-2">
              <button className="btn btn-danger" disabled={confirm.trim().toLocaleUpperCase("tr-TR") !== "SİL" || busy} onClick={del}>
                {busy ? "Siliniyor…" : "Hesabımı kalıcı olarak sil"}
              </button>
              <button className="btn btn-ghost" onClick={() => { setOpen(false); setConfirm(""); }}>Vazgeç</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { DemoNotice, Field, TextLink } from "@/components/ui";
import { PLAN } from "@/lib/constants";
import { useApp } from "@/lib/store/provider";

const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[var(--radius-control)] border border-alert/25 bg-alert-wash px-3 py-2 text-sm text-alert">
      {message}
    </p>
  );
}

function GoogleButton() {
  const { store } = useApp();
  const [err, setErr] = useState<string | null>(null);
  if (store.mode === "demo") return null;
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary w-full"
        onClick={() => store.signInWithGoogle().catch((e: Error) => setErr(e.message))}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Google ile devam et
      </button>
      <FormError message={err} />
      <div className="flex items-center gap-3 text-xs text-ink-3">
        <span className="h-px flex-1 bg-line" /> veya e-posta ile <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}

export function SignInForm() {
  const { store, status } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "signed_in") router.replace(next);
  }, [status, next, router]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    if (!emailOk(email)) return setError("Geçerli bir e-posta adresi yaz.");
    if (store.mode === "supabase" && !password) return setError("Parolanı yaz.");
    setBusy(true);
    setError(null);
    try {
      await store.signIn(email, password);
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş yapılamadı.");
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-[2.24rem] font-normal leading-none">Giriş yap</h1>
        <p className="mt-1 text-ink-2">
          Hesabın yok mu? <TextLink href="/auth/sign-up">Ücretsiz dene</TextLink>
        </p>
      </div>
      {store.mode === "demo" && <DemoNotice />}
      <GoogleButton />
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="E-posta" htmlFor="si-email">
          <input id="si-email" name="email" type="email" autoComplete="email" className="input" required />
        </Field>
        <Field label="Parola" htmlFor="si-password" hint={store.mode === "demo" ? "Demo modunda parola kontrol edilmez." : undefined}>
          <input id="si-password" name="password" type="password" autoComplete="current-password" className="input" />
        </Field>
        <FormError message={error} />
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
      <p className="text-sm">
        <TextLink href="/auth/forgot-password">Parolamı unuttum</TextLink>
      </p>
    </div>
  );
}

export function SignUpForm() {
  const { store } = useApp();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("display_name") ?? "").trim();
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const errs: Record<string, string> = {};
    if (!name) errs.display_name = "Görünen adını yaz.";
    if (!emailOk(email)) errs.email = "Geçerli bir e-posta adresi yaz.";
    if (password.length < 8) errs.password = "Parola en az 8 karakter olmalı.";
    if (!f.get("terms")) errs.terms = "Devam etmek için deneme ve plan koşullarını onayla.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      const r = await store.signUp(email, password, name);
      router.replace(r.needsVerification ? `/auth/verify?email=${encodeURIComponent(email)}` : "/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kayıt tamamlanamadı.");
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-[2.24rem] font-normal leading-none">{PLAN.trialDays} gün ücretsiz dene</h1>
        <p className="mt-1 text-ink-2">
          Zaten hesabın var mı? <TextLink href="/auth/sign-in">Giriş yap</TextLink>
        </p>
      </div>
      {store.mode === "demo" && <DemoNotice />}
      <GoogleButton />
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Görünen ad" htmlFor="su-name" hint="Uygulamada seni bu adla karşılarız. Kullanıcı adı gerekmez." error={errors.display_name}>
          <input id="su-name" name="display_name" autoComplete="name" className="input" maxLength={80} aria-invalid={!!errors.display_name} />
        </Field>
        <Field label="E-posta" htmlFor="su-email" hint="Giriş ve hatırlatmalar için kullanılır." error={errors.email}>
          <input id="su-email" name="email" type="email" autoComplete="email" className="input" aria-invalid={!!errors.email} />
        </Field>
        <Field label="Parola" htmlFor="su-password" hint="En az 8 karakter." error={errors.password}>
          <input id="su-password" name="password" type="password" autoComplete="new-password" className="input" aria-invalid={!!errors.password} />
        </Field>

        <div className="rounded-[var(--radius-control)] border border-line bg-sunk p-3 text-sm">
          <p className="font-semibold">Deneme ve ücret</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-2">
            <li>{PLAN.trialDays} günlük deneme bugün başlar ve kart bilgisi istemez.</li>
            <li>Deneme bitince otomatik ücret alınmaz. Devam etmek istersen {PLAN.name} planını seçersin: aylık {PLAN.priceUsd} USD (ülkene göre vergi eklenebilir).</li>
            <li>Plan her ay yenilenir; Faturalandırma sayfasından istediğin an iptal edebilirsin, erişimin dönem sonuna kadar sürer.</li>
          </ul>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" className="mt-1 h-4 w-4 accent-[var(--color-brand)]" aria-invalid={!!errors.terms} />
          <span>Deneme ve plan koşullarını okudum, kabul ediyorum.</span>
        </label>
        {errors.terms && <p className="field-error -mt-2">{errors.terms}</p>}
        <FormError message={error} />
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Hesap oluşturuluyor…" : "Hesap oluştur"}</button>
      </form>
    </div>
  );
}

export function ForgotPasswordForm() {
  const { store } = useApp();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!emailOk(email)) return setError("Geçerli bir e-posta adresi yaz.");
    setBusy(true);
    setError(null);
    try {
      await store.requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "İstek gönderilemedi.");
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-[2.24rem] font-normal leading-none">Parolanı sıfırla</h1>
        <p className="mt-1 text-ink-2">E-posta adresini yaz; sıfırlama bağlantısı gönderelim.</p>
      </div>
      {store.mode === "demo" && <DemoNotice />}
      {sent ? (
        <p role="status" className="rounded-[var(--radius-control)] border border-ok/25 bg-ok-wash px-3 py-3 text-sm text-ok">
          Bu adrese kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.
        </p>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="E-posta" htmlFor="fp-email">
            <input id="fp-email" name="email" type="email" autoComplete="email" className="input" />
          </Field>
          <FormError message={error} />
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}</button>
        </form>
      )}
      <p className="text-sm">
        <TextLink href="/auth/sign-in">Girişe dön</TextLink>
      </p>
    </div>
  );
}

export function ResetPasswordForm() {
  const { store, status } = useApp();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("password") ?? "");
    if (pw.length < 8) return setError("Parola en az 8 karakter olmalı.");
    if (pw !== String(f.get("password2") ?? "")) return setError("Parolalar eşleşmiyor.");
    setBusy(true);
    try {
      await store.updatePassword(pw);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parola güncellenemedi.");
      setBusy(false);
    }
  }

  if (status === "signed_out") {
    return (
      <div className="grid gap-4">
        <h1 className="text-[2.24rem] font-normal leading-none">Bağlantının süresi dolmuş</h1>
        <p className="text-ink-2">Parola sıfırlama bağlantısı geçersiz veya süresi dolmuş olabilir.</p>
        <Link href="/auth/forgot-password" className="btn btn-primary">Yeni bağlantı iste</Link>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <h1 className="text-[2.24rem] font-normal leading-none">Yeni parola belirle</h1>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Yeni parola" htmlFor="rp-1" hint="En az 8 karakter.">
          <input id="rp-1" name="password" type="password" autoComplete="new-password" className="input" />
        </Field>
        <Field label="Yeni parola (tekrar)" htmlFor="rp-2">
          <input id="rp-2" name="password2" type="password" autoComplete="new-password" className="input" />
        </Field>
        <FormError message={error} />
        <button className="btn btn-primary w-full" disabled={busy || status === "loading"}>{busy ? "Kaydediliyor…" : "Parolayı kaydet"}</button>
      </form>
    </div>
  );
}

export function VerifyNotice() {
  const { store, user } = useApp();
  const params = useSearchParams();
  const email = params.get("email") ?? user?.email ?? "";
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (store.mode === "demo") {
    return (
      <div className="grid gap-4">
        <h1 className="text-[2.24rem] font-normal leading-none">E-posta doğrulama</h1>
        <DemoNotice />
        <p className="text-ink-2">Demo modunda doğrulama e-postası gönderilmez; hesabın doğrulanmış sayılır.</p>
        <Link href="/onboarding" className="btn btn-primary">Kuruluma devam et</Link>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <h1 className="text-[2.24rem] font-normal leading-none">E-postanı doğrula</h1>
      <p className="text-ink-2">
        {email ? <><strong className="text-ink">{email}</strong> adresine</> : "E-posta adresine"} bir doğrulama bağlantısı gönderdik. Bağlantıya tıkladığında kurulum adımları açılır.
      </p>
      {sent && <p role="status" className="text-sm text-ok">Bağlantı yeniden gönderildi.</p>}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      <button
        className="btn btn-secondary"
        disabled={!email}
        onClick={() =>
          store
            .resendVerification(email)
            .then(() => setSent(true))
            .catch((e: Error) => setError(e.message))
        }
      >
        Bağlantıyı yeniden gönder
      </button>
      <p className="text-sm">
        <TextLink href="/auth/sign-in">Girişe dön</TextLink>
      </p>
    </div>
  );
}

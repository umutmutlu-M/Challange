"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/ui";
import { PLAN } from "@/lib/constants";
import { useApp } from "@/lib/store/provider";

const STEPS = [
  { t: "Keşfet", d: "Şehrindeki etkinlikler hedefine göre sıralanır; her önerinin gerekçesi yazar." },
  { t: "Hazırlan", d: "Kamuya açık konuşmacıları ve onlarla neden tanışman gerektiğini önceden gör." },
  { t: "Tanış ve not al", d: "Tanıştığın kişileri tek ekranda kaydet, kısa notunu düş." },
  { t: "Takip et", d: "Kişiye özel bir taslak al, kendi kanalından gönder, hatırlatma kur." },
];

export function Landing() {
  const { status } = useApp();
  const params = useSearchParams();
  const deleted = params.get("hesap") === "silindi";

  return (
    <div className="min-h-dvh">
      <main>
        <div className="scene p-3 sm:p-6">
          <div className="scene-frame flex min-h-[calc(100dvh-1.5rem)] flex-col p-4 sm:min-h-[calc(100dvh-3rem)] sm:p-8 lg:p-11">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <Logo />
          <nav className="flex shrink-0 sm:gap-2">
            {status === "signed_in" ? (
              <Link href="/dashboard" className="btn btn-primary">Uygulamaya git</Link>
            ) : (
              <>
                <Link href="/auth/sign-in" className="btn btn-ghost max-sm:px-2 max-sm:text-[0.82rem]">Giriş yap</Link>
                <Link href="/auth/sign-up" className="btn btn-primary max-sm:px-2.5 max-sm:text-[0.82rem]">Ücretsiz dene</Link>
              </>
            )}
          </nav>
            </header>
            {deleted && (
              <p role="status" className="mt-6 rounded-[var(--radius-control)] border border-ok/30 bg-paper/80 px-3 py-2 text-sm text-ok">
                Hesabın ve kişisel verilerin silindi.
              </p>
            )}

            <div className="grid flex-1 gap-10 pt-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="flex flex-col justify-between gap-12">
                <h1 className="hero-type text-[clamp(3.1rem,14.5vw,7.4rem)] lg:text-[clamp(4.2rem,7.2vw,7rem)]">
                  <span className="block">Şehrindeki </span>
                  <span className="hero-dim block">doğru </span>
                  <span className="block">etkinliği bul.</span>
                </h1>
                <div className="grid items-end gap-x-8 gap-y-6 xl:gap-x-12 md:grid-cols-[minmax(0,26rem)_auto] md:justify-start">
                  <p className="text-ink">
                    Neden gitmeye değer olduğunu ve orada kiminle tanışabileceğini önceden bil. Tanıştığın kişilere zamanında, kendi sözlerinle geri dön.
                  </p>
                  <div className="grid justify-items-start gap-3">
                    <Link href="/auth/sign-up" className="btn btn-primary h-12 px-6 text-base">{PLAN.trialDays} gün ücretsiz dene</Link>
                    <span className="max-w-[17rem] text-sm lg:max-xl:max-w-[13.5rem] text-ink-2">Kart gerekmez. Sonrasında aylık {PLAN.priceUsd} USD, istediğin an iptal.</span>
                  </div>
                </div>
              </div>

              {/* A name badge, as handed out at the registration desk. */}
              <div className="panel w-full max-w-[22rem] self-end p-6" aria-hidden>
                <p className="font-display text-[1.7rem] leading-tight tracking-tight">Merhaba,</p>
                <p className="text-ink-3">adım</p>
                <p className="hero-type mt-4 text-[4.2rem]">Deniz</p>
                <p className="well mt-5 px-4 py-3 text-ink-2">Kurucu · Lale Analytics</p>
                <p className="well mt-2 px-4 py-3">
                  <span className="text-ink-3">Arıyorum: </span>
                  <span className="font-medium">yatırımcı, müşteri</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        <section aria-labelledby="how" className="mx-auto max-w-[68rem] px-5 pb-20 pt-16">
          <h2 id="how" className="text-[1.98rem] font-normal">Etkinlikten önce, sırasında ve sonrasında</h2>
          <ol className="mt-8 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="font-display text-[2.24rem] font-normal leading-none text-brand">{i + 1}</span>
                <h3 className="mt-2 text-[1.29rem] font-medium">{s.t}</h3>
                <p className="mt-1 text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-[70ch] text-sm text-ink-3">
            Uygulama senin adına mesaj göndermez ve özel katılımcı listelerine erişmeye çalışmaz. Kişi önerileri yalnız kamuya açık kaynaklardaki mesleki bilgilere dayanır.
          </p>
        </section>
      </main>
    </div>
  );
}

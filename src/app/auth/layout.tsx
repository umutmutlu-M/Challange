import Link from "next/link";
import { Logo } from "@/components/ui";
import { PLAN } from "@/lib/constants";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(28rem,36rem)]">
      <aside className="scene hidden p-5 lg:block">
        <div className="scene-frame flex h-full max-h-[calc(100dvh-2.5rem)] flex-col p-10">
          <Link href="/" className="self-start">
            <Logo />
          </Link>
          <p className="hero-type mt-14 max-w-[12ch] text-[clamp(2.8rem,4.6vw,4.6rem)]">
            Doğru etkinlik. Doğru kişiler. Zamanında bir takip mesajı.
          </p>
          <p className="mt-auto max-w-[44ch] pt-8">
            {PLAN.trialDays} gün ücretsiz dene. Kart bilgisi istenmez; deneme bitince plan seçmezsen ücret alınmaz.
          </p>
        </div>
      </aside>
      <main className="bg-paper/55 flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" className="mb-10 lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto my-auto w-full max-w-[26rem]">{children}</div>
      </main>
    </div>
  );
}

"use client";

import { Bell, CalendarDays, CalendarPlus, CreditCard, Home, ListChecks, LogOut, Search, Settings2, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AddEventDialog } from "@/components/events/add-event-dialog";
import { Avatar, Logo } from "@/components/ui";
import { daysUntil } from "@/lib/format";
import { useApp, useData } from "@/lib/store/provider";

const NAV = [
  { href: "/dashboard", label: "Ana Sayfa", icon: Home },
  { href: "/events", label: "Etkinlikler", icon: CalendarDays },
  { href: "/people", label: "Kişiler", icon: Users },
  { href: "/follow-ups", label: "Takip", icon: ListChecks },
];

const TITLES: [string, string][] = [
  ["/dashboard", "Ana Sayfa"],
  ["/events/", "Etkinlik"],
  ["/events", "Etkinlikler"],
  ["/people/", "Kişi"],
  ["/people", "Kişiler"],
  ["/follow-ups", "Takip"],
  ["/inbox/notifications", "Bildirimler"],
  ["/settings/profile", "Profil"],
  ["/settings/preferences", "Tercihler"],
  ["/settings/billing", "Faturalandırma"],
];

const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");

export function AppShell({ children }: { children: ReactNode }) {
  const { status, profile, user } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "signed_out") router.replace(`/auth/sign-in?next=${encodeURIComponent(pathname)}`);
    else if (status === "signed_in" && user && !user.email_verified) router.replace("/auth/verify");
    else if (status === "signed_in" && profile && !profile.onboarded_at) router.replace("/onboarding");
  }, [status, profile, user, router, pathname]);

  if (status !== "signed_in" || !profile || !profile.onboarded_at) return <ShellSkeleton />;
  return <Shell pathname={pathname}>{children}</Shell>;
}

function Shell({ pathname, children }: { pathname: string; children: ReactNode }) {
  const [addOpen, setAddOpen] = useState(false);
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "";

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        İçeriğe geç
      </a>
      <Sidebar pathname={pathname} />
      <div className="flex min-w-0 flex-col">
        <Topbar title={title} pathname={pathname} onAddEvent={() => setAddOpen(true)} />
        <TrialBanner />
        <main id="main" className="mx-auto w-full max-w-[72rem] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>
      <MobileNav pathname={pathname} />
      <AddEventDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper/55 px-3 py-5 text-ink-2 backdrop-blur-xl lg:flex">
      <Link href="/dashboard" className="mb-8 px-2">
        <Logo />
      </Link>
      <nav aria-label="Ana gezinme" className="grid gap-0.5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 font-semibold transition-colors ${
                active ? "bg-brand-wash text-ink" : "hover:bg-sunk hover:text-ink"
              }`}
            >
              <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto">
        <ProfileMenu />
      </div>
    </aside>
  );
}

function ProfileMenu() {
  const { profile, store } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!profile) return null;
  const items = [
    { href: "/settings/profile", label: "Profil", icon: UserRound },
    { href: "/settings/preferences", label: "Tercihler", icon: Settings2 },
    { href: "/settings/billing", label: "Faturalandırma", icon: CreditCard },
  ];
  return (
    <div ref={ref} className="relative">
      {open && (
        <div role="menu" className="absolute bottom-full left-0 right-0 mb-2 overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface py-1 text-ink shadow-xl">
          {items.map(({ href, label, icon: Icon }) => (
            <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium hover:bg-sunk">
              <Icon className="h-4 w-4 text-ink-3" aria-hidden /> {label}
            </Link>
          ))}
          <button
            role="menuitem"
            className="flex w-full items-center gap-2.5 border-t border-line px-3 py-2 text-left text-sm font-medium hover:bg-sunk"
            onClick={async () => {
              await store.signOut();
              router.replace("/auth/sign-in");
            }}
          >
            <LogOut className="h-4 w-4 text-ink-3" aria-hidden /> Çıkış yap
          </button>
        </div>
      )}
      <button
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-2 py-2 text-left hover:bg-sunk"
      >
        <Avatar name={profile.display_name} src={profile.avatar_url} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">{profile.display_name}</span>
          <span className="block truncate text-xs">{profile.job_title || profile.email}</span>
        </span>
      </button>
    </div>
  );
}

function useUnreadCount() {
  const { data } = useData((s) => s.listNotifications(), []);
  return data?.filter((n) => !n.read_at).length ?? 0;
}

function Topbar({ title, pathname, onAddEvent }: { title: string; pathname: string; onAddEvent: () => void }) {
  const unread = useUnreadCount();
  const { profile } = useApp();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/60 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[72rem] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="lg:hidden" aria-label="Ana Sayfa">
          <Logo compact />
        </Link>
        <p className="ml-1 truncate font-semibold text-ink-2 lg:ml-0">{title}</p>
        <div className="ml-auto flex items-center gap-1.5">
          <Link href={`/events?city=${encodeURIComponent(profile?.city ?? "")}`} className="btn btn-ghost btn-sm hidden sm:inline-flex">
            <Search className="h-4 w-4" aria-hidden />
            {profile?.city ? `${profile.city} etkinlikleri` : "Etkinlik ara"}
          </Link>
          {pathname.startsWith("/events") && (
            <button className="btn btn-secondary btn-sm" onClick={onAddEvent} aria-label="Etkinlik ekle">
              <CalendarPlus className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Etkinlik ekle</span>
            </button>
          )}
          <Link href="/inbox/notifications" className="btn btn-ghost btn-icon relative" aria-label={unread ? `Bildirimler, ${unread} okunmamış` : "Bildirimler"}>
            <Bell className="h-5 w-5" aria-hidden />
            {unread > 0 && (
              <span className="absolute right-1.5 top-1.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-alert px-1 text-[0.68rem] font-bold text-on-brand">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

function TrialBanner() {
  const { subscription, store } = useApp();
  if (!subscription) return null;
  const trialDays = subscription.trial_end ? daysUntil(subscription.trial_end) : null;
  let text: string | null = null;
  let urgent = false;
  if (subscription.status === "expired" || (subscription.status === "trialing" && trialDays !== null && trialDays <= 0)) {
    text = "Ücretsiz deneme süren bitti. AI mesaj taslakları gibi özellikleri kullanmaya devam etmek için bir plan seç.";
    urgent = true;
  } else if (subscription.status === "past_due") {
    text = "Son ödemen alınamadı. Erişimin kesilmemesi için ödeme yöntemini güncelle.";
    urgent = true;
  } else if (subscription.status === "trialing" && trialDays !== null && trialDays <= 3) {
    text = `Ücretsiz denemenin bitmesine ${trialDays} gün kaldı.`;
  }
  if (!text) return null;
  return (
    <div className={`border-b px-4 py-2 text-center text-sm ${urgent ? "border-alert/20 bg-alert-wash text-alert" : "border-wait/20 bg-wait-wash text-wait"}`}>
      {text}{" "}
      <Link href="/settings/billing" className="font-semibold underline underline-offset-2">
        Planı gör
      </Link>
      {store.mode === "demo" && <span className="ml-1 opacity-80">(demo)</span>}
    </div>
  );
}

function MobileNav({ pathname }: { pathname: string }) {
  const { profile } = useApp();
  const items = [...NAV, { href: "/settings/profile", label: "Profil", icon: UserRound }];
  return (
    <nav
      aria-label="Ana gezinme"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/settings/profile" ? pathname.startsWith("/settings") : isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold ${active ? "text-brand" : "text-ink-3"}`}
              >
                {href === "/settings/profile" && profile ? (
                  <span className={`rounded-[28%] ${active ? "ring-2 ring-brand ring-offset-1" : ""}`}>
                    <Avatar name={profile.display_name} src={profile.avatar_url} size={24} />
                  </span>
                ) : (
                  <Icon className="h-[1.35rem] w-[1.35rem]" aria-hidden />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]" aria-busy="true">
      <div className="hidden border-r border-line bg-paper/55 lg:block" />
      <div className="mx-auto w-full max-w-[72rem] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="skeleton mb-4 h-9 w-64" />
        <div className="skeleton mb-3 h-36" />
        <div className="skeleton h-24" />
      </div>
    </div>
  );
}

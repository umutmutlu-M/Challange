"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/store/provider";

const LINKS = [
  { href: "/settings/profile", label: "Profil" },
  { href: "/settings/preferences", label: "Tercihler" },
  { href: "/settings/billing", label: "Faturalandırma" },
];

export function SettingsNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { store } = useApp();
  return (
    <div className="mb-6 flex items-center justify-between gap-2 border-b border-line">
      <nav aria-label="Ayarlar" className="tabbar border-b-0">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="tab" aria-selected={pathname === l.href} aria-current={pathname === l.href ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      <button
        className="btn btn-ghost btn-sm lg:hidden"
        onClick={async () => {
          await store.signOut();
          router.replace("/auth/sign-in");
        }}
      >
        <LogOut className="h-4 w-4" aria-hidden /> Çıkış
      </button>
    </div>
  );
}

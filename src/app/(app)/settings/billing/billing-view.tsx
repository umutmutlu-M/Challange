"use client";

import { Check, ExternalLink } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DemoNotice } from "@/components/ui";
import { PLAN } from "@/lib/constants";
import { daysUntil, fmtDate } from "@/lib/format";
import { useApp } from "@/lib/store/provider";
import type { Subscription } from "@/lib/types";

const STATUS: Record<Subscription["status"], { label: string; cls: string }> = {
  trialing: { label: "Ücretsiz deneme", cls: "chip-brand" },
  active: { label: "Aktif", cls: "chip-ok" },
  past_due: { label: "Ödeme bekleniyor", cls: "chip-alert" },
  canceled: { label: "İptal edildi", cls: "chip-wait" },
  incomplete: { label: "Tamamlanmadı", cls: "chip-wait" },
  expired: { label: "Süresi doldu", cls: "chip-alert" },
};

const FEATURES = [
  "Sana uygun etkinlik önerileri ve açıklamaları",
  "Konuşmacılar için “neden tanışmalıyım?” özetleri",
  "Yapay zekâ destekli mesaj taslakları",
  "Kişi notları, takip hatırlatmaları ve e-posta bildirimleri",
];

export function BillingView() {
  const { subscription, store, reloadProfile, toast } = useApp();
  const params = useSearchParams();
  const checkout = params.get("checkout");
  const [busy, setBusy] = useState<"checkout" | "portal" | null>(null);

  useEffect(() => {
    // The webhook may land a moment after the redirect; refresh what the server recorded.
    if (checkout === "success") {
      const t = setTimeout(() => void reloadProfile(), 2500);
      return () => clearTimeout(t);
    }
  }, [checkout, reloadProfile]);

  async function go(kind: "checkout" | "portal") {
    setBusy(kind);
    try {
      const res = await fetch(`/api/billing/${kind}`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "İşlem başlatılamadı.");
      window.location.assign(body.url);
    } catch (e) {
      toast(e instanceof Error ? e.message : "İşlem başlatılamadı.", "error");
      setBusy(null);
    }
  }

  const s = subscription;
  const demo = store.mode === "demo";
  const hasPaid = !!s && ["active", "past_due"].includes(s.status) || (!!s && s.status === "trialing" && s.has_payment_method);
  const trialLeft = s?.trial_end ? daysUntil(s.trial_end) : null;

  return (
    <div className="grid gap-6">
      <h1 className="text-[1.98rem] font-normal sm:text-[2.41rem]">Faturalandırma</h1>
      {demo && <DemoNotice />}
      {checkout === "success" && (
        <p role="status" className="rounded-[var(--radius-control)] border border-ok/25 bg-ok-wash px-3 py-2 text-sm text-ok">
          Ödeme sayfası tamamlandı. Abonelik durumun ödeme sağlayıcısından onay gelince burada güncellenir.
        </p>
      )}
      {checkout === "cancel" && <p role="status" className="text-sm text-ink-2">Ödeme sayfasından çıktın; herhangi bir ücret alınmadı.</p>}

      <section className="panel p-5 sm:p-6" aria-labelledby="b-current">
        <h2 id="b-current" className="text-[1.2rem] font-medium">Mevcut durum</h2>
        {!s ? (
          <p className="mt-2 text-ink-2">Abonelik bilgisi bulunamadı.</p>
        ) : (
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-ink-3">Plan</dt>
              <dd className="flex items-center gap-2 font-semibold">
                {PLAN.name} <span className={`chip ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
              </dd>
            </div>
            {s.trial_end && s.status === "trialing" && (
              <div>
                <dt className="text-sm text-ink-3">Deneme bitişi</dt>
                <dd className="font-semibold">
                  {fmtDate(s.trial_end)} {trialLeft !== null && trialLeft > 0 && <span className="font-normal text-ink-2">({trialLeft} gün kaldı)</span>}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-ink-3">Sonraki tahsilat</dt>
              <dd className="font-semibold">
                {s.cancel_at_period_end
                  ? "Yok: abonelik dönem sonunda bitecek"
                  : s.status === "active" && s.current_period_end
                    ? `${PLAN.priceUsd} USD + varsa vergi, ${fmtDate(s.current_period_end)}`
                    : s.status === "trialing" && s.has_payment_method && s.trial_end
                      ? `${PLAN.priceUsd} USD + varsa vergi, ${fmtDate(s.trial_end)}`
                      : "Planlanmış tahsilat yok"}
              </dd>
            </div>
            {(s.cancel_at_period_end || s.status === "canceled") && s.current_period_end && (
              <div>
                <dt className="text-sm text-ink-3">Erişimin bitişi</dt>
                <dd className="font-semibold">{fmtDate(s.current_period_end)}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-ink-3">Ödeme yöntemi</dt>
              <dd className="font-semibold">{s.has_payment_method ? "Kayıtlı" : "Kayıtlı değil"}</dd>
            </div>
          </dl>
        )}
        {hasPaid && (
          <button className="btn btn-secondary mt-5" onClick={() => go("portal")} disabled={busy !== null || demo}>
            Ödeme yöntemini ve aboneliği yönet <ExternalLink className="h-4 w-4" aria-hidden />
          </button>
        )}
      </section>

      {!hasPaid && (
        <section className="panel overflow-hidden" aria-labelledby="b-plan">
          <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 id="b-plan" className="text-[1.2rem] font-medium">{PLAN.name} planı</h2>
              <p className="mt-1">
                <span className="font-display text-[2.92rem] font-normal leading-none">{PLAN.priceUsd} USD</span>
                <span className="text-ink-2"> / ay</span>
              </p>
              <ul className="mt-3 grid gap-1.5">
                {FEATURES.map((f) => (
                  <li key={f} className="flex gap-2 text-ink-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:w-60">
              <button className="btn btn-primary w-full" onClick={() => go("checkout")} disabled={busy !== null || demo}>
                {busy === "checkout" ? "Yönlendiriliyor…" : "Planı başlat"}
              </button>
              {demo && <p className="mt-2 text-xs text-ink-3">Demo modunda ödeme alınmaz.</p>}
            </div>
          </div>
          <div className="border-t border-line bg-sunk px-5 py-4 text-sm text-ink-2 sm:px-6">
            <p className="font-semibold text-ink">Ödeme öncesi bilmen gerekenler</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>
                {trialLeft && trialLeft > 2
                  ? `Deneme süren (${fmtDate(s!.trial_end!)}) bitene kadar ücret alınmaz; ilk tahsilat o gün yapılır.`
                  : "Planı başlattığında ilk aylık ücret hemen tahsil edilir."}
              </li>
              <li>Ücret aylık {PLAN.priceUsd} USD’dir. Ülkene göre KDV veya benzeri vergiler ödeme sayfasında ayrıca gösterilir; kartının döviz/işlem ücretleri bankana göre değişebilir.</li>
              <li>Abonelik her ay otomatik yenilenir. İstediğin zaman “Aboneliği yönet” üzerinden iptal edebilirsin; erişimin ödenen dönemin sonuna kadar sürer, kalan gün için kısmi iade yapılmaz.</li>
              <li>Ödeme Stripe üzerinden alınır; kart bilgilerin bu uygulamada saklanmaz.</li>
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

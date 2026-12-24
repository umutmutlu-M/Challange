"use client";

import { Bell, CalendarClock, CreditCard, ListChecks } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { useAction, useData } from "@/lib/store/provider";
import type { AppNotification } from "@/lib/types";

const ICON: Record<AppNotification["kind"], typeof Bell> = {
  follow_up_due: ListChecks,
  event_soon: CalendarClock,
  trial_ending: CreditCard,
  product: Bell,
};

export default function NotificationsPage() {
  const act = useAction();
  const { data, error, reload } = useData((s) => s.listNotifications());
  const unread = data?.filter((n) => !n.read_at).length ?? 0;

  return (
    <>
      <PageHeader
        title="Bildirimler"
        description="Takip zamanları, yaklaşan etkinlikler ve hesap bildirimleri."
        actions={
          unread > 0 && (
            <button className="btn btn-secondary" onClick={() => act((s) => s.markNotificationsRead("all"), "Tümü okundu olarak işaretlendi.")}>
              Tümünü okundu işaretle
            </button>
          )
        }
      />
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <ListSkeleton rows={3} height={72} />
      ) : data.length === 0 ? (
        <EmptyState icon={<Bell className="h-5 w-5" />} title="Bildirim yok">
          Takip zamanı geldiğinde veya kaydettiğin bir etkinlik yaklaştığında burada görürsün. Tercihlerini <Link href="/settings/preferences" className="font-semibold text-brand hover:underline">Tercihler</Link> sayfasından değiştirebilirsin.
        </EmptyState>
      ) : (
        <ul className="panel divide-y divide-line">
          {data.map((n) => {
            const Icon = ICON[n.kind];
            const body = (
              <>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${n.read_at ? "bg-sunk text-ink-3" : "bg-brand-wash text-brand"}`}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block ${n.read_at ? "" : "font-semibold"}`}>
                    {!n.read_at && <span className="sr-only">Okunmamış: </span>}
                    {n.title}
                  </span>
                  {n.body && <span className="block text-sm text-ink-2">{n.body}</span>}
                  <span className="block text-xs text-ink-3">{fmtDateTime(n.created_at)}</span>
                </span>
                {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden />}
              </>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={n.link} onClick={() => !n.read_at && act((s) => s.markNotificationsRead([n.id]))} className="flex items-start gap-3 px-4 py-3 hover:bg-sunk">
                    {body}
                  </Link>
                ) : (
                  <button onClick={() => act((s) => s.markNotificationsRead([n.id]))} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-sunk">
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

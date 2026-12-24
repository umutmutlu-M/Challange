"use client";

import { CalendarClock, CheckCircle2, ListChecks, MessageSquareText, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MessageComposer, type ComposerTarget } from "@/components/message-composer";
import { FollowUpDialog } from "@/components/people/forms";
import { Avatar, EmptyState, ErrorState, ListSkeleton, PageHeader, Tabs } from "@/components/ui";
import { addDays, fmtDateTime, relativeDay } from "@/lib/format";
import { useAction, useData } from "@/lib/store/provider";
import type { FollowUp } from "@/lib/types";

type Tab = "today" | "overdue" | "upcoming" | "done";

export default function FollowUpsPage() {
  const [tab, setTab] = useState<Tab>("today");
  const [edit, setEdit] = useState<FollowUp | null>(null);
  const [composer, setComposer] = useState<ComposerTarget | null>(null);
  const act = useAction();

  const { data, error, reload } = useData(async (s) => {
    const [followUps, people, events, prefs] = await Promise.all([s.listFollowUps(), s.listPeople(), s.listEvents(), s.getNotificationPrefs()]);
    return { followUps, people, events, prefs };
  });

  const groups = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const g: Record<Tab, FollowUp[]> = { today: [], overdue: [], upcoming: [], done: [] };
    for (const f of data?.followUps ?? []) {
      const t = new Date(f.due_at).getTime();
      if (f.status !== "pending") g.done.push(f);
      else if (t < start.getTime()) g.overdue.push(f);
      else if (t < end.getTime()) g.today.push(f);
      else g.upcoming.push(f);
    }
    g.done.sort((a, b) => (b.completed_at ?? b.due_at).localeCompare(a.completed_at ?? a.due_at));
    return g;
  }, [data]);

  const list = groups[tab];
  const empty: Record<Tab, string> = {
    today: "Bugün için takip yok.",
    overdue: "Geciken takip yok.",
    upcoming: "Yaklaşan takip yok.",
    done: "Henüz tamamlanan takip yok.",
  };

  return (
    <>
      <PageHeader
        title="Takip"
        description={
          data?.prefs.email_opt_in
            ? "Hatırlatmalar uygulama içinde ve e-postayla gelir."
            : (
              <>
                Hatırlatmalar uygulama içinde görünür. E-posta hatırlatmasını <Link href="/settings/preferences" className="font-semibold text-brand hover:underline">Tercihler</Link>’den açabilirsin.
              </>
            )
        }
      />
      <Tabs<Tab>
        label="Takip filtreleri"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "today", label: "Bugün", count: groups.today.length },
          { key: "overdue", label: "Geciken", count: groups.overdue.length },
          { key: "upcoming", label: "Yaklaşan", count: groups.upcoming.length },
          { key: "done", label: "Tamamlanan", count: groups.done.length },
        ]}
      />
      <div className="mt-4">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <ListSkeleton rows={3} height={96} />
        ) : data.followUps.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-5 w-5" />}
            title="Henüz takip planlamadın"
            action={<Link href="/people" className="btn btn-primary">Kişilerine git</Link>}
          >
            Bir kişinin sayfasından “Takip planla” ile hatırlatma kurabilir ya da etkinlik sonrası akışında tanıştıklarınla birlikte takip tarihi belirleyebilirsin.
          </EmptyState>
        ) : list.length === 0 ? (
          <EmptyState title={empty[tab]} />
        ) : (
          <ul className="grid gap-3">
            {list.map((f) => {
              const p = data.people.find((x) => x.id === f.person_id);
              const ev = data.events.find((x) => x.id === f.event_id);
              return (
                <li key={f.id} className="panel grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={p?.full_name ?? "?"} size={40} />
                    <div className="min-w-0">
                      <Link href={`/people/${f.person_id}`} className="font-semibold hover:underline">{p?.full_name ?? "Silinmiş kişi"}</Link>
                      <p className="text-sm text-ink-2">
                        {tab === "done" ? (f.status === "done" ? "Tamamlandı" : "Atlandı") : `${relativeDay(f.due_at)} · `}
                        {tab !== "done" && fmtDateTime(f.due_at, f.timezone)}
                        <span className="text-ink-3"> ({f.timezone})</span>
                      </p>
                      {ev && <p className="text-xs text-ink-3">Etkinlik: {ev.title}</p>}
                      {f.note && <p className="mt-1 text-sm">{f.note}</p>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {f.status === "pending" ? (
                      <>
                        <button className="btn btn-primary btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { status: "done", completed_at: new Date().toISOString() }), "Takip tamamlandı.")}>
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Tamamlandı
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { due_at: addDays(new Date(), 1).toISOString() }), "Yarına ertelendi.")}>
                          Yarına ertele
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEdit(f)}>
                          <CalendarClock className="h-4 w-4" aria-hidden /> Tarih seç
                        </button>
                        {p && (
                          <button className="btn btn-ghost btn-sm" onClick={() => setComposer({ kind: "person", person: p, event: ev ?? null })}>
                            <MessageSquareText className="h-4 w-4" aria-hidden /> Taslağı aç
                          </button>
                        )}
                      </>
                    ) : (
                      <button className="btn btn-ghost btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { status: "pending", completed_at: null }), "Takip yeniden açıldı.")}>
                        <RotateCcw className="h-4 w-4" aria-hidden /> Geri al
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {edit && <FollowUpDialog open onClose={() => setEdit(null)} personId={edit.person_id} followUp={edit} />}
      <MessageComposer open={!!composer} target={composer} onClose={() => setComposer(null)} />
    </>
  );
}

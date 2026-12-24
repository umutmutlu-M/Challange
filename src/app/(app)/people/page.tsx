"use client";

import { ChevronRight, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PersonFormDialog } from "@/components/people/forms";
import { Avatar, EmptyState, ErrorState, ListSkeleton, PageHeader, Tabs } from "@/components/ui";
import { PERSON_STATUS } from "@/lib/constants";
import { fmtDate, relativeDay } from "@/lib/format";
import { useData, useNow } from "@/lib/store/provider";
import type { PersonStatus } from "@/lib/types";

type Tab = "all" | "new" | "waiting" | "archive";
const norm = (s: string) => s.toLocaleLowerCase("tr-TR");

export default function PeoplePage() {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PersonStatus | "">("");
  const [eventId, setEventId] = useState("");
  const [tag, setTag] = useState("");
  const [contact, setContact] = useState<"" | "never" | "30">("");
  const [addOpen, setAddOpen] = useState(false);
  const now = useNow();

  const { data, error, reload } = useData(async (s) => {
    const [people, followUps, events] = await Promise.all([s.listPeople(), s.listFollowUps(), s.listEvents()]);
    return { people, followUps, events };
  });

  const tags = useMemo(() => Array.from(new Set(data?.people.flatMap((p) => p.tags) ?? [])).sort(), [data]);
  const metEvents = useMemo(() => {
    const ids = new Set(data?.people.map((p) => p.met_at_event_id).filter(Boolean));
    return data?.events.filter((e) => ids.has(e.id)) ?? [];
  }, [data]);

  const view = useMemo(() => {
    if (!data) return null;
    const pending = new Set(data.followUps.filter((f) => f.status === "pending").map((f) => f.person_id));
    const recent = now - 14 * 86_400_000;
    const counts = {
      all: data.people.filter((p) => !p.archived_at).length,
      new: data.people.filter((p) => !p.archived_at && (p.status === "new" || new Date(p.created_at).getTime() > recent)).length,
      waiting: data.people.filter((p) => !p.archived_at && pending.has(p.id)).length,
      archive: data.people.filter((p) => p.archived_at).length,
    };
    let list = data.people.filter((p) => (tab === "archive" ? p.archived_at : !p.archived_at));
    if (tab === "new") list = list.filter((p) => p.status === "new" || new Date(p.created_at).getTime() > recent);
    if (tab === "waiting") list = list.filter((p) => pending.has(p.id));
    if (q.trim()) list = list.filter((p) => [p.full_name, p.company ?? "", p.job_title ?? "", ...p.tags].some((x) => norm(x).includes(norm(q.trim()))));
    if (status) list = list.filter((p) => p.status === status);
    if (eventId) list = list.filter((p) => p.met_at_event_id === eventId);
    if (tag) list = list.filter((p) => p.tags.includes(tag));
    if (contact === "never") list = list.filter((p) => !p.last_contacted_at);
    if (contact === "30") list = list.filter((p) => p.last_contacted_at && now - new Date(p.last_contacted_at).getTime() > 30 * 86_400_000);
    const nextFollowUp = (id: string) => data.followUps.filter((f) => f.person_id === id && f.status === "pending").sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
    return { list, counts, nextFollowUp };
  }, [data, tab, q, status, eventId, tag, contact, now]);

  return (
    <>
      <PageHeader
        title="Kişiler"
        description="Tanıştığın ve tanışmak istediğin kişiler. Bu liste ve notların yalnız sana görünür."
        actions={
          <button className="btn btn-primary" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden /> Kişi ekle
          </button>
        }
      />

      <div className="panel mb-4 grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="pp-q" className="field-label">Ara</label>
          <input id="pp-q" type="search" className="input" placeholder="Ad, şirket, etiket" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div>
          <label htmlFor="pp-status" className="field-label">Durum</label>
          <select id="pp-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as PersonStatus | "")}>
            <option value="">Tümü</option>
            {(Object.keys(PERSON_STATUS) as PersonStatus[]).map((k) => <option key={k} value={k}>{PERSON_STATUS[k]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pp-event" className="field-label">Etkinlik</label>
          <select id="pp-event" className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">Tümü</option>
            {metEvents.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pp-tag" className="field-label">Etiket</label>
          <select id="pp-tag" className="input" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Tümü</option>
            {tags.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pp-contact" className="field-label">Son temas</label>
          <select id="pp-contact" className="input" value={contact} onChange={(e) => setContact(e.target.value as typeof contact)}>
            <option value="">Fark etmez</option>
            <option value="never">Hiç temas yok</option>
            <option value="30">30 günden eski</option>
          </select>
        </div>
      </div>

      <Tabs<Tab>
        label="Kişi listeleri"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "all", label: "Tüm kişiler", count: view?.counts.all },
          { key: "new", label: "Yeni tanıştıklar", count: view?.counts.new },
          { key: "waiting", label: "Takip bekleyenler", count: view?.counts.waiting },
          { key: "archive", label: "Arşiv", count: view?.counts.archive },
        ]}
      />

      <div className="mt-4">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !view || !data ? (
          <ListSkeleton rows={4} height={72} />
        ) : data.people.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Henüz kişi eklemedin"
            action={
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={() => setAddOpen(true)}>Kişi ekle</button>
                <Link href="/events" className="btn btn-secondary">Etkinlik konuşmacılarına bak</Link>
              </div>
            }
          >
            Etkinlik sayfalarındaki konuşmacıları tek tıkla ekleyebilir veya tanıştığın birini elle kaydedebilirsin.
          </EmptyState>
        ) : view.list.length === 0 ? (
          <EmptyState title="Bu filtrelerle eşleşen kişi yok">Filtreleri değiştir veya başka bir sekmeye geç.</EmptyState>
        ) : (
          <ul className="panel divide-y divide-line">
            {view.list.map((p) => {
              const ev = data.events.find((e) => e.id === p.met_at_event_id);
              const fu = view.nextFollowUp(p.id);
              const overdue = fu && new Date(fu.due_at).getTime() < now;
              return (
                <li key={p.id}>
                  <Link href={`/people/${p.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 hover:bg-sunk sm:grid-cols-[auto_1.4fr_1fr_1fr_auto]">
                    <Avatar name={p.full_name} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{p.full_name}</span>
                      <span className="block truncate text-sm text-ink-2">{[p.job_title, p.company].filter(Boolean).join(", ") || "Rol bilgisi yok"}</span>
                    </span>
                    <span className="hidden min-w-0 text-sm sm:block">
                      <span className="block text-xs text-ink-3">Nerede tanışıldı</span>
                      <span className="block truncate">{ev ? ev.title : p.source || "—"}</span>
                    </span>
                    <span className="hidden text-sm sm:block">
                      <span className="block text-xs text-ink-3">Son temas</span>
                      {p.last_contacted_at ? fmtDate(p.last_contacted_at) : "Yok"}
                    </span>
                    <span className="flex items-center gap-2">
                      {fu ? (
                        <span className={`chip ${overdue ? "chip-alert" : "chip-wait"}`}>{overdue ? "Takip gecikti" : `Takip ${relativeDay(fu.due_at)}`}</span>
                      ) : (
                        <span className="chip hidden sm:inline-flex">{PERSON_STATUS[p.status]}</span>
                      )}
                      <ChevronRight className="h-4 w-4 text-ink-3" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <PersonFormDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}

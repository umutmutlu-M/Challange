"use client";

import { CalendarClock, CheckCircle2, Clock3, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type FormEvent } from "react";
import { DateLeaf, EventCard } from "@/components/events/event-card";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui";
import { CITIES, PREP_CHECKLIST, goalLabel, goalShort } from "@/lib/constants";
import { addDays, fmtDateTime, fmtTime, relativeDay } from "@/lib/format";
import { matchEvent } from "@/lib/matching";
import { useAction, useApp, useData, useNow } from "@/lib/store/provider";
import type { EventItem, FollowUp, Person, Profile, SavedEvent } from "@/lib/types";

export default function DashboardPage() {
  const { profile } = useApp();
  const data = useData(async (s) => {
    const [events, saved, followUps, people] = await Promise.all([s.listEvents(), s.listSaved(), s.listFollowUps(), s.listPeople()]);
    return { events, saved, followUps, people };
  });

  if (!profile) return null;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid gap-8 pb-2 pt-2 md:grid-cols-[minmax(0,1fr)_21rem] md:items-end md:pt-6 xl:col-span-2">
        <Greeting profile={profile} />
        <QuickSearch profile={profile} />
      </div>

      <div className="min-w-0">
        <section aria-labelledby="recs">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="recs" className="text-[1.5rem] font-normal">Sana uygun etkinlikler</h2>
            <Link href="/events" className="text-sm font-semibold text-brand hover:underline">Tümünü gör</Link>
          </div>
          {data.error ? (
            <ErrorState message={data.error} onRetry={data.reload} />
          ) : !data.data ? (
            <ListSkeleton rows={3} height={128} />
          ) : (
            <Recommendations profile={profile} events={data.data.events} saved={data.data.saved} />
          )}
        </section>
      </div>

      <aside className="panel divide-y divide-line self-start" aria-label="Yardımcı panel">
        {data.data ? (
          <>
            <ThisWeek events={data.data.events} saved={data.data.saved} />
            <DueFollowUps followUps={data.data.followUps} people={data.data.people} />
          </>
        ) : (
          !data.error && <div className="p-5"><ListSkeleton rows={2} height={140} /></div>
        )}
        <GoalCard profile={profile} />
      </aside>
    </div>
  );
}

function Greeting({ profile }: { profile: Profile }) {
  const first = profile.display_name.split(" ")[0] || profile.display_name;
  const goals = profile.networking_goals.filter((g) => g !== "custom").map(goalShort);
  return (
    <section className="flex min-w-0 flex-col justify-between gap-8 self-stretch" aria-label="Karşılama">
      <div className="hero-type text-[clamp(3.4rem,15vw,5.6rem)] md:text-[clamp(3.4rem,7vw,5.6rem)]">
        <p>Merhaba,</p>
        <p className="hero-dim">adım</p>
        {/* As large as the column allows, so long names stay on one line. */}
        <h1 className="hero-type break-words" style={{ fontSize: `min(1em, ${(9.5 / first.length).toFixed(3)}em)` }}>
          {first}
        </h1>
      </div>
      <div className="grid gap-x-10 gap-y-3 sm:grid-cols-[auto_auto] sm:justify-start">
        <p className="max-w-[34ch] text-ink-2">
          {[profile.job_title, profile.company].filter(Boolean).join(" · ") || "Profiline rol ve şirket ekleyebilirsin."}
        </p>
        {(goals.length > 0 || profile.goal_note) && (
          <p className="max-w-[34ch]">
            <span className="text-ink-3">Arıyorum: </span>
            <span className="font-medium">{goals.length ? goals.join(", ") : profile.goal_note}</span>
          </p>
        )}
      </div>
    </section>
  );
}

function QuickSearch({ profile }: { profile: Profile }) {
  const router = useRouter();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const q = new URLSearchParams();
    for (const k of ["city", "from", "to", "q"]) {
      const v = String(f.get(k) ?? "").trim();
      if (v) q.set(k, v);
    }
    router.push(`/events?${q.toString()}`);
  }
  return (
    <form onSubmit={submit} className="panel grid min-w-0 grid-cols-2 gap-3 p-4 sm:p-5" aria-label="Hızlı etkinlik arama">
      <div className="col-span-2">
        <label htmlFor="qs-city" className="field-label">Şehir</label>
        <select id="qs-city" name="city" className="input" defaultValue={profile.city ?? ""}>
          <option value="">Tümü</option>
          <option value="online">Çevrim içi</option>
          {Array.from(new Set([...(profile.city ? [profile.city] : []), ...CITIES])).map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="qs-from" className="field-label">Başlangıç</label>
        <input id="qs-from" name="from" type="date" className="input" />
      </div>
      <div>
        <label htmlFor="qs-to" className="field-label">Bitiş</label>
        <input id="qs-to" name="to" type="date" className="input" />
      </div>
      <div className="col-span-2">
        <label htmlFor="qs-q" className="field-label">Sektör veya konu</label>
        <input id="qs-q" name="q" className="input" placeholder={profile.interests[0] ?? "ör. SaaS"} />
      </div>
      <button className="btn btn-primary col-span-2 mt-1">
        <Search className="h-4 w-4" aria-hidden /> Etkinlik bul
      </button>
    </form>
  );
}

function Recommendations({ profile, events, saved }: { profile: Profile; events: EventItem[]; saved: SavedEvent[] }) {
  const act = useAction();
  const now = useNow();
  const savedIds = new Set(saved.map((s) => s.event_id));
  const recs = useMemo(() => {
    return events
      .filter((e) => new Date(e.starts_at).getTime() > now)
      .map((e) => ({ e, m: matchEvent(e, profile) }))
      .filter((x) => x.m.level !== "weak")
      .sort((a, b) => b.m.score - a.m.score || a.e.starts_at.localeCompare(b.e.starts_at))
      .slice(0, 4);
  }, [events, profile, now]);

  if (!profile.city && !profile.networking_goals.length) {
    return (
      <EmptyState title="Önerileri kişiselleştirelim" action={<Link href="/settings/profile" className="btn btn-primary">Profili tamamla</Link>}>
        Şehrini ve networking hedefini eklediğinde sana uygun etkinlikleri burada gösteririz.
      </EmptyState>
    );
  }
  if (!recs.length) {
    return (
      <EmptyState title="Şu an güçlü bir eşleşme yok" action={<Link href="/events" className="btn btn-secondary">Tüm etkinliklere bak</Link>}>
        Hedef ve ilgi alanlarınla örtüşen yaklaşan bir etkinlik bulamadık. İlgi alanlarını genişletmek önerileri artırır.
      </EmptyState>
    );
  }
  return (
    <div className="panel divide-y divide-line">
      {recs.map(({ e, m }) => (
        <EventCard
          key={e.id}
          event={e}
          match={m}
          saved={savedIds.has(e.id)}
          onToggleSave={() => act((s) => (savedIds.has(e.id) ? s.unsaveEvent(e.id) : s.saveEvent(e.id).then(() => undefined)), savedIds.has(e.id) ? "Kayıttan çıkarıldı." : "Etkinlik kaydedildi.")}
        />
      ))}
    </div>
  );
}

function ThisWeek({ events, saved }: { events: EventItem[]; saved: SavedEvent[] }) {
  const now = useNow();
  const week = now + 7 * 86_400_000;
  const items = saved
    .filter((s) => s.attendance_status !== "skipped")
    .map((s) => ({ s, e: events.find((e) => e.id === s.event_id) }))
    .filter((x): x is { s: SavedEvent; e: EventItem } => !!x.e && new Date(x.e.starts_at).getTime() >= now && new Date(x.e.starts_at).getTime() <= week)
    .sort((a, b) => a.e.starts_at.localeCompare(b.e.starts_at));

  return (
    <section className="p-5" aria-labelledby="week">
      <h2 id="week" className="flex items-center gap-2 text-[1.16rem] font-medium">
        <CalendarClock className="h-5 w-5 text-brand" aria-hidden /> Bu hafta
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">
          Önümüzdeki 7 günde kaydettiğin etkinlik yok. <Link href="/events" className="font-semibold text-brand hover:underline">Etkinliklere göz at</Link>
        </p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {items.map(({ s, e }) => {
            const done = PREP_CHECKLIST.filter((c) => s.prep_checklist[c.key]).length;
            return (
              <li key={s.id}>
                <Link href={`/events/${e.id}`} className="flex gap-3 rounded-[var(--radius-control)] p-1 hover:bg-sunk">
                  <DateLeaf iso={e.starts_at} tz={e.timezone} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{e.title}</span>
                    <span className="block text-xs text-ink-3">{relativeDay(e.starts_at)} · {fmtTime(e.starts_at, e.timezone)}</span>
                    <span className={`mt-1 inline-flex chip ${done === PREP_CHECKLIST.length ? "chip-ok" : done ? "chip-wait" : ""}`}>
                      Hazırlık {done}/{PREP_CHECKLIST.length}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DueFollowUps({ followUps, people }: { followUps: FollowUp[]; people: Person[] }) {
  const act = useAction();
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const due = followUps.filter((f) => f.status === "pending" && new Date(f.due_at) <= endOfToday);
  const person = (id: string) => people.find((p) => p.id === id);

  return (
    <section className="p-5" aria-labelledby="due">
      <h2 id="due" className="flex items-center gap-2 text-[1.16rem] font-medium">
        <Clock3 className="h-5 w-5 text-brand" aria-hidden /> Takip zamanı gelenler
      </h2>
      {due.length === 0 ? (
        <p className="mt-2 text-sm text-ink-2">Bugün için bekleyen takip yok.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {due.slice(0, 5).map((f) => {
            const p = person(f.person_id);
            const overdue = new Date(f.due_at).getTime() < new Date().setHours(0, 0, 0, 0);
            return (
              <li key={f.id} className="rounded-[var(--radius-control)] border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/people/${f.person_id}`} className="font-semibold hover:underline">{p?.full_name ?? "Kişi"}</Link>
                  <span className={`chip ${overdue ? "chip-alert" : "chip-wait"}`}>{overdue ? "Gecikti" : "Bugün"}</span>
                </div>
                <p className="text-xs text-ink-3">{fmtDateTime(f.due_at, f.timezone)}</p>
                <div className="mt-2 flex gap-2">
                  <button className="btn btn-secondary btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { status: "done", completed_at: new Date().toISOString() }), "Takip tamamlandı.")}>
                    <CheckCircle2 className="h-4 w-4" aria-hidden /> Tamamla
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { due_at: addDays(new Date(), 1).toISOString() }), "Yarına ertelendi.")}>
                    Yarına ertele
                  </button>
                </div>
              </li>
            );
          })}
          {due.length > 5 && (
            <li>
              <Link href="/follow-ups" className="text-sm font-semibold text-brand hover:underline">{due.length - 5} takip daha</Link>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function GoalCard({ profile }: { profile: Profile }) {
  return (
    <section className="p-5" aria-labelledby="goal">
      <div className="flex items-baseline justify-between">
        <h2 id="goal" className="text-[1.16rem] font-medium">Networking hedefin</h2>
        <Link href="/settings/profile#hedefler" className="text-sm font-semibold text-brand hover:underline">Düzenle</Link>
      </div>
      {profile.networking_goals.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {profile.networking_goals.map((g) => <li key={g} className="chip chip-brand">{g === "custom" ? "Özel hedef" : goalLabel(g)}</li>)}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-2">Henüz hedef seçmedin.</p>
      )}
      {profile.goal_note && <p className="mt-2 text-sm text-ink-2">{profile.goal_note}</p>}
    </section>
  );
}

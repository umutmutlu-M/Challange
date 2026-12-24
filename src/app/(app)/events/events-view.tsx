"use client";

import { LayoutGrid, List, SearchX, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { EventCard } from "@/components/events/event-card";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Tabs } from "@/components/ui";
import { CITIES, EVENT_TYPES } from "@/lib/constants";
import { matchEvent } from "@/lib/matching";
import { useAction, useApp, useData, useNow } from "@/lib/store/provider";
import type { EventType } from "@/lib/types";

type Tab = "for_you" | "upcoming" | "saved";
type Sort = "date" | "match" | "near";

const norm = (s: string) => s.toLocaleLowerCase("tr-TR");

export function EventsView() {
  const params = useSearchParams();
  const { profile } = useApp();
  const act = useAction();
  const now = useNow();
  const { data, error, reload } = useData(async (s) => {
    const [events, saved] = await Promise.all([s.listEvents(), s.listSaved()]);
    return { events, saved };
  });

  const [tab, setTab] = useState<Tab>(params.get("tab") === "saved" ? "saved" : params.size ? "upcoming" : "for_you");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [city, setCity] = useState(params.get("city") ?? "");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");
  const [type, setType] = useState<EventType | "">("");
  const [price, setPrice] = useState<"" | "free" | "paid">("");
  const [sort, setSort] = useState<Sort>(params.size ? "date" : "match");
  const [view, setView] = useState<"list" | "grid">("list");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const savedIds = useMemo(() => new Set(data?.saved.map((s) => s.event_id)), [data]);

  const rows = useMemo(() => {
    if (!data) return [];
    const fromT = from ? new Date(from + "T00:00").getTime() : null;
    const toT = to ? new Date(to + "T23:59:59").getTime() : null;
    let list = data.events.map((e) => ({ e, m: matchEvent(e, profile) }));

    if (tab === "saved") list = list.filter((x) => savedIds.has(x.e.id));
    else list = list.filter((x) => new Date(x.e.starts_at).getTime() >= now);
    if (tab === "for_you") list = list.filter((x) => x.m.level !== "weak");

    if (q.trim()) {
      const n = norm(q.trim());
      list = list.filter(({ e }) => [e.title, e.description ?? "", e.audience ?? "", ...e.topics].some((t) => norm(t).includes(n)));
    }
    if (city === "online") list = list.filter(({ e }) => e.is_online);
    else if (city) list = list.filter(({ e }) => e.city && norm(e.city) === norm(city));
    if (fromT) list = list.filter(({ e }) => new Date(e.starts_at).getTime() >= fromT);
    if (toT) list = list.filter(({ e }) => new Date(e.starts_at).getTime() <= toT);
    if (type) list = list.filter(({ e }) => e.event_type === type);
    if (price === "free") list = list.filter(({ e }) => e.is_free === true);
    if (price === "paid") list = list.filter(({ e }) => e.is_free === false);

    const near = (e: (typeof list)[number]["e"]) =>
      profile?.city && e.city && norm(e.city) === norm(profile.city) ? 0 : e.is_online ? 1 : 2;
    list.sort((a, b) => {
      if (sort === "match") return b.m.score - a.m.score || a.e.starts_at.localeCompare(b.e.starts_at);
      if (sort === "near") return near(a.e) - near(b.e) || a.e.starts_at.localeCompare(b.e.starts_at);
      return tab === "saved" ? b.e.starts_at.localeCompare(a.e.starts_at) : a.e.starts_at.localeCompare(b.e.starts_at);
    });
    return list;
  }, [data, profile, tab, q, city, from, to, type, price, sort, savedIds, now]);

  const activeFilters = [city, from, to, type, price].filter(Boolean).length;
  const clear = () => {
    setQ("");
    setCity("");
    setFrom("");
    setTo("");
    setType("");
    setPrice("");
  };

  return (
    <>
      <PageHeader title="Etkinlikler" description="Hedeflerine göre önerilen etkinlikler. Uygunluk bir öneridir; gerekçesini her kartta görebilirsin." />

      <div className="panel mb-4 grid gap-3 p-3 sm:p-4">
        <div className="flex gap-2">
          <label htmlFor="ev-q" className="sr-only">Etkinlik ara</label>
          <input id="ev-q" type="search" className="input" placeholder="Etkinlik, konu veya sektör ara" value={q} onChange={(e) => setQ(e.target.value)} />
          <button
            className="btn btn-secondary shrink-0 lg:hidden"
            aria-expanded={filtersOpen}
            aria-controls="ev-filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filtre{activeFilters ? ` (${activeFilters})` : ""}
          </button>
        </div>
        <div id="ev-filters" className={`${filtersOpen ? "grid" : "hidden"} gap-3 sm:grid-cols-3 lg:grid lg:grid-cols-6`}>
          <div>
            <label className="field-label" htmlFor="f-city">Şehir</label>
            <select id="f-city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">Tümü</option>
              <option value="online">Çevrim içi</option>
              {Array.from(new Set([...(profile?.city ? [profile.city] : []), ...CITIES])).map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="f-from">Başlangıç</label>
            <input id="f-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="f-to">Bitiş</label>
            <input id="f-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="f-type">Tür</label>
            <select id="f-type" className="input" value={type} onChange={(e) => setType(e.target.value as EventType | "")}>
              <option value="">Tümü</option>
              {EVENT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="f-price">Ücret</label>
            <select id="f-price" className="input" value={price} onChange={(e) => setPrice(e.target.value as typeof price)}>
              <option value="">Tümü</option>
              <option value="free">Ücretsiz</option>
              <option value="paid">Ücretli</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="f-sort">Sırala</label>
            <select id="f-sort" className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="match">Uygunluğa göre</option>
              <option value="date">Tarihe göre</option>
              <option value="near">Yakınlığa göre</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mb-4 flex items-end justify-between gap-3">
        <Tabs<Tab>
          label="Etkinlik listeleri"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "for_you", label: "Sana Göre" },
            { key: "upcoming", label: "Yaklaşan" },
            { key: "saved", label: "Kaydettiklerim", count: savedIds.size },
          ]}
        />
        <div className="hidden gap-1 md:flex" role="group" aria-label="Görünüm">
          <button className={`btn btn-icon btn-sm ${view === "list" ? "btn-secondary" : "btn-ghost"}`} aria-pressed={view === "list"} aria-label="Liste görünümü" onClick={() => setView("list")}>
            <List className="h-4 w-4" />
          </button>
          <button className={`btn btn-icon btn-sm ${view === "grid" ? "btn-secondary" : "btn-ghost"}`} aria-pressed={view === "grid"} aria-label="Izgara görünümü" onClick={() => setView("grid")}>
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <ListSkeleton rows={4} height={130} />
      ) : rows.length === 0 ? (
        tab === "saved" && !q && !activeFilters ? (
          <EmptyState title="Henüz etkinlik kaydetmedin" action={<button className="btn btn-primary" onClick={() => setTab("for_you")}>Önerilere bak</button>}>
            Kaydettiğin etkinlikler burada toplanır; hazırlık planı ve notlarına buradan ulaşırsın.
          </EmptyState>
        ) : (
          <EmptyState icon={<SearchX className="h-5 w-5" />} title="Bu aramayla eşleşen etkinlik yok" action={<button className="btn btn-secondary" onClick={clear}>Filtreleri temizle</button>}>
            {tab === "for_you" ? "“Sana Göre” yalnız profilinle örtüşen etkinlikleri gösterir. “Yaklaşan” sekmesinde tüm etkinliklere bakabilirsin." : "Tarih aralığını genişletmeyi veya başka bir şehir seçmeyi dene."}
          </EmptyState>
        )
      ) : (
        <>
          <p className="mb-2 text-sm text-ink-3" role="status">{rows.length} etkinlik</p>
          <div className={view === "grid" ? "grid gap-3 md:grid-cols-2" : "panel divide-y divide-line"}>
            {rows.map(({ e, m }) => (
              <EventCard
                key={e.id}
                event={e}
                match={m}
                framed={view === "grid"}
                saved={savedIds.has(e.id)}
                onToggleSave={() => act((s) => (savedIds.has(e.id) ? s.unsaveEvent(e.id) : s.saveEvent(e.id).then(() => undefined)), savedIds.has(e.id) ? "Kayıttan çıkarıldı." : "Etkinlik kaydedildi.")}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}

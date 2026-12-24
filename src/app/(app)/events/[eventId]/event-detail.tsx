"use client";

import { ArrowLeft, Bookmark, BookmarkCheck, CalendarPlus, ExternalLink, Globe2, Info, MapPin, MessageSquarePlus, Share2, Trash2, UserPlus, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { isStale, placeText, priceText } from "@/components/events/event-card";
import { EventMap } from "@/components/events/event-map";
import { MessageComposer, type ComposerTarget } from "@/components/message-composer";
import { Avatar, Dialog, EmptyState, ErrorState, Field, ListSkeleton, Tabs } from "@/components/ui";
import { APP_URL } from "@/lib/config";
import { ATTENDANCE, PREP_CHECKLIST, eventTypeLabel, goalLabel } from "@/lib/constants";
import { addDays, fmtDate, fmtDateTime, fmtTime, toLocalInput, fromLocalInput, tzShort } from "@/lib/format";
import { downloadText, eventToIcs } from "@/lib/ics";
import { MATCH_LEVEL_LABEL, matchEvent, prepAims, speakerReasons } from "@/lib/matching";
import { useAction, useApp, useData, useNow } from "@/lib/store/provider";
import type { AttendanceStatus, EventItem, EventSpeaker, Person, SavedEvent } from "@/lib/types";

type Section = "overview" | "people" | "prep" | "notes";

export function EventDetail() {
  const { eventId } = useParams<{ eventId: string }>();
  const { profile, toast } = useApp();
  const act = useAction();
  const [section, setSection] = useState<Section>("overview");
  const [composer, setComposer] = useState<ComposerTarget | null>(null);
  const [metOpen, setMetOpen] = useState(false);
  const now = useNow();

  const { data, error, reload, loading } = useData(
    async (s) => {
      const [event, saved, people, notes] = await Promise.all([s.getEvent(eventId), s.listSaved(), s.listPeople(), s.listEventNotes(eventId)]);
      return { event, saved: saved.find((x) => x.event_id === eventId) ?? null, people, notes };
    },
    [eventId],
  );

  const match = useMemo(() => (data?.event ? matchEvent(data.event, profile) : null), [data, profile]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data || (loading && !data.event)) return <ListSkeleton rows={3} height={160} />;
  if (!data.event) {
    return (
      <EmptyState title="Etkinlik bulunamadı" action={<Link href="/events" className="btn btn-primary">Etkinliklere dön</Link>}>
        Etkinlik kaldırılmış olabilir veya bu bağlantı sana ait olmayan bir kayda işaret ediyor.
      </EmptyState>
    );
  }

  const e = data.event;
  const saved = data.saved;
  const past = new Date(e.starts_at).getTime() < now;

  async function share() {
    const url = `${location.origin}/events/${e.id}`;
    try {
      if (navigator.share) await navigator.share({ title: e.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Bağlantı kopyalandı.");
      }
    } catch {
      /* user cancelled */
    }
  }

  return (
    <>
      <Link href="/events" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Etkinlikler
      </Link>

      <header className="panel overflow-hidden">
        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span className="chip">{eventTypeLabel(e.event_type)}</span>
              {match && !past && <span className={`chip ${match.level === "strong" ? "chip-ok" : match.level === "possible" ? "chip-brand" : ""}`}>{MATCH_LEVEL_LABEL[match.level]}</span>}
              {past && <span className="chip">Geçmiş etkinlik</span>}
              {e.created_by && <span className="chip chip-wait">Senin eklediğin</span>}
            </div>
            <h1 className="text-[2.15rem] font-normal leading-none sm:text-[2.92rem]">{e.title}</h1>
            <dl className="mt-4 grid gap-1.5 text-ink-2">
              <div className="flex gap-2">
                <dt className="sr-only">Tarih</dt>
                <dd>
                  <span className="font-semibold text-ink">{fmtDateTime(e.starts_at, e.timezone)}</span>
                  {e.ends_at && <> – {fmtTime(e.ends_at, e.timezone)}</>} <span className="text-ink-3">({tzShort(e.starts_at, e.timezone)}, {e.timezone})</span>
                </dd>
              </div>
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">Yer</dt>
                {e.is_online ? <Globe2 className="h-4 w-4" aria-hidden /> : <MapPin className="h-4 w-4" aria-hidden />}
                <dd>{placeText(e)}</dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-col gap-2 md:w-64">
            {e.registration_url ? (
              <a href={e.registration_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                Kayıt sayfasına git <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            ) : (
              <p className="text-sm text-ink-3">Kayıt bağlantısı yok.</p>
            )}
            <button
              className={`btn ${saved ? "btn-secondary border-brand text-brand" : "btn-secondary"}`}
              aria-pressed={!!saved}
              onClick={() => act((s) => (saved ? s.unsaveEvent(e.id) : s.saveEvent(e.id).then(() => undefined)), saved ? "Kayıttan çıkarıldı." : "Etkinlik kaydedildi.")}
            >
              {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />} {saved ? "Kaydedildi" : "Kaydet"}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => downloadText(`${e.title}.ics`, eventToIcs(e, APP_URL))}>
                <CalendarPlus className="h-4 w-4" aria-hidden /> Takvime ekle
              </button>
              <button className="btn btn-ghost btn-sm" onClick={share}>
                <Share2 className="h-4 w-4" aria-hidden /> Paylaş
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-sunk px-5 py-3 text-sm sm:px-6">
          <p className="text-ink-2">
            Kaynak:{" "}
            {e.source_url ? (
              <a href={e.source_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">{e.source_name}</a>
            ) : (
              <span className="font-semibold">{e.source_name}</span>
            )}
            {" · "}Son doğrulama: {e.last_verified_at ? fmtDate(e.last_verified_at) : "bilinmiyor"}
            {isStale(e) && <span className="ml-1 font-semibold text-wait">(bilgi eski olabilir)</span>}
          </p>
          <label className="flex items-center gap-2">
            <span className="font-semibold">Durumum</span>
            <select
              className="input min-h-9 w-auto py-1"
              value={saved?.attendance_status ?? ""}
              onChange={(ev) => act((s) => s.updateSaved(e.id, { attendance_status: ev.target.value as AttendanceStatus }), "Durum güncellendi.")}
            >
              {!saved && <option value="">Seç</option>}
              {(Object.keys(ATTENDANCE) as AttendanceStatus[]).map((k) => <option key={k} value={k}>{ATTENDANCE[k]}</option>)}
            </select>
          </label>
        </div>
      </header>

      {(past || saved?.attendance_status === "attended") && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-brand/30 bg-brand-wash p-4">
          <div>
            <h2 className="text-[1.2rem] font-medium">Etkinlik sonrası</h2>
            <p className="text-sm text-ink-2">Tanıştığın kişileri ekle, kısa bir not al ve takip tarihini belirle. Bağlantı en çok ilk 48 saatte sıcak kalır.</p>
          </div>
          <button
            className="btn btn-primary"
            onClick={async () => {
              if (saved?.attendance_status !== "attended") await act((s) => s.updateSaved(e.id, { attendance_status: "attended" }));
              setMetOpen(true);
            }}
          >
            <UserPlus className="h-4 w-4" aria-hidden /> {saved?.attendance_status === "attended" ? "Tanıştıklarını ekle" : "Katıldım, tanıştıklarımı ekle"}
          </button>
        </section>
      )}

      <div className="mt-6">
        <Tabs<Section>
          label="Etkinlik bölümleri"
          value={section}
          onChange={setSection}
          tabs={[
            { key: "overview", label: "Genel Bakış" },
            { key: "people", label: "Tanışılabilecek Kişiler", count: e.speakers.length },
            { key: "prep", label: "Hazırlık Planı" },
            { key: "notes", label: "Notlar", count: data.notes.length },
          ]}
        />
        <div className="pt-5" role="tabpanel">
          {section === "overview" && <Overview e={e} matchReasons={match?.reasons.map((r) => r.text) ?? []} />}
          {section === "people" && <People e={e} people={data.people} onCompose={setComposer} />}
          {section === "prep" && <Prep e={e} saved={saved} />}
          {section === "notes" && <Notes eventId={e.id} notes={data.notes} />}
        </div>
      </div>

      <MessageComposer open={!!composer} target={composer} onClose={() => setComposer(null)} />
      <MetPeopleDialog open={metOpen} onClose={() => setMetOpen(false)} e={e} people={data.people} />
    </>
  );
}

function Overview({ e, matchReasons }: { e: EventItem; matchReasons: string[] }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="max-w-[68ch]">
        <h2 className="text-[1.2rem] font-medium">Açıklama</h2>
        <p className="mt-1 whitespace-pre-line text-ink-2">{e.description || "Kaynakta açıklama yayımlanmamış."}</p>
        <h2 className="mt-6 text-[1.2rem] font-medium">Hedef kitle</h2>
        <p className="mt-1 text-ink-2">{e.audience || "Kaynakta belirtilmemiş."}</p>
        {e.topics.length > 0 && (
          <>
            <h2 className="mt-6 text-[1.2rem] font-medium">Konular</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">{e.topics.map((t) => <li key={t} className="chip">{t}</li>)}</ul>
          </>
        )}
      </div>
      <div className="grid content-start gap-4">
        {!e.is_online && e.place_id && <EventMap e={e} />}
        <div className="panel p-4">
          <h2 className="text-[1.07rem] font-medium">Ücret ve kayıt</h2>
          <p className="mt-1 text-ink-2">{priceText(e)}</p>
          {e.is_free === false && <p className="mt-1 text-xs text-ink-3">Fiyat kaynaktan alınmıştır; güncel tutarı kayıt sayfasında kontrol et.</p>}
        </div>
        <div className="panel p-4">
          <h2 className="text-[1.07rem] font-medium">Neden uygun?</h2>
          {matchReasons.length ? (
            <ul className="mt-2 grid gap-1 text-sm text-ink-2">{matchReasons.map((r) => <li key={r}>• {r}</li>)}</ul>
          ) : (
            <p className="mt-1 text-sm text-ink-2">Profilinle belirgin bir eşleşme bulunamadı.</p>
          )}
          <p className="mt-2 text-xs text-ink-3">Bu bir öneridir: hedef, sektör, ilgi alanı, konum ve tarih eşleşmesine göre hesaplanır.</p>
        </div>
      </div>
    </div>
  );
}

function People({ e, people, onCompose }: { e: EventItem; people: Person[]; onCompose: (t: ComposerTarget) => void }) {
  const { profile } = useApp();
  const act = useAction();
  return (
    <div className="grid gap-4">
      <p className="flex items-start gap-2 rounded-[var(--radius-control)] bg-sunk p-3 text-sm text-ink-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Bu etkinliğin katılımcı listesi kamuya açık değil. Yalnız kaynakta açıkça yayımlanan konuşmacılar ve yalnız yayımlanan bilgileri gösteriliyor; eksik bilgiler tahmin edilmez.
      </p>
      {e.speakers.length === 0 ? (
        <EmptyState title="Yayımlanmış konuşmacı yok">
          Etkinlikte tanıştığın kişileri sonradan “Tanıştıklarını ekle” ile kişilerine kaydedebilirsin.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {e.speakers.map((sp) => {
            const existing = people.find((p) => p.speaker_id === sp.id);
            return (
              <li key={sp.id} className="panel flex flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={sp.name} src={sp.photo_url} size={44} />
                  <div className="min-w-0">
                    <h3 className="text-[1.12rem] font-medium">{sp.name}</h3>
                    <p className="text-sm text-ink-2">{[sp.job_title, sp.company].filter(Boolean).join(", ") || <span className="text-ink-3">Rol ve şirket bilgisi kaynakta yok</span>}</p>
                    <p className="mt-0.5 text-xs">
                      {sp.public_profile_url && (
                        <a href={sp.public_profile_url} target="_blank" rel="noopener noreferrer" className="mr-3 font-semibold text-brand hover:underline">Açık profil</a>
                      )}
                      {sp.source_url && (
                        <a href={sp.source_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">Kaynak</a>
                      )}
                    </p>
                  </div>
                </div>
                {sp.bio && <p className="text-sm text-ink-2">{sp.bio}</p>}
                <div className="rounded-[var(--radius-control)] bg-brand-wash/60 p-3 text-sm">
                  <p className="font-semibold text-brand-ink">Neden tanışmalıyım?</p>
                  <ul className="mt-1 grid gap-1 text-ink-2">{speakerReasons(sp, e, profile).map((r) => <li key={r}>{r}</li>)}</ul>
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  <button className="btn btn-primary btn-sm" onClick={() => onCompose({ kind: "speaker", speaker: sp, event: e })}>
                    <MessageSquarePlus className="h-4 w-4" aria-hidden /> Mesaj taslağı oluştur
                  </button>
                  {existing ? (
                    <Link href={`/people/${existing.id}`} className="btn btn-ghost btn-sm">
                      <UserRoundCheck className="h-4 w-4" aria-hidden /> Kişilerinde
                    </Link>
                  ) : (
                    <button className="btn btn-secondary btn-sm" onClick={() => act((s) => s.createPerson(speakerToPerson(sp, e)), `${sp.name} kişilerine eklendi.`)}>
                      <UserPlus className="h-4 w-4" aria-hidden /> Kişilerime ekle
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function speakerToPerson(sp: EventSpeaker, e: EventItem, met = false) {
  return {
    full_name: sp.name,
    job_title: sp.job_title,
    company: sp.company,
    public_profile_url: sp.public_profile_url,
    source: `Konuşmacı: ${e.title}`,
    speaker_id: sp.id,
    met_at_event_id: met ? e.id : null,
    met_at: met ? e.starts_at : null,
    status: "new" as const,
  };
}

function Prep({ e, saved }: { e: EventItem; saved: SavedEvent | null }) {
  const { profile } = useApp();
  const act = useAction();
  const aims = prepAims(e, profile);
  const list = saved?.prep_checklist ?? {};
  const done = PREP_CHECKLIST.filter((c) => list[c.key]).length;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="grid content-start gap-4">
        <div>
          <h2 className="text-[1.2rem] font-medium">Senin hedeflerin</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {(profile?.networking_goals ?? []).map((g) => <li key={g} className="chip chip-brand">{g === "custom" ? "Özel hedef" : goalLabel(g)}</li>)}
          </ul>
        </div>
        <div>
          <h2 className="text-[1.2rem] font-medium">Bu etkinlik için önerilen amaçlar</h2>
          <ol className="mt-2 grid gap-2">
            {aims.map((a, i) => (
              <li key={a} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-on-brand">{i + 1}</span>
                <span className="text-ink-2">{a}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <fieldset className="panel p-4">
        <legend className="sr-only">Hazırlık kontrol listesi</legend>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[1.2rem] font-medium">Kontrol listesi</h2>
          <span className="text-sm text-ink-3">{done}/{PREP_CHECKLIST.length}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunk">
          <div className="h-full bg-ok transition-[width]" style={{ width: `${(done / PREP_CHECKLIST.length) * 100}%` }} />
        </div>
        <ul className="mt-3 grid gap-1">
          {PREP_CHECKLIST.map((c) => (
            <li key={c.key}>
              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] p-2 hover:bg-sunk">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[var(--color-ok)]"
                  checked={!!list[c.key]}
                  onChange={(ev) => act((s) => s.updateSaved(e.id, { prep_checklist: { ...list, [c.key]: ev.target.checked } }))}
                />
                <span className={list[c.key] ? "text-ink-3 line-through" : ""}>{c.label}</span>
              </label>
            </li>
          ))}
        </ul>
        {!saved && <p className="mt-2 text-xs text-ink-3">İşaretlediğinde etkinlik otomatik olarak kaydedilir.</p>}
      </fieldset>
    </div>
  );
}

function Notes({ eventId, notes }: { eventId: string; notes: { id: string; phase: "before" | "after"; note: string; created_at: string }[] }) {
  const act = useAction();
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"before" | "after">("before");
  async function add(ev: FormEvent) {
    ev.preventDefault();
    if (!text.trim()) return;
    const r = await act((s) => s.addEventNote(eventId, phase, text.trim()), "Not kaydedildi.");
    if (r) setText("");
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <form onSubmit={add} className="panel grid gap-3 p-4 lg:order-2 lg:self-start">
        <Field label="Yeni not" htmlFor="en-text" hint="Notların yalnız sana görünür.">
          <textarea id="en-text" className="input" rows={4} value={text} onChange={(ev) => setText(ev.target.value)} maxLength={4000} />
        </Field>
        <div className="flex items-center gap-2">
          <select aria-label="Not zamanı" className="input w-auto" value={phase} onChange={(ev) => setPhase(ev.target.value as "before" | "after")}>
            <option value="before">Etkinlik öncesi</option>
            <option value="after">Etkinlik sonrası</option>
          </select>
          <button className="btn btn-primary ml-auto" disabled={!text.trim()}>Notu kaydet</button>
        </div>
      </form>
      <div className="lg:order-1">
        {notes.length === 0 ? (
          <EmptyState title="Henüz not yok">Konuşmacılara soracağın soruları veya etkinlikten aklında kalanları buraya yaz.</EmptyState>
        ) : (
          <ul className="grid gap-3">
            {notes.map((n) => (
              <li key={n.id} className="panel p-4">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="chip">{n.phase === "before" ? "Öncesi" : "Sonrası"}</span>
                  <span className="text-xs text-ink-3">{fmtDateTime(n.created_at)}</span>
                </div>
                <p className="whitespace-pre-line">{n.note}</p>
                <button className="btn btn-ghost btn-sm mt-2 text-alert" onClick={() => act((s) => s.deleteEventNote(n.id), "Not silindi.")}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Sil
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Post-event flow: pick speakers you met or add people manually, a short note and a follow-up date. */
function MetPeopleDialog({ open, onClose, e, people }: { open: boolean; onClose: () => void; e: EventItem; people: Person[] }) {
  const { store, refresh, toast, profile } = useApp();
  const [picked, setPicked] = useState<string[]>([]);
  const [manual, setManual] = useState<{ name: string; role: string; company: string }[]>([]);
  const [note, setNote] = useState("");
  const [due, setDue] = useState(() => toLocalInput(addDays(new Date(), 2, 10).toISOString()));
  const [busy, setBusy] = useState(false);
  const available = e.speakers.filter((sp) => !people.some((p) => p.speaker_id === sp.id && p.met_at_event_id === e.id));

  async function save() {
    const named = manual.filter((m) => m.name.trim());
    if (!picked.length && !named.length) return toast("En az bir kişi seç veya ekle.", "error");
    setBusy(true);
    try {
      const created: Person[] = [];
      for (const id of picked) {
        const sp = e.speakers.find((s) => s.id === id)!;
        const prev = people.find((p) => p.speaker_id === sp.id);
        created.push(prev ? await store.updatePerson(prev.id, { met_at_event_id: e.id, met_at: e.starts_at }) : await store.createPerson(speakerToPerson(sp, e, true)));
      }
      for (const m of named) {
        created.push(
          await store.createPerson({ full_name: m.name.trim(), job_title: m.role.trim() || null, company: m.company.trim() || null, source: `Tanışma: ${e.title}`, met_at_event_id: e.id, met_at: e.starts_at, status: "new" }),
        );
      }
      for (const p of created) {
        if (note.trim()) await store.addInteractionNote(p.id, note.trim(), e.id);
        await store.createFollowUp({ person_id: p.id, event_id: e.id, due_at: fromLocalInput(due), timezone: profile?.timezone ?? "Europe/Istanbul" });
      }
      refresh();
      toast(`${created.length} kişi eklendi ve takip planlandı.`);
      setPicked([]);
      setManual([]);
      setNote("");
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Kaydedilemedi.", "error");
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onClose={onClose} title="Tanıştıklarını ekle" description={e.title} wide>
      <div className="grid gap-5">
        {available.length > 0 && (
          <fieldset>
            <legend className="field-label">Konuşmacılardan tanıştıkların</legend>
            <div className="flex flex-wrap gap-2">
              {available.map((sp) => (
                <label key={sp.id} className="toggle-chip">
                  <input type="checkbox" className="sr-only" checked={picked.includes(sp.id)} onChange={() => setPicked((p) => (p.includes(sp.id) ? p.filter((x) => x !== sp.id) : [...p, sp.id]))} />
                  {sp.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset className="grid gap-2">
          <legend className="field-label">Listede olmayan biriyle mi tanıştın?</legend>
          {manual.map((m, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-3">
              <input aria-label="Ad soyad" className="input" placeholder="Ad soyad" value={m.name} onChange={(ev) => setManual((l) => l.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))} />
              <input aria-label="Rol" className="input" placeholder="Rol (isteğe bağlı)" value={m.role} onChange={(ev) => setManual((l) => l.map((x, j) => (j === i ? { ...x, role: ev.target.value } : x)))} />
              <input aria-label="Şirket" className="input" placeholder="Şirket (isteğe bağlı)" value={m.company} onChange={(ev) => setManual((l) => l.map((x, j) => (j === i ? { ...x, company: ev.target.value } : x)))} />
            </div>
          ))}
          <button type="button" className="btn btn-ghost btn-sm justify-self-start" onClick={() => setManual((l) => [...l, { name: "", role: "", company: "" }])}>
            <UserPlus className="h-4 w-4" aria-hidden /> Kişi ekle
          </button>
        </fieldset>
        <Field label="Kısa not" htmlFor="met-note" optional hint="Ne konuştunuz? Her kişinin özel notlarına eklenir; yalnız sen görürsün.">
          <textarea id="met-note" className="input" rows={3} value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={4000} />
        </Field>
        <Field label="Takip tarihi" htmlFor="met-due" hint={`Öneri: 2 gün sonra sabah. Saat dilimi: ${profile?.timezone}`}>
          <input id="met-due" type="datetime-local" className="input" value={due} onChange={(ev) => setDue(ev.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Kaydediliyor…" : "Kişileri ve takibi kaydet"}</button>
        </div>
      </div>
    </Dialog>
  );
}

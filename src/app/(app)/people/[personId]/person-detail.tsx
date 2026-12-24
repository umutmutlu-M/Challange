"use client";

import { Archive, ArchiveRestore, ArrowLeft, CalendarClock, CheckCircle2, ExternalLink, Mail, MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { MessageComposer } from "@/components/message-composer";
import { FollowUpDialog, PersonFormDialog } from "@/components/people/forms";
import { Avatar, EmptyState, ErrorState, ListSkeleton } from "@/components/ui";
import { CHANNELS, FOLLOW_UP_STATUS, PERSON_STATUS } from "@/lib/constants";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useAction, useApp, useData } from "@/lib/store/provider";
import type { FollowUp } from "@/lib/types";

export function PersonDetail() {
  const { personId } = useParams<{ personId: string }>();
  const router = useRouter();
  const { store, refresh, toast } = useApp();
  const act = useAction();
  const [editOpen, setEditOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [fu, setFu] = useState<{ open: boolean; item: FollowUp | null }>({ open: false, item: null });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [note, setNote] = useState("");

  const { data, error, reload } = useData(
    async (s) => {
      const person = await s.getPerson(personId);
      if (!person) return null;
      const [notes, followUps, drafts, event] = await Promise.all([
        s.listInteractionNotes(personId),
        s.listFollowUps().then((l) => l.filter((f) => f.person_id === personId)),
        s.listDrafts({ personId }),
        person.met_at_event_id ? s.getEvent(person.met_at_event_id) : Promise.resolve(null),
      ]);
      return { person, notes, followUps, drafts, event };
    },
    [personId],
  );

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data === undefined) return <ListSkeleton rows={3} height={140} />;
  if (data === null) {
    return (
      <EmptyState title="Kişi bulunamadı" action={<Link href="/people" className="btn btn-primary">Kişilere dön</Link>}>
        Bu kayıt silinmiş olabilir ya da sana ait değil.
      </EmptyState>
    );
  }

  const { person: p, notes, followUps, drafts, event } = data;
  const pending = followUps.filter((f) => f.status === "pending").sort((a, b) => a.due_at.localeCompare(b.due_at));
  const history = [
    ...notes.map((n) => ({ at: n.created_at, kind: "note" as const, text: n.note, id: n.id })),
    ...followUps.filter((f) => f.status !== "pending").map((f) => ({ at: f.completed_at ?? f.due_at, kind: "followup" as const, text: `${FOLLOW_UP_STATUS[f.status]}${f.note ? `: ${f.note}` : ""}`, id: f.id })),
    ...drafts.filter((d) => d.status === "sent").map((d) => ({ at: d.updated_at, kind: "sent" as const, text: `${CHANNELS.find((c) => c.key === d.channel)?.label} mesajı gönderildi`, id: d.id })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    const r = await act((s) => s.addInteractionNote(p.id, note.trim(), p.met_at_event_id), "Not eklendi.");
    if (r) setNote("");
  }

  async function remove() {
    try {
      await store.deletePerson(p.id);
      refresh();
      toast("Kişi ve ilgili notlar silindi.");
      router.replace("/people");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Silinemedi.", "error");
    }
  }

  return (
    <>
      <Link href="/people" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Kişiler
      </Link>

      <header className="panel flex flex-wrap items-start gap-4 p-5 sm:p-6">
        <Avatar name={p.full_name} size={76} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[2.15rem] font-normal leading-none">{p.full_name}</h1>
            <span className="chip">{PERSON_STATUS[p.status]}</span>
            {p.archived_at && <span className="chip chip-wait">Arşivde</span>}
          </div>
          <p className="text-ink-2">{[p.job_title, p.company].filter(Boolean).join(", ") || "Rol ve şirket bilgisi yok"}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {p.industry && (
              <div><dt className="inline text-ink-3">Sektör: </dt><dd className="inline">{p.industry}</dd></div>
            )}
            <div>
              <dt className="inline text-ink-3">Nerede tanışıldı: </dt>
              <dd className="inline">
                {event ? <Link href={`/events/${event.id}`} className="font-semibold text-brand hover:underline">{event.title}</Link> : p.source || "Belirtilmemiş"}
                {p.met_at && <> · {fmtDate(p.met_at)}</>}
              </dd>
            </div>
            <div><dt className="inline text-ink-3">Son temas: </dt><dd className="inline">{p.last_contacted_at ? fmtDate(p.last_contacted_at) : "Yok"}</dd></div>
            {p.email && (
              <div><dt className="sr-only">E-posta</dt><dd><a href={`mailto:${p.email}`} className="inline-flex items-center gap-1 text-brand hover:underline"><Mail className="h-3.5 w-3.5" aria-hidden />{p.email}</a></dd></div>
            )}
            {p.public_profile_url && (
              <div><dt className="sr-only">Profil</dt><dd><a href={p.public_profile_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">Profil bağlantısı <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></dd></div>
            )}
          </dl>
          {p.tags.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{p.tags.map((t) => <li key={t} className="chip">{t}</li>)}</ul>}
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col">
          <button className="btn btn-primary" onClick={() => setComposeOpen(true)}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden /> Mesaj taslağı oluştur
          </button>
          <button className="btn btn-secondary" onClick={() => setFu({ open: true, item: null })}>
            <CalendarClock className="h-4 w-4" aria-hidden /> Takip planla
          </button>
          <button className="btn btn-ghost" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" aria-hidden /> Düzenle
          </button>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="notes-h" className="grid content-start gap-4">
          <h2 id="notes-h" className="text-[1.38rem] font-medium">Özel notlar ve geçmiş</h2>
          <form onSubmit={addNote} className="panel grid gap-2 p-4">
            <label htmlFor="pn-note" className="field-label">Not ekle</label>
            <textarea id="pn-note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} placeholder="Ne konuştunuz? Bir sonraki adım ne?" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-3">Yalnız sen görebilirsin.</span>
              <button className="btn btn-primary btn-sm" disabled={!note.trim()}>Notu kaydet</button>
            </div>
          </form>
          {history.length === 0 ? (
            <p className="text-sm text-ink-2">Henüz not veya etkileşim yok.</p>
          ) : (
            <ol className="relative grid gap-3 border-l-2 border-line pl-5">
              {history.map((h) => (
                <li key={`${h.kind}-${h.id}`} className="relative">
                  <span className={`absolute -left-[1.72rem] top-1.5 h-3 w-3 rounded-full border-2 border-surface ${h.kind === "note" ? "bg-brand" : "bg-ok"}`} aria-hidden />
                  <p className="text-xs text-ink-3">{fmtDateTime(h.at)} · {h.kind === "note" ? "Not" : h.kind === "sent" ? "Mesaj" : "Takip"}</p>
                  <p className="whitespace-pre-line">{h.text}</p>
                  {h.kind === "note" && (
                    <button className="mt-1 text-xs font-semibold text-ink-3 hover:text-alert" onClick={() => act((s) => s.deleteInteractionNote(h.id), "Not silindi.")}>
                      Notu sil
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <aside className="grid content-start gap-4">
          <section className="panel p-4" aria-labelledby="fu-h">
            <h2 id="fu-h" className="text-[1.16rem] font-medium">Sonraki takip</h2>
            {pending.length === 0 ? (
              <p className="mt-1 text-sm text-ink-2">Planlanmış takip yok.</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {pending.map((f) => (
                  <li key={f.id} className="rounded-[var(--radius-control)] border border-line p-3">
                    <p className="font-semibold">{fmtDateTime(f.due_at, f.timezone)}</p>
                    {f.note && <p className="text-sm text-ink-2">{f.note}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button className="btn btn-secondary btn-sm" onClick={() => act((s) => s.updateFollowUp(f.id, { status: "done", completed_at: new Date().toISOString() }), "Takip tamamlandı.")}>
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Tamamlandı
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setFu({ open: true, item: f })}>Tarih değiştir</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-4" aria-labelledby="dr-h">
            <h2 id="dr-h" className="text-[1.16rem] font-medium">Mesaj taslakları</h2>
            {drafts.length === 0 ? (
              <p className="mt-1 text-sm text-ink-2">Kayıtlı taslak yok.</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {drafts.map((d) => (
                  <li key={d.id} className="rounded-[var(--radius-control)] border border-line p-3 text-sm">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="chip">{CHANNELS.find((c) => c.key === d.channel)?.label}</span>
                      <span className={`chip ${d.status === "sent" ? "chip-ok" : ""}`}>{d.status === "sent" ? "Gönderildi" : "Taslak"}</span>
                    </div>
                    <p className="line-clamp-3 whitespace-pre-line text-ink-2">{d.content}</p>
                    <div className="mt-2 flex gap-2">
                      <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(d.content).then(() => toast("Kopyalandı."))}>Kopyala</button>
                      <button className="btn btn-ghost btn-sm text-alert" onClick={() => act((s) => s.deleteDraft(d.id), "Taslak silindi.")}>Sil</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel grid gap-2 p-4" aria-label="Kayıt işlemleri">
            <button
              className="btn btn-secondary"
              onClick={() => act((s) => s.updatePerson(p.id, { archived_at: p.archived_at ? null : new Date().toISOString() }), p.archived_at ? "Arşivden çıkarıldı." : "Arşivlendi.")}
            >
              {p.archived_at ? <ArchiveRestore className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />} {p.archived_at ? "Arşivden çıkar" : "Arşivle"}
            </button>
            {confirmDelete ? (
              <div className="rounded-[var(--radius-control)] border border-alert/30 bg-alert-wash p-3 text-sm">
                <p className="font-semibold text-alert">Kişi, notları, takipleri ve taslakları kalıcı olarak silinsin mi?</p>
                <div className="mt-2 flex gap-2">
                  <button className="btn btn-danger btn-sm" onClick={remove}>Kalıcı olarak sil</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>Vazgeç</button>
                </div>
              </div>
            ) : (
              <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" aria-hidden /> Sil
              </button>
            )}
          </section>
        </aside>
      </div>

      <PersonFormDialog open={editOpen} onClose={() => setEditOpen(false)} person={p} />
      <MessageComposer open={composeOpen} onClose={() => setComposeOpen(false)} target={{ kind: "person", person: p, event }} />
      {fu.open && <FollowUpDialog open onClose={() => setFu({ open: false, item: null })} personId={p.id} eventId={p.met_at_event_id} followUp={fu.item} />}
    </>
  );
}

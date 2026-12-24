"use client";

import { Check, Copy, RefreshCw, Save, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog, Field, Spinner } from "@/components/ui";
import { CHANNELS, GOALS, TONES, goalLabel } from "@/lib/constants";
import { templateDraft, type DraftRequest, type DraftResult } from "@/lib/drafts";
import { useAction, useApp, useData } from "@/lib/store/provider";
import type { DraftChannel, DraftTone, EventItem, EventSpeaker, MessageDraft, Person } from "@/lib/types";

async function requestDraft(req: DraftRequest): Promise<DraftResult> {
  try {
    const res = await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
    const body = (await res.json()) as DraftResult & { error?: string };
    if (!res.ok) throw new Error(body.error ?? "Taslak oluşturulamadı.");
    return body;
  } catch (e) {
    return { ...templateDraft(req), notice: e instanceof Error ? `${e.message} Şablon taslak gösteriliyor.` : undefined };
  }
}

export type ComposerTarget =
  | { kind: "speaker"; speaker: EventSpeaker; event: EventItem }
  | { kind: "person"; person: Person; event?: EventItem | null };

export function MessageComposer({ open, onClose, target }: { open: boolean; onClose: () => void; target: ComposerTarget | null }) {
  return (
    <Dialog open={open && !!target} onClose={onClose} title="Mesaj taslağı" description="Taslağı sen düzenler ve kendi seçtiğin kanaldan gönderirsin. Uygulama senin adına mesaj göndermez." wide>
      {target && <ComposerBody key={target.kind === "speaker" ? target.speaker.id : target.person.id} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function ComposerBody({ target, onClose }: { target: ComposerTarget; onClose: () => void }) {
  const { profile, toast } = useApp();
  const act = useAction();
  const recipient = target.kind === "speaker" ? target.speaker : target.person;
  const recipientName = target.kind === "speaker" ? target.speaker.name : target.person.full_name;
  const event = target.event ?? null;
  const personId = target.kind === "person" ? target.person.id : null;

  const notes = useData((s) => (personId ? s.listInteractionNotes(personId) : Promise.resolve([])), [personId]);

  const goalOptions = (profile?.networking_goals ?? []).filter((g) => g !== "custom");
  const [channel, setChannel] = useState<DraftChannel>("linkedin");
  const [tone, setTone] = useState<DraftTone>("warm");
  const [goal, setGoal] = useState<string>(goalOptions[0] ? goalLabel(goalOptions[0]) : profile?.goal_note || "Tanışmak ve fikir alışverişi yapmak");
  const [useNotes, setUseNotes] = useState(false);
  const [variant, setVariant] = useState(0);
  const [result, setResult] = useState<DraftResult | null>(null);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(true);
  const [saved, setSaved] = useState<MessageDraft | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const relation: DraftRequest["relation"] =
    target.kind === "person" && (target.person.met_at || target.person.met_at_event_id) ? "after_meeting" : "before_event";

  function buildRequest(v: number): DraftRequest {
    const noteText = useNotes ? (notes.data ?? []).slice(0, 3).map((n) => n.note).join(" | ") : null;
    return {
      relation,
      recipient: { name: recipientName, job_title: recipient.job_title, company: recipient.company },
      event: event ? { title: event.title, starts_at: event.starts_at, timezone: event.timezone } : null,
      sender: { display_name: profile?.display_name ?? "", job_title: profile?.job_title, company: profile?.company },
      goal,
      tone,
      channel,
      context: noteText,
      variant: v,
    };
  }

  function applyResult(r: DraftResult) {
    setResult(r);
    setContent(r.content);
    setBusy(false);
  }

  async function generate(v = variant) {
    setBusy(true);
    setSaved(null);
    applyResult(await requestDraft(buildRequest(v)));
  }

  // First draft when the composer opens; state is only set once the request settles.
  const firstRequest = useRef(buildRequest(0));
  useEffect(() => {
    let alive = true;
    requestDraft(firstRequest.current).then((r) => {
      if (alive) applyResult(r);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function save(status: MessageDraft["status"] = "draft") {
    const draft = saved
      ? await act((s) => s.updateDraft(saved.id, { content, tone, channel, status }))
      : await act((s) =>
          s.saveDraft({
            content,
            tone,
            channel,
            status,
            person_id: personId,
            speaker_id: target.kind === "speaker" ? target.speaker.id : (target.person.speaker_id ?? null),
            event_id: event?.id ?? null,
          }),
        );
    if (draft) {
      setSaved(draft);
      toast(status === "sent" ? "Gönderildi olarak işaretlendi." : "Taslak kaydedildi.");
    }
    return draft;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Kopyalanamadı. Metni seçip elle kopyalayabilirsin.", "error");
    }
  }

  const tooLong = channel === "linkedin" && content.length > 300;

  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-2 rounded-[var(--radius-control)] bg-sunk p-3 text-sm sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-ink-3">Kime</dt>
          <dd className="font-semibold">
            {recipientName}
            {(recipient.job_title || recipient.company) && <span className="block font-normal text-ink-2">{[recipient.job_title, recipient.company].filter(Boolean).join(", ")}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-ink-3">Etkinlik bağlamı</dt>
          <dd className="font-semibold">{event?.title ?? "Yok"}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Durum</dt>
          <dd className="font-semibold">{relation === "after_meeting" ? "Tanıştınız, takip mesajı" : "İlk temas"}</dd>
        </div>
      </dl>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Field label="Kanal" htmlFor="mc-channel" hint="Gönderimi sen yaparsın">
          <select id="mc-channel" className="input" value={channel} onChange={(e) => setChannel(e.target.value as DraftChannel)}>
            {CHANNELS.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Ton" htmlFor="mc-tone" hint={TONES.find((t) => t.key === tone)?.hint}>
          <select id="mc-tone" className="input" value={tone} onChange={(e) => setTone(e.target.value as DraftTone)}>
            {TONES.map((t) => (
              <option key={t.key} value={t.key}>{t.label}</option>
            ))}
          </select>
        </Field>
        <div className="col-span-2 sm:col-span-1">
        <Field label="Amacın" htmlFor="mc-goal">
          <input id="mc-goal" className="input" list="mc-goal-list" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={200} />
          <datalist id="mc-goal-list">
            {GOALS.filter((g) => g.key !== "custom").map((g) => (
              <option key={g.key} value={g.label} />
            ))}
          </datalist>
        </Field>
        </div>
      </div>

      {personId && (notes.data?.length ?? 0) > 0 &&
        (profile?.ai_notes_consent ? (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-brand)]" checked={useNotes} onChange={(e) => setUseNotes(e.target.checked)} />
            <span>
              Özel notlarımı bu taslakta kullan
              <span className="block text-ink-3">Son 3 notun yalnız bu taslağı üretmek için yapay zekâ sağlayıcısına gönderilir.</span>
            </span>
          </label>
        ) : (
          <p className="text-sm text-ink-3">
            Özel notların taslağa eklenmiyor. Eklemek istersen Tercihler sayfasından notlarının yapay zekâ ile kullanılmasına izin verebilirsin.
          </p>
        ))}

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="mc-content" className="field-label mb-0">Taslak</label>
          {result && (
            <span className={`chip ${result.source === "ai" ? "chip-brand" : ""}`}>
              {result.source === "ai" ? <><Sparkles className="h-3 w-3" aria-hidden /> Yapay zekâ taslağı</> : "Şablon taslak"}
            </span>
          )}
        </div>
        {busy && !content ? (
          <div className="skeleton h-40" aria-label="Taslak hazırlanıyor" />
        ) : (
          <textarea
            id="mc-content"
            className="input min-h-44"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            aria-describedby="mc-basis"
          />
        )}
        <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-ink-3">
          <span>{content.length} karakter</span>
          {tooLong && <span className="text-wait">LinkedIn bağlantı notları için 300 karakteri aşıyor; kısaltmayı düşün.</span>}
        </div>
        {result?.notice && <p className="mt-2 text-sm text-wait">{result.notice}</p>}
        {result && (
          <div id="mc-basis" className="mt-3 text-sm">
            <p className="font-semibold">Kişiselleştirme dayanağı</p>
            <ul className="mt-1 list-disc pl-5 text-ink-2">
              {result.basis.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-ink-3">Taslak yalnız bu bilgilere dayanır. Göndermeden önce doğruluğunu kontrol et.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <button
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => {
            const v = variant + 1;
            setVariant(v);
            void generate(v);
          }}
        >
          {busy ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden />} Yeniden üret
        </button>
        <button className="btn btn-secondary" onClick={copy} disabled={!content}>
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {copied ? "Kopyalandı" : "Kopyala"}
        </button>
        <button className="btn btn-secondary" onClick={() => save("draft")} disabled={!content}>
          <Save className="h-4 w-4" aria-hidden /> Taslak olarak kaydet
        </button>
        <div className="ml-auto">
          {confirmSent ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Bu mesajı kendi kanalından gönderdin mi?</span>
              <button
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const d = await save("sent");
                  setConfirmSent(false);
                  if (d) onClose();
                }}
              >
                Evet, gönderdim
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmSent(false)}>Vazgeç</button>
            </div>
          ) : (
            <button className="btn btn-ghost" onClick={() => setConfirmSent(true)} disabled={!content}>
              Gönderildi olarak işaretle
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

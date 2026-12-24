"use client";

import { useState, type FormEvent } from "react";
import { Dialog, Field } from "@/components/ui";
import { INDUSTRIES, PERSON_STATUS } from "@/lib/constants";
import { addDays, fromLocalInput, toLocalInput } from "@/lib/format";
import { useAction, useApp, useData } from "@/lib/store/provider";
import type { FollowUp, Person, PersonStatus } from "@/lib/types";

const emailOk = (e: string) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const urlOk = (u: string) => !u || /^https?:\/\/\S+$/i.test(u);

export function PersonFormDialog({ open, onClose, person, onSaved }: { open: boolean; onClose: () => void; person?: Person | null; onSaved?: (p: Person) => void }) {
  const act = useAction();
  const events = useData((s) => s.listEvents(), []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (!v("full_name")) errs.full_name = "Ad soyad gerekli.";
    if (!emailOk(v("email"))) errs.email = "Geçerli bir e-posta yaz veya boş bırak.";
    if (!urlOk(v("public_profile_url"))) errs.public_profile_url = "Bağlantı http:// veya https:// ile başlamalı.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const metEvent = v("met_at_event_id");
    const ev = events.data?.find((x) => x.id === metEvent);
    const input = {
      full_name: v("full_name"),
      job_title: v("job_title") || null,
      company: v("company") || null,
      industry: v("industry") || null,
      email: v("email") || null,
      public_profile_url: v("public_profile_url") || null,
      source: v("source") || null,
      met_at_event_id: metEvent || null,
      met_at: metEvent ? (person?.met_at_event_id === metEvent ? person.met_at : ev?.starts_at ?? null) : null,
      status: (v("status") || "new") as PersonStatus,
      tags: v("tags").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
    };
    setBusy(true);
    const saved = await act((s) => (person ? s.updatePerson(person.id, input) : s.createPerson(input)), person ? "Kişi güncellendi." : "Kişi eklendi.");
    setBusy(false);
    if (saved) {
      onSaved?.(saved);
      onClose();
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={person ? "Kişiyi düzenle" : "Kişi ekle"} description="Kişi kayıtların ve notların yalnız sana görünür." wide>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Ad soyad" htmlFor="pf-name" error={errors.full_name}>
          <input id="pf-name" name="full_name" className="input" defaultValue={person?.full_name} maxLength={120} aria-invalid={!!errors.full_name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Rol / ünvan" htmlFor="pf-role" optional>
            <input id="pf-role" name="job_title" className="input" defaultValue={person?.job_title ?? ""} />
          </Field>
          <Field label="Şirket" htmlFor="pf-company" optional>
            <input id="pf-company" name="company" className="input" defaultValue={person?.company ?? ""} />
          </Field>
          <Field label="Sektör" htmlFor="pf-industry" optional>
            <select id="pf-industry" name="industry" className="input" defaultValue={person?.industry ?? ""}>
              <option value="">Seç</option>
              {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
            </select>
          </Field>
          <Field label="Durum" htmlFor="pf-status">
            <select id="pf-status" name="status" className="input" defaultValue={person?.status ?? "new"}>
              {(Object.keys(PERSON_STATUS) as PersonStatus[]).map((k) => <option key={k} value={k}>{PERSON_STATUS[k]}</option>)}
            </select>
          </Field>
          <Field label="E-posta" htmlFor="pf-email" optional error={errors.email}>
            <input id="pf-email" name="email" type="email" className="input" defaultValue={person?.email ?? ""} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Web / profil bağlantısı" htmlFor="pf-url" optional error={errors.public_profile_url}>
            <input id="pf-url" name="public_profile_url" type="url" className="input" defaultValue={person?.public_profile_url ?? ""} placeholder="https://" aria-invalid={!!errors.public_profile_url} />
          </Field>
          <Field label="Nerede tanıştınız?" htmlFor="pf-event" optional>
            <select id="pf-event" name="met_at_event_id" className="input" defaultValue={person?.met_at_event_id ?? ""}>
              <option value="">Etkinlik seç</option>
              {(events.data ?? []).map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
            </select>
          </Field>
          <Field label="Kaynak" htmlFor="pf-source" optional hint="ör. Tavsiye, LinkedIn, konferans">
            <input id="pf-source" name="source" className="input" defaultValue={person?.source ?? ""} />
          </Field>
        </div>
        <Field label="Etiketler" htmlFor="pf-tags" optional hint="Virgülle ayır, ör. yatırımcı, sıcak">
          <input id="pf-tags" name="tags" className="input" defaultValue={person?.tags.join(", ") ?? ""} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Kaydediliyor…" : person ? "Değişiklikleri kaydet" : "Kişiyi ekle"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function FollowUpDialog({
  open,
  onClose,
  personId,
  eventId,
  followUp,
}: {
  open: boolean;
  onClose: () => void;
  personId: string;
  eventId?: string | null;
  followUp?: FollowUp | null;
}) {
  const { profile } = useApp();
  const act = useAction();
  const [due, setDue] = useState(() => toLocalInput(followUp?.due_at ?? addDays(new Date(), 2, 10).toISOString()));
  const [note, setNote] = useState(followUp?.note ?? "");
  const [busy, setBusy] = useState(false);
  const tz = followUp?.timezone ?? profile?.timezone ?? "Europe/Istanbul";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!due) return;
    setBusy(true);
    const r = await act(
      (s) =>
        followUp
          ? s.updateFollowUp(followUp.id, { due_at: fromLocalInput(due), note: note.trim() || null })
          : s.createFollowUp({ person_id: personId, event_id: eventId ?? null, due_at: fromLocalInput(due), timezone: tz, note: note.trim() || null }),
      followUp ? "Takip güncellendi." : "Takip planlandı.",
    );
    setBusy(false);
    if (r) onClose();
  }

  const quick = [
    { label: "Yarın", d: 1 },
    { label: "2 gün sonra", d: 2 },
    { label: "1 hafta sonra", d: 7 },
  ];

  return (
    <Dialog open={open} onClose={onClose} title={followUp ? "Takibi düzenle" : "Takip planla"}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <button key={q.d} type="button" className="toggle-chip" onClick={() => setDue(toLocalInput(addDays(new Date(), q.d, 10).toISOString()))}>
              {q.label}
            </button>
          ))}
        </div>
        <Field label="Hatırlatma zamanı" htmlFor="fu-due" hint={`Saat dilimi: ${tz}`}>
          <input id="fu-due" type="datetime-local" className="input" value={due} onChange={(e) => setDue(e.target.value)} required />
        </Field>
        <Field label="Not" htmlFor="fu-note" optional hint="ör. Pilot proje teklifini sor">
          <textarea id="fu-note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Kaydediliyor…" : followUp ? "Kaydet" : "Takibi planla"}</button>
        </div>
      </form>
    </Dialog>
  );
}

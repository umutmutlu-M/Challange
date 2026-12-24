"use client";

// Supabase-backed store. Runs in the browser with the publishable key; every personal
// table is protected by RLS (see supabase/migrations), so a user can only ever read or
// write their own rows even if this code were modified.

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type {
  AppNotification,
  EventItem,
  EventNote,
  FollowUp,
  InteractionNote,
  MessageDraft,
  NewEventInput,
  NotificationPreferences,
  Person,
  PersonInput,
  Profile,
  SavedEvent,
  Subscription,
} from "@/lib/types";
import type { DataStore, DraftInput, FollowUpInput, SessionUser } from "./types";

const EVENT_SELECT = "*, event_topics(topic), event_speakers(*)";

type EventRow = Omit<EventItem, "topics" | "speakers"> & {
  event_topics: { topic: string }[] | null;
  event_speakers: EventItem["speakers"] | null;
};

function toEvent(r: EventRow): EventItem {
  const { event_topics, event_speakers, ...rest } = r;
  return { ...rest, topics: (event_topics ?? []).map((t) => t.topic), speakers: event_speakers ?? [] };
}

function check<T = unknown>(res: { data?: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(translateError(res.error.message));
  return res.data as T;
}

function translateError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-posta veya parola hatalı.";
  if (m.includes("email not confirmed")) return "E-posta adresin henüz doğrulanmadı. Gelen kutunu kontrol et.";
  if (m.includes("user already registered")) return "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.";
  if (m.includes("password should be")) return "Parola en az 8 karakter olmalı.";
  if (m.includes("profiles_username_key") || m.includes("duplicate key")) return "Bu değer zaten kullanılıyor (ör. kullanıcı adı).";
  if (m.includes("row-level security")) return "Bu kayıt üzerinde işlem yetkin yok.";
  if (m.includes("rate limit")) return "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.";
  return msg;
}

const toSession = (u: User | null | undefined): SessionUser | null =>
  u ? { id: u.id, email: u.email ?? "", email_verified: Boolean(u.email_confirmed_at) } : null;

export class SupabaseStore implements DataStore {
  readonly mode = "supabase" as const;
  private sb: SupabaseClient = getBrowserSupabase();

  private async uid(): Promise<string> {
    const { data } = await this.sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error("Oturum bulunamadı. Lütfen tekrar giriş yap.");
    return id;
  }

  // auth --------------------------------------------------------------------
  async getSessionUser() {
    const { data } = await this.sb.auth.getUser();
    return toSession(data.user);
  }
  onAuthChange(cb: (u: SessionUser | null) => void) {
    const { data } = this.sb.auth.onAuthStateChange((_e, session) => cb(toSession(session?.user)));
    return () => data.subscription.unsubscribe();
  }
  async signUp(email: string, password: string, displayName: string) {
    const res = await this.sb.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName }, emailRedirectTo: `${location.origin}/auth/callback?next=/onboarding` },
    });
    check(res);
    return { needsVerification: !res.data.session };
  }
  async signIn(email: string, password: string) {
    check(await this.sb.auth.signInWithPassword({ email, password }));
  }
  async signInWithGoogle() {
    check(await this.sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=/dashboard` } }));
  }
  async signOut() {
    await this.sb.auth.signOut();
  }
  async requestPasswordReset(email: string) {
    check(await this.sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/auth/reset-password` }));
  }
  async updatePassword(password: string) {
    check(await this.sb.auth.updateUser({ password }));
  }
  async resendVerification(email: string) {
    check(await this.sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=/onboarding` } }));
  }

  // profile -----------------------------------------------------------------
  async getProfile(): Promise<Profile> {
    const { data: u } = await this.sb.auth.getUser();
    if (!u.user) throw new Error("Oturum bulunamadı.");
    const row = check(await this.sb.from("profiles").select("*").eq("id", u.user.id).single());
    return { ...(row as Profile), email: u.user.email ?? "", email_verified: Boolean(u.user.email_confirmed_at) };
  }
  async updateProfile(patch: Partial<Profile>) {
    const rest: Partial<Profile> = { ...patch };
    for (const k of ["id", "email", "email_verified", "created_at", "updated_at"] as const) delete rest[k];
    const id = await this.uid();
    check(await this.sb.from("profiles").update(rest).eq("id", id));
    return this.getProfile();
  }

  async uploadAvatar(jpeg: Blob) {
    const id = await this.uid();
    const path = `${id}/avatar.jpg`;
    check(await this.sb.storage.from("avatars").upload(path, jpeg, { upsert: true, contentType: "image/jpeg" }));
    const { data } = this.sb.storage.from("avatars").getPublicUrl(path);
    return `${data.publicUrl}?v=${Date.now()}`;
  }

  // events ------------------------------------------------------------------
  async listEvents() {
    const rows = check(await this.sb.from("events").select(EVENT_SELECT).eq("status", "published").order("starts_at"));
    return (rows as EventRow[]).map(toEvent);
  }
  async getEvent(id: string) {
    const row = check(await this.sb.from("events").select(EVENT_SELECT).eq("id", id).maybeSingle());
    return row ? toEvent(row as EventRow) : null;
  }
  async createEvent(input: NewEventInput) {
    const uid = await this.uid();
    const { topics, ...fields } = input;
    const row = check(
      await this.sb
        .from("events")
        .insert({ ...fields, city: fields.is_online ? null : fields.city, place_id: fields.is_online ? null : fields.place_id ?? null, source_name: "Senin eklediğin etkinlik", source_url: fields.registration_url ?? null, last_verified_at: new Date().toISOString(), created_by: uid })
        .select("id")
        .single(),
    ) as { id: string };
    if (topics.length) check(await this.sb.from("event_topics").insert(topics.map((topic) => ({ event_id: row.id, topic }))));
    return (await this.getEvent(row.id))!;
  }
  async listSaved() {
    return check(await this.sb.from("saved_events").select("*")) as SavedEvent[];
  }
  async saveEvent(eventId: string, status: SavedEvent["attendance_status"] = "interested") {
    return check(
      await this.sb.from("saved_events").upsert({ event_id: eventId, attendance_status: status }, { onConflict: "user_id,event_id", ignoreDuplicates: false }).select().single(),
    ) as SavedEvent;
  }
  async unsaveEvent(eventId: string) {
    check(await this.sb.from("saved_events").delete().eq("event_id", eventId));
  }
  async updateSaved(eventId: string, patch: Partial<Pick<SavedEvent, "attendance_status" | "prep_checklist">>) {
    return check(await this.sb.from("saved_events").upsert({ event_id: eventId, ...patch }, { onConflict: "user_id,event_id" }).select().single()) as SavedEvent;
  }
  async listEventNotes(eventId: string) {
    return check(await this.sb.from("event_notes").select("*").eq("event_id", eventId).order("created_at", { ascending: false })) as EventNote[];
  }
  async addEventNote(eventId: string, phase: EventNote["phase"], note: string) {
    return check(await this.sb.from("event_notes").insert({ event_id: eventId, phase, note }).select().single()) as EventNote;
  }
  async deleteEventNote(id: string) {
    check(await this.sb.from("event_notes").delete().eq("id", id));
  }

  // people ------------------------------------------------------------------
  async listPeople() {
    return check(await this.sb.from("people").select("*").order("created_at", { ascending: false })) as Person[];
  }
  async getPerson(id: string) {
    return check(await this.sb.from("people").select("*").eq("id", id).maybeSingle()) as Person | null;
  }
  async createPerson(input: PersonInput) {
    return check(await this.sb.from("people").insert(input).select().single()) as Person;
  }
  async updatePerson(id: string, patch: Partial<PersonInput>) {
    return check(await this.sb.from("people").update(patch).eq("id", id).select().single()) as Person;
  }
  async deletePerson(id: string) {
    check(await this.sb.from("people").delete().eq("id", id));
  }
  async listInteractionNotes(personId: string) {
    return check(await this.sb.from("interaction_notes").select("*").eq("person_id", personId).order("created_at", { ascending: false })) as InteractionNote[];
  }
  async addInteractionNote(personId: string, note: string, eventId: string | null = null) {
    return check(await this.sb.from("interaction_notes").insert({ person_id: personId, note, event_id: eventId }).select().single()) as InteractionNote;
  }
  async deleteInteractionNote(id: string) {
    check(await this.sb.from("interaction_notes").delete().eq("id", id));
  }

  // follow-ups --------------------------------------------------------------
  async listFollowUps() {
    return check(await this.sb.from("follow_ups").select("*").order("due_at")) as FollowUp[];
  }
  async createFollowUp(input: FollowUpInput) {
    const f = check(await this.sb.from("follow_ups").insert(input).select().single()) as FollowUp;
    await this.sb.from("people").update({ status: "follow_up" }).eq("id", input.person_id).eq("status", "new");
    return f;
  }
  async updateFollowUp(id: string, patch: Partial<FollowUp>) {
    const f = check(await this.sb.from("follow_ups").update(patch).eq("id", id).select().single()) as FollowUp;
    if (patch.status === "done") {
      await this.sb.from("people").update({ last_contacted_at: new Date().toISOString() }).eq("id", f.person_id);
      await this.sb.from("people").update({ status: "contacted" }).eq("id", f.person_id).in("status", ["new", "follow_up"]);
    }
    return f;
  }
  async deleteFollowUp(id: string) {
    check(await this.sb.from("follow_ups").delete().eq("id", id));
  }

  // drafts ------------------------------------------------------------------
  async listDrafts(filter?: { personId?: string; speakerId?: string }) {
    let q = this.sb.from("message_drafts").select("*").order("updated_at", { ascending: false });
    if (filter?.personId) q = q.eq("person_id", filter.personId);
    if (filter?.speakerId) q = q.eq("speaker_id", filter.speakerId);
    return check(await q) as MessageDraft[];
  }
  async saveDraft(input: DraftInput) {
    return check(await this.sb.from("message_drafts").insert(input).select().single()) as MessageDraft;
  }
  async updateDraft(id: string, patch: Partial<MessageDraft>) {
    const d = check(await this.sb.from("message_drafts").update(patch).eq("id", id).select().single()) as MessageDraft;
    if (patch.status === "sent" && d.person_id) {
      await this.sb.from("people").update({ last_contacted_at: new Date().toISOString() }).eq("id", d.person_id);
      await this.sb.from("people").update({ status: "contacted" }).eq("id", d.person_id).eq("status", "new");
    }
    return d;
  }
  async deleteDraft(id: string) {
    check(await this.sb.from("message_drafts").delete().eq("id", id));
  }

  // notifications -----------------------------------------------------------
  async listNotifications() {
    return check(await this.sb.from("notifications").select("id,user_id,kind,title,body,link,related_id,read_at,created_at").order("created_at", { ascending: false }).limit(100)) as AppNotification[];
  }
  async markNotificationsRead(ids: string[] | "all") {
    let q = this.sb.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    if (ids !== "all") q = q.in("id", ids);
    check(await q);
  }
  async getNotificationPrefs() {
    return check(await this.sb.from("notification_preferences").select("*").single()) as NotificationPreferences;
  }
  async updateNotificationPrefs(patch: Partial<NotificationPreferences>) {
    const p = { ...patch };
    if (patch.email_opt_in === true) p.email_opt_in_at = new Date().toISOString();
    if (patch.email_opt_in === false) p.email_opt_in_at = null;
    const id = await this.uid();
    return check(await this.sb.from("notification_preferences").upsert({ user_id: id, ...p }).select().single()) as NotificationPreferences;
  }

  async getSubscription() {
    return check(await this.sb.from("subscriptions").select("user_id,status,trial_start,trial_end,current_period_end,cancel_at_period_end,price_id,has_payment_method").maybeSingle()) as Subscription | null;
  }

  // privacy -----------------------------------------------------------------
  async exportData() {
    const tables = ["profiles", "saved_events", "event_notes", "people", "interaction_notes", "follow_ups", "message_drafts", "notification_preferences", "notifications", "subscriptions"] as const;
    const out: Record<string, unknown> = { exported_at: new Date().toISOString(), mode: "supabase" };
    for (const t of tables) out[t] = check(await this.sb.from(t).select("*"));
    out.own_events = check(await this.sb.from("events").select(EVENT_SELECT).not("created_by", "is", null));
    return out;
  }
  async deleteAccount() {
    const res = await fetch("/api/account/delete", { method: "POST" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "Hesap silinemedi. Lütfen tekrar dene.");
    }
    await this.sb.auth.signOut();
  }
}

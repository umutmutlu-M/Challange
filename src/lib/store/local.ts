"use client";

// Demo-mode store: everything lives in this browser's localStorage. No passwords are
// stored and nothing leaves the device. Mirrors the ownership rules of the SQL schema.

import { buildDemoEvents } from "@/lib/seed-data";
import { PLAN } from "@/lib/constants";
import type {
  AppNotification,
  EventItem,
  EventNote,
  FollowUp,
  InteractionNote,
  MessageDraft,
  NotificationPreferences,
  Person,
  Profile,
  SavedEvent,
  Subscription,
} from "@/lib/types";
import type { DataStore, SessionUser } from "./types";

interface DemoUser {
  id: string;
  email: string;
  display_name: string;
}

interface UserData {
  profile: Profile;
  saved: SavedEvent[];
  eventNotes: EventNote[];
  customEvents: EventItem[];
  people: Person[];
  notes: InteractionNote[];
  followUps: FollowUp[];
  drafts: MessageDraft[];
  notifications: AppNotification[];
  prefs: NotificationPreferences;
  subscription: Subscription;
}

const USERS_KEY = "na.demo.users";
const SESSION_KEY = "na.demo.session";
const dataKey = (uid: string) => `na.demo.data.${uid}`;

const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export class AuthError extends Error {}
export class NotFoundError extends Error {}

function emptyData(u: DemoUser): UserData {
  const t = now();
  const trialEnd = new Date(Date.now() + PLAN.trialDays * 86_400_000).toISOString();
  return {
    profile: {
      id: u.id,
      email: u.email,
      email_verified: true,
      display_name: u.display_name,
      username: null,
      avatar_url: null,
      job_title: null,
      company: null,
      industry: null,
      city: null,
      country: null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Istanbul",
      bio: null,
      networking_goals: [],
      goal_note: null,
      interests: [],
      event_types: [],
      include_online: true,
      event_frequency: null,
      ai_notes_consent: false,
      onboarded_at: null,
      created_at: t,
      updated_at: t,
    },
    saved: [],
    eventNotes: [],
    customEvents: [],
    people: [],
    notes: [],
    followUps: [],
    drafts: [],
    notifications: [],
    prefs: {
      user_id: u.id,
      event_reminders: true,
      follow_up_reminders: true,
      product_updates: false,
      email_opt_in: false,
      email_opt_in_at: null,
    },
    subscription: {
      user_id: u.id,
      status: "trialing",
      trial_start: t,
      trial_end: trialEnd,
      current_period_end: null,
      cancel_at_period_end: false,
      price_id: null,
      has_payment_method: false,
    },
  };
}

export class LocalStore implements DataStore {
  readonly mode = "demo" as const;
  private listeners = new Set<(u: SessionUser | null) => void>();
  private catalog: EventItem[] | null = null;

  private users(): DemoUser[] {
    return read<DemoUser[]>(USERS_KEY, []);
  }
  private sessionUser(): DemoUser | null {
    const id = read<string | null>(SESSION_KEY, null);
    return this.users().find((u) => u.id === id) ?? null;
  }
  private requireUser(): DemoUser {
    const u = this.sessionUser();
    if (!u) throw new AuthError("Oturum bulunamadı. Lütfen tekrar giriş yap.");
    return u;
  }
  private data(): UserData {
    const u = this.requireUser();
    return read<UserData>(dataKey(u.id), emptyData(u));
  }
  private mutate<T>(fn: (d: UserData) => T): T {
    const u = this.requireUser();
    const d = read<UserData>(dataKey(u.id), emptyData(u));
    const result = fn(d);
    write(dataKey(u.id), d);
    return result;
  }
  private emit() {
    const u = this.sessionUser();
    const su = u ? { id: u.id, email: u.email, email_verified: true } : null;
    this.listeners.forEach((l) => l(su));
  }
  private allEvents(d?: UserData): EventItem[] {
    if (!this.catalog) this.catalog = buildDemoEvents();
    return [...this.catalog, ...(d?.customEvents ?? [])];
  }

  // auth --------------------------------------------------------------------
  async getSessionUser() {
    const u = this.sessionUser();
    return u ? { id: u.id, email: u.email, email_verified: true } : null;
  }
  onAuthChange(cb: (u: SessionUser | null) => void) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }
  async signUp(email: string, _password: string, displayName: string) {
    const users = this.users();
    const e = email.trim().toLowerCase();
    if (users.some((u) => u.email === e)) throw new AuthError("Bu e-posta ile zaten bir demo hesabı var. Giriş yapmayı dene.");
    const u: DemoUser = { id: uuid(), email: e, display_name: displayName.trim() };
    write(USERS_KEY, [...users, u]);
    write(dataKey(u.id), emptyData(u));
    write(SESSION_KEY, u.id);
    this.emit();
    return { needsVerification: false };
  }
  async signIn(email: string) {
    const u = this.users().find((x) => x.email === email.trim().toLowerCase());
    if (!u) throw new AuthError("Bu e-posta ile bir demo hesabı bulunamadı. Önce kayıt ol.");
    write(SESSION_KEY, u.id);
    this.emit();
  }
  async signInWithGoogle() {
    throw new AuthError("Google ile giriş demo modunda kullanılamaz. Supabase yapılandırıldığında açılır.");
  }
  async signOut() {
    localStorage.removeItem(SESSION_KEY);
    this.emit();
  }
  async requestPasswordReset() {
    /* demo: no e-mail is sent */
  }
  async updatePassword() {
    /* demo: passwords are not stored */
  }
  async resendVerification() {}

  // profile -----------------------------------------------------------------
  async getProfile() {
    return this.data().profile;
  }
  async updateProfile(patch: Partial<Profile>) {
    return this.mutate((d) => {
      if (patch.username) {
        const taken = this.users().some((u) => {
          if (u.id === d.profile.id) return false;
          const other = read<UserData | null>(dataKey(u.id), null);
          return other?.profile.username?.toLowerCase() === patch.username!.toLowerCase();
        });
        if (taken) throw new Error("Bu kullanıcı adı başka bir hesapta kullanılıyor.");
      }
      const rest = { ...patch };
      delete rest.id;
      delete rest.email;
      d.profile = { ...d.profile, ...rest, updated_at: now() };
      return d.profile;
    });
  }

  async uploadAvatar(_jpeg: Blob, dataUrl: string) {
    return dataUrl;
  }

  // events ------------------------------------------------------------------
  async listEvents() {
    return this.allEvents(this.data()).filter((e) => e.status === "published");
  }
  async getEvent(id: string) {
    return this.allEvents(this.data()).find((e) => e.id === id) ?? null;
  }
  async createEvent(input: import("@/lib/types").NewEventInput) {
    return this.mutate((d) => {
      const id = uuid();
      const ev: EventItem = {
        id,
        title: input.title,
        description: input.description ?? null,
        event_type: input.event_type,
        starts_at: input.starts_at,
        ends_at: input.ends_at ?? null,
        timezone: input.timezone,
        city: input.is_online ? null : input.city ?? null,
        country: input.country ?? null,
        venue: input.venue ?? null,
        place_id: input.is_online ? null : input.place_id ?? null,
        is_online: input.is_online,
        registration_url: input.registration_url ?? null,
        price_label: input.price_label ?? null,
        is_free: input.is_free ?? null,
        currency: null,
        audience: null,
        source_name: "Senin eklediğin etkinlik",
        source_url: input.registration_url ?? null,
        last_verified_at: now(),
        status: "published",
        created_by: d.profile.id,
        topics: input.topics,
        speakers: [],
      };
      d.customEvents.push(ev);
      return ev;
    });
  }
  async listSaved() {
    return this.data().saved;
  }
  async saveEvent(eventId: string, status: SavedEvent["attendance_status"] = "interested") {
    return this.mutate((d) => {
      const existing = d.saved.find((s) => s.event_id === eventId);
      if (existing) return existing;
      const s: SavedEvent = { id: uuid(), user_id: d.profile.id, event_id: eventId, saved_at: now(), attendance_status: status, prep_checklist: {} };
      d.saved.push(s);
      return s;
    });
  }
  async unsaveEvent(eventId: string) {
    this.mutate((d) => void (d.saved = d.saved.filter((s) => s.event_id !== eventId)));
  }
  async updateSaved(eventId: string, patch: Partial<Pick<SavedEvent, "attendance_status" | "prep_checklist">>) {
    return this.mutate((d) => {
      let s = d.saved.find((x) => x.event_id === eventId);
      if (!s) {
        s = { id: uuid(), user_id: d.profile.id, event_id: eventId, saved_at: now(), attendance_status: "interested", prep_checklist: {} };
        d.saved.push(s);
      }
      Object.assign(s, patch);
      return s;
    });
  }
  async listEventNotes(eventId: string) {
    return this.data().eventNotes.filter((n) => n.event_id === eventId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async addEventNote(eventId: string, phase: EventNote["phase"], note: string) {
    return this.mutate((d) => {
      const n: EventNote = { id: uuid(), user_id: d.profile.id, event_id: eventId, phase, note, created_at: now() };
      d.eventNotes.push(n);
      return n;
    });
  }
  async deleteEventNote(id: string) {
    this.mutate((d) => void (d.eventNotes = d.eventNotes.filter((n) => n.id !== id)));
  }

  // people ------------------------------------------------------------------
  async listPeople() {
    return [...this.data().people].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async getPerson(id: string) {
    return this.data().people.find((p) => p.id === id) ?? null;
  }
  async createPerson(input: import("@/lib/types").PersonInput) {
    return this.mutate((d) => {
      const t = now();
      const p: Person = {
        id: uuid(),
        user_id: d.profile.id,
        full_name: input.full_name,
        job_title: input.job_title ?? null,
        company: input.company ?? null,
        industry: input.industry ?? null,
        email: input.email ?? null,
        public_profile_url: input.public_profile_url ?? null,
        source: input.source ?? null,
        speaker_id: input.speaker_id ?? null,
        met_at_event_id: input.met_at_event_id ?? null,
        met_at: input.met_at ?? null,
        status: input.status ?? "new",
        tags: input.tags ?? [],
        last_contacted_at: input.last_contacted_at ?? null,
        archived_at: null,
        created_at: t,
        updated_at: t,
      };
      d.people.push(p);
      return p;
    });
  }
  async updatePerson(id: string, patch: Partial<import("@/lib/types").PersonInput>) {
    return this.mutate((d) => {
      const p = d.people.find((x) => x.id === id);
      if (!p) throw new NotFoundError("Kişi bulunamadı.");
      Object.assign(p, patch, { updated_at: now() });
      return p;
    });
  }
  async deletePerson(id: string) {
    this.mutate((d) => {
      d.people = d.people.filter((p) => p.id !== id);
      d.notes = d.notes.filter((n) => n.person_id !== id);
      d.followUps = d.followUps.filter((f) => f.person_id !== id);
      d.drafts = d.drafts.filter((x) => x.person_id !== id);
    });
  }
  async listInteractionNotes(personId: string) {
    return this.data().notes.filter((n) => n.person_id === personId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async addInteractionNote(personId: string, note: string, eventId: string | null = null) {
    return this.mutate((d) => {
      if (!d.people.some((p) => p.id === personId)) throw new NotFoundError("Kişi bulunamadı.");
      const n: InteractionNote = { id: uuid(), user_id: d.profile.id, person_id: personId, event_id: eventId, note, created_at: now() };
      d.notes.push(n);
      return n;
    });
  }
  async deleteInteractionNote(id: string) {
    this.mutate((d) => void (d.notes = d.notes.filter((n) => n.id !== id)));
  }

  // follow-ups --------------------------------------------------------------
  async listFollowUps() {
    return [...this.data().followUps].sort((a, b) => a.due_at.localeCompare(b.due_at));
  }
  async createFollowUp(input: import("./types").FollowUpInput) {
    return this.mutate((d) => {
      if (!d.people.some((p) => p.id === input.person_id)) throw new NotFoundError("Kişi bulunamadı.");
      const f: FollowUp = {
        id: uuid(),
        user_id: d.profile.id,
        person_id: input.person_id,
        event_id: input.event_id ?? null,
        due_at: input.due_at,
        timezone: input.timezone,
        status: "pending",
        message_draft: input.message_draft ?? null,
        note: input.note ?? null,
        completed_at: null,
        created_at: now(),
      };
      d.followUps.push(f);
      const p = d.people.find((x) => x.id === input.person_id);
      if (p && p.status === "new") p.status = "follow_up";
      return f;
    });
  }
  async updateFollowUp(id: string, patch: Partial<FollowUp>) {
    return this.mutate((d) => {
      const f = d.followUps.find((x) => x.id === id);
      if (!f) throw new NotFoundError("Takip bulunamadı.");
      Object.assign(f, patch);
      if (patch.status === "done") {
        const p = d.people.find((x) => x.id === f.person_id);
        if (p) {
          p.last_contacted_at = now();
          if (p.status === "new" || p.status === "follow_up") p.status = "contacted";
        }
      }
      return f;
    });
  }
  async deleteFollowUp(id: string) {
    this.mutate((d) => void (d.followUps = d.followUps.filter((f) => f.id !== id)));
  }

  // drafts ------------------------------------------------------------------
  async listDrafts(filter?: { personId?: string; speakerId?: string }) {
    return this.data()
      .drafts.filter((x) => (!filter?.personId || x.person_id === filter.personId) && (!filter?.speakerId || x.speaker_id === filter.speakerId))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }
  async saveDraft(input: import("./types").DraftInput) {
    return this.mutate((d) => {
      const t = now();
      const x: MessageDraft = {
        id: uuid(),
        user_id: d.profile.id,
        person_id: input.person_id ?? null,
        speaker_id: input.speaker_id ?? null,
        event_id: input.event_id ?? null,
        channel: input.channel,
        tone: input.tone,
        content: input.content,
        status: input.status ?? "draft",
        created_at: t,
        updated_at: t,
      };
      d.drafts.push(x);
      return x;
    });
  }
  async updateDraft(id: string, patch: Partial<MessageDraft>) {
    return this.mutate((d) => {
      const x = d.drafts.find((y) => y.id === id);
      if (!x) throw new NotFoundError("Taslak bulunamadı.");
      Object.assign(x, patch, { updated_at: now() });
      if (patch.status === "sent" && x.person_id) {
        const p = d.people.find((y) => y.id === x.person_id);
        if (p) {
          p.last_contacted_at = now();
          if (p.status === "new") p.status = "contacted";
        }
      }
      return x;
    });
  }
  async deleteDraft(id: string) {
    this.mutate((d) => void (d.drafts = d.drafts.filter((x) => x.id !== id)));
  }

  // notifications -----------------------------------------------------------
  /** Same rules as public.enqueue_due_notifications(), run lazily on read. */
  async listNotifications() {
    return this.mutate((d) => {
      const soon = Date.now() + 3_600_000;
      const has = (kind: string, rid: string) => d.notifications.some((n) => n.kind === kind && n.related_id === rid);
      if (d.prefs.follow_up_reminders) {
        for (const f of d.followUps) {
          if (f.status !== "pending" || new Date(f.due_at).getTime() > soon || has("follow_up_due", f.id)) continue;
          const p = d.people.find((x) => x.id === f.person_id);
          d.notifications.push({
            id: uuid(), user_id: d.profile.id, kind: "follow_up_due",
            title: `Takip zamanı: ${p?.full_name ?? "kişi"}`,
            body: f.note ?? "Bugün bu kişiye geri dönmeyi planlamıştın.",
            link: "/follow-ups", related_id: f.id, read_at: null, created_at: now(),
          });
        }
      }
      if (d.prefs.event_reminders) {
        const events = this.allEvents(d);
        for (const s of d.saved) {
          const e = events.find((x) => x.id === s.event_id);
          if (!e || !["interested", "going"].includes(s.attendance_status)) continue;
          const t = new Date(e.starts_at).getTime();
          if (t < Date.now() || t > Date.now() + 86_400_000 || has("event_soon", s.id)) continue;
          d.notifications.push({
            id: uuid(), user_id: d.profile.id, kind: "event_soon", title: `Yaklaşıyor: ${e.title}`,
            body: "Hazırlık planını gözden geçirmek için iyi bir zaman.", link: `/events/${e.id}`,
            related_id: s.id, read_at: null, created_at: now(),
          });
        }
      }
      const trialEnd = d.subscription.trial_end ? new Date(d.subscription.trial_end).getTime() : 0;
      if (d.subscription.status === "trialing" && trialEnd - Date.now() < 3 * 86_400_000 && !has("trial_ending", d.profile.id)) {
        d.notifications.push({
          id: uuid(), user_id: d.profile.id, kind: "trial_ending", title: "Deneme süren 3 gün içinde bitiyor",
          body: "Devam etmek istersen planını Faturalandırma sayfasından seçebilirsin.", link: "/settings/billing",
          related_id: d.profile.id, read_at: null, created_at: now(),
        });
      }
      return [...d.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
    });
  }
  async markNotificationsRead(ids: string[] | "all") {
    this.mutate((d) => {
      for (const n of d.notifications) if (ids === "all" || ids.includes(n.id)) n.read_at ??= now();
    });
  }
  async getNotificationPrefs() {
    return this.data().prefs;
  }
  async updateNotificationPrefs(patch: Partial<NotificationPreferences>) {
    return this.mutate((d) => {
      if (patch.email_opt_in && !d.prefs.email_opt_in) patch.email_opt_in_at = now();
      if (patch.email_opt_in === false) patch.email_opt_in_at = null;
      d.prefs = { ...d.prefs, ...patch, user_id: d.profile.id };
      return d.prefs;
    });
  }

  async getSubscription() {
    return this.data().subscription;
  }

  async exportData() {
    const { prefs, subscription, ...rest } = this.data();
    return { exported_at: now(), mode: "demo", ...rest, notification_preferences: prefs, subscription };
  }
  async deleteAccount() {
    const u = this.requireUser();
    localStorage.removeItem(dataKey(u.id));
    write(USERS_KEY, this.users().filter((x) => x.id !== u.id));
    localStorage.removeItem(SESSION_KEY);
    this.emit();
  }
}

import type {
  AppNotification,
  AttendanceStatus,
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

export interface SessionUser {
  id: string;
  email: string;
  email_verified: boolean;
}

export type FollowUpInput = Pick<FollowUp, "person_id" | "due_at" | "timezone"> &
  Partial<Pick<FollowUp, "event_id" | "message_draft" | "note">>;

export type DraftInput = Pick<MessageDraft, "channel" | "tone" | "content"> &
  Partial<Pick<MessageDraft, "person_id" | "speaker_id" | "event_id" | "status">>;

export interface SignUpResult {
  needsVerification: boolean;
}

/**
 * Everything the UI needs from a backend. Two implementations:
 * - LocalStore: demo mode, data in this browser only.
 * - SupabaseStore: real auth + Postgres; RLS enforces ownership in the database.
 */
export interface DataStore {
  readonly mode: "demo" | "supabase";

  // auth
  getSessionUser(): Promise<SessionUser | null>;
  onAuthChange(cb: (u: SessionUser | null) => void): () => void;
  signUp(email: string, password: string, displayName: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  resendVerification(email: string): Promise<void>;

  // profile
  getProfile(): Promise<Profile>;
  updateProfile(patch: Partial<Profile>): Promise<Profile>;
  /** Stores a resized JPEG and returns its URL. */
  uploadAvatar(jpeg: Blob, dataUrl: string): Promise<string>;

  // events
  listEvents(): Promise<EventItem[]>;
  getEvent(id: string): Promise<EventItem | null>;
  createEvent(input: NewEventInput): Promise<EventItem>;
  listSaved(): Promise<SavedEvent[]>;
  saveEvent(eventId: string, status?: AttendanceStatus): Promise<SavedEvent>;
  unsaveEvent(eventId: string): Promise<void>;
  updateSaved(eventId: string, patch: Partial<Pick<SavedEvent, "attendance_status" | "prep_checklist">>): Promise<SavedEvent>;
  listEventNotes(eventId: string): Promise<EventNote[]>;
  addEventNote(eventId: string, phase: EventNote["phase"], note: string): Promise<EventNote>;
  deleteEventNote(id: string): Promise<void>;

  // people
  listPeople(): Promise<Person[]>;
  getPerson(id: string): Promise<Person | null>;
  createPerson(input: PersonInput): Promise<Person>;
  updatePerson(id: string, patch: Partial<PersonInput>): Promise<Person>;
  deletePerson(id: string): Promise<void>;
  listInteractionNotes(personId: string): Promise<InteractionNote[]>;
  addInteractionNote(personId: string, note: string, eventId?: string | null): Promise<InteractionNote>;
  deleteInteractionNote(id: string): Promise<void>;

  // follow-ups
  listFollowUps(): Promise<FollowUp[]>;
  createFollowUp(input: FollowUpInput): Promise<FollowUp>;
  updateFollowUp(id: string, patch: Partial<Pick<FollowUp, "due_at" | "status" | "message_draft" | "note" | "completed_at">>): Promise<FollowUp>;
  deleteFollowUp(id: string): Promise<void>;

  // drafts
  listDrafts(filter?: { personId?: string; speakerId?: string }): Promise<MessageDraft[]>;
  saveDraft(input: DraftInput): Promise<MessageDraft>;
  updateDraft(id: string, patch: Partial<Pick<MessageDraft, "content" | "status" | "tone" | "channel">>): Promise<MessageDraft>;
  deleteDraft(id: string): Promise<void>;

  // notifications
  listNotifications(): Promise<AppNotification[]>;
  markNotificationsRead(ids: string[] | "all"): Promise<void>;
  getNotificationPrefs(): Promise<NotificationPreferences>;
  updateNotificationPrefs(patch: Partial<Omit<NotificationPreferences, "user_id">>): Promise<NotificationPreferences>;

  // billing (read-only from the client)
  getSubscription(): Promise<Subscription | null>;

  // privacy
  exportData(): Promise<Record<string, unknown>>;
  deleteAccount(): Promise<void>;
}

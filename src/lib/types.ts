// Domain types. Field names mirror the Postgres schema in supabase/migrations.

export type GoalKey =
  | "customers"
  | "fundraising"
  | "investing"
  | "partnerships"
  | "mentorship"
  | "hiring"
  | "visibility"
  | "custom";

export type EventType = "conference" | "meetup" | "founder_meetup" | "webinar" | "workshop";

export type AttendanceStatus = "interested" | "going" | "attended" | "skipped";

export type PersonStatus = "new" | "contacted" | "follow_up" | "connected";

export type FollowUpStatus = "pending" | "done" | "skipped";

export type DraftChannel = "email" | "linkedin" | "other";
export type DraftTone = "warm" | "direct" | "curious";
export type DraftStatus = "draft" | "sent";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "expired";

export interface Profile {
  id: string;
  email: string;
  email_verified: boolean;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  job_title: string | null;
  company: string | null;
  industry: string | null;
  city: string | null;
  country: string | null;
  timezone: string;
  bio: string | null;
  networking_goals: GoalKey[];
  goal_note: string | null;
  interests: string[];
  event_types: EventType[];
  include_online: boolean;
  event_frequency: "weekly" | "biweekly" | "monthly" | null;
  ai_notes_consent: boolean;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventSpeaker {
  id: string;
  event_id: string;
  name: string;
  job_title: string | null;
  company: string | null;
  bio: string | null;
  public_profile_url: string | null;
  source_url: string | null;
  photo_url: string | null;
}

export interface EventItem {
  id: string;
  title: string;
  description: string | null;
  event_type: EventType;
  starts_at: string;
  ends_at: string | null;
  timezone: string;
  city: string | null;
  country: string | null;
  venue: string | null;
  /** Google place ID of the venue (only stored Google field). */
  place_id: string | null;
  is_online: boolean;
  registration_url: string | null;
  price_label: string | null;
  is_free: boolean | null;
  currency: string | null;
  audience: string | null;
  source_name: string;
  source_url: string | null;
  last_verified_at: string | null;
  status: "published" | "draft" | "cancelled";
  created_by: string | null;
  topics: string[];
  speakers: EventSpeaker[];
}

export interface SavedEvent {
  id: string;
  user_id: string;
  event_id: string;
  saved_at: string;
  attendance_status: AttendanceStatus;
  prep_checklist: Record<string, boolean>;
}

export interface EventNote {
  id: string;
  user_id: string;
  event_id: string;
  phase: "before" | "after";
  note: string;
  created_at: string;
}

export interface Person {
  id: string;
  user_id: string;
  full_name: string;
  job_title: string | null;
  company: string | null;
  industry: string | null;
  email: string | null;
  public_profile_url: string | null;
  source: string | null;
  speaker_id: string | null;
  met_at_event_id: string | null;
  met_at: string | null;
  status: PersonStatus;
  tags: string[];
  last_contacted_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InteractionNote {
  id: string;
  user_id: string;
  person_id: string;
  event_id: string | null;
  note: string;
  created_at: string;
}

export interface FollowUp {
  id: string;
  user_id: string;
  person_id: string;
  event_id: string | null;
  due_at: string;
  timezone: string;
  status: FollowUpStatus;
  message_draft: string | null;
  note: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface MessageDraft {
  id: string;
  user_id: string;
  person_id: string | null;
  speaker_id: string | null;
  event_id: string | null;
  channel: DraftChannel;
  tone: DraftTone;
  content: string;
  status: DraftStatus;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  user_id: string;
  status: SubscriptionStatus;
  trial_start: string | null;
  trial_end: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  price_id: string | null;
  has_payment_method: boolean;
}

export interface NotificationPreferences {
  user_id: string;
  event_reminders: boolean;
  follow_up_reminders: boolean;
  product_updates: boolean;
  email_opt_in: boolean;
  email_opt_in_at: string | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  kind: "follow_up_due" | "event_soon" | "trial_ending" | "product";
  title: string;
  body: string | null;
  link: string | null;
  related_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NewEventInput {
  title: string;
  description?: string | null;
  event_type: EventType;
  starts_at: string;
  ends_at?: string | null;
  timezone: string;
  city?: string | null;
  country?: string | null;
  venue?: string | null;
  place_id?: string | null;
  is_online: boolean;
  registration_url?: string | null;
  price_label?: string | null;
  is_free?: boolean | null;
  topics: string[];
}

export type PersonInput = Partial<
  Omit<Person, "id" | "user_id" | "created_at" | "updated_at">
> & { full_name: string };

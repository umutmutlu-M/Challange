-- Networking Etkinliği Asistanı — initial schema
-- Rules: UUID keys, created_at/updated_at, RLS on every table, user-owned rows keyed by user_id.
-- Catalog tables (events, event_topics, event_speakers) are readable by everyone;
-- personal tables are visible only to their owner. Subscriptions are read-only for users
-- and written by the service role (Stripe webhook).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  username text check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_url text,
  job_title text check (char_length(job_title) <= 120),
  company text check (char_length(company) <= 120),
  industry text,
  city text,
  country text,
  timezone text not null default 'Europe/Istanbul',
  bio text check (char_length(bio) <= 500),
  networking_goals text[] not null default '{}',
  goal_note text check (char_length(goal_note) <= 500),
  interests text[] not null default '{}',
  event_types text[] not null default '{}',
  include_online boolean not null default true,
  event_frequency text check (event_frequency in ('weekly', 'biweekly', 'monthly')),
  ai_notes_consent boolean not null default false,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- username is optional; unique only when set (case-insensitive)
create unique index profiles_username_key on public.profiles (lower(username)) where username is not null;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- event catalog
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 200),
  description text,
  event_type text not null check (event_type in ('conference', 'meetup', 'founder_meetup', 'webinar', 'workshop')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'Europe/Istanbul',
  city text,
  country text,
  venue text,
  is_online boolean not null default false,
  registration_url text,
  price_label text,
  is_free boolean,
  currency text,
  audience text,
  source_name text not null,
  source_url text,
  last_verified_at timestamptz,
  status text not null default 'published' check (status in ('published', 'draft', 'cancelled')),
  -- null = shared catalog entry (admin/seed). Set = private event added by that user.
  created_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_starts_at_idx on public.events (starts_at);
create index events_city_idx on public.events (city);
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_topics (
  event_id uuid not null references public.events (id) on delete cascade,
  topic text not null,
  primary key (event_id, topic)
);

create table public.event_speakers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  job_title text,
  company text,
  bio text,
  public_profile_url text,
  source_url text,
  photo_url text,
  created_at timestamptz not null default now()
);
create index event_speakers_event_idx on public.event_speakers (event_id);

-- ---------------------------------------------------------------------------
-- personal data
-- ---------------------------------------------------------------------------
create table public.saved_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  saved_at timestamptz not null default now(),
  attendance_status text not null default 'interested'
    check (attendance_status in ('interested', 'going', 'attended', 'skipped')),
  prep_checklist jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, event_id)
);

create table public.event_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  phase text not null default 'before' check (phase in ('before', 'after')),
  note text not null check (char_length(note) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index event_notes_user_event_idx on public.event_notes (user_id, event_id);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  job_title text,
  company text,
  industry text,
  email text,
  public_profile_url text,
  source text,
  speaker_id uuid references public.event_speakers (id) on delete set null,
  met_at_event_id uuid references public.events (id) on delete set null,
  met_at timestamptz,
  status text not null default 'new' check (status in ('new', 'contacted', 'follow_up', 'connected')),
  tags text[] not null default '{}',
  last_contacted_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index people_user_idx on public.people (user_id);
create trigger people_updated_at before update on public.people
  for each row execute function public.set_updated_at();

create table public.interaction_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  note text not null check (char_length(note) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index interaction_notes_person_idx on public.interaction_notes (person_id);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  due_at timestamptz not null,
  timezone text not null default 'Europe/Istanbul',
  status text not null default 'pending' check (status in ('pending', 'done', 'skipped')),
  message_draft text,
  note text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index follow_ups_user_due_idx on public.follow_ups (user_id, due_at);

create table public.message_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id uuid references public.people (id) on delete cascade,
  speaker_id uuid references public.event_speakers (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  channel text not null check (channel in ('email', 'linkedin', 'other')),
  tone text not null check (tone in ('warm', 'direct', 'curious')),
  content text not null check (char_length(content) <= 4000),
  status text not null default 'draft' check (status in ('draft', 'sent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (person_id is not null or speaker_id is not null)
);
create trigger message_drafts_updated_at before update on public.message_drafts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- billing mirror (written only by the service role from verified Stripe webhooks)
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'trialing'
    check (status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'expired')),
  trial_start timestamptz,
  trial_end timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  price_id text,
  has_payment_method boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- Processed webhook event ids: makes webhook replays idempotent.
create table public.billing_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  event_reminders boolean not null default true,
  follow_up_reminders boolean not null default true,
  product_updates boolean not null default false,
  email_opt_in boolean not null default false, -- explicit consent for e-mail reminders
  email_opt_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('follow_up_due', 'event_soon', 'trial_ending', 'product')),
  title text not null,
  body text,
  link text,
  related_id uuid,
  read_at timestamptz,
  email_status text not null default 'not_requested'
    check (email_status in ('not_requested', 'pending', 'sent', 'failed')),
  email_attempts int not null default 0,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, kind, related_id)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_topics enable row level security;
alter table public.event_speakers enable row level security;
alter table public.saved_events enable row level security;
alter table public.event_notes enable row level security;
alter table public.people enable row level security;
alter table public.interaction_notes enable row level security;
alter table public.follow_ups enable row level security;
alter table public.message_drafts enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security; -- no policies: service role only
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;

-- profiles: own row only (insert happens via trigger)
create policy "profiles: read own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- catalog: shared published events for everyone; private events for their creator
create policy "events: read catalog or own" on public.events for select to anon, authenticated
  using (status = 'published' and (created_by is null or created_by = (select auth.uid())));
create policy "events: insert own" on public.events for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "events: update own" on public.events for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "events: delete own" on public.events for delete to authenticated
  using (created_by = (select auth.uid()));

create policy "event_topics: read visible" on public.event_topics for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id));
create policy "event_topics: write own events" on public.event_topics for all to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and e.created_by = (select auth.uid())))
  with check (exists (select 1 from public.events e where e.id = event_id and e.created_by = (select auth.uid())));

create policy "event_speakers: read visible" on public.event_speakers for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id));

-- owner-only tables. "with check" also verifies that referenced rows belong to the same user.
create policy "saved_events: own" on public.saved_events for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.events e where e.id = event_id));

create policy "event_notes: own" on public.event_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.events e where e.id = event_id));

create policy "people: own" on public.people for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (met_at_event_id is null or exists (select 1 from public.events e where e.id = met_at_event_id))
  );

create policy "interaction_notes: own" on public.interaction_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid()))
  );

create policy "follow_ups: own" on public.follow_ups for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid()))
  );

create policy "message_drafts: own" on public.message_drafts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (person_id is null or exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())))
  );

create policy "subscriptions: read own" on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notification_preferences: own" on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: mark read own" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- Users may only flip read_at on notifications; everything else is server-managed.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
-- Users must not be able to fake their own subscription.
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke all on public.billing_events from anon, authenticated;

-- ---------------------------------------------------------------------------
-- new user bootstrap: profile, preferences and a 14-day no-card trial
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(left(new.raw_user_meta_data ->> 'display_name', 80), ''));
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.subscriptions (user_id, status, trial_start, trial_end)
  values (new.id, 'trialing', now(), now() + interval '14 days');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- access check used by server routes (AI drafts, etc.)
-- ---------------------------------------------------------------------------
create or replace function public.has_active_access(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid
      and (
        s.status = 'active'
        or (s.status = 'trialing' and s.trial_end > now())
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  );
$$;
revoke execute on function public.has_active_access(uuid) from public, anon;
grant execute on function public.has_active_access(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- reminders: turns due follow-ups into notifications. Run every 15 min, e.g. with pg_cron:
--   select cron.schedule('enqueue-reminders', '*/15 * * * *', $$select public.enqueue_due_notifications()$$);
-- E-mail delivery is done by /api/cron/reminders (only for users with email_opt_in).
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_due_notifications() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer := 0;
  c integer;
begin
  insert into public.notifications (user_id, kind, title, body, link, related_id, email_status)
  select f.user_id, 'follow_up_due',
         'Takip zamanı: ' || p.full_name,
         coalesce(f.note, 'Bugün bu kişiye geri dönmeyi planlamıştın.'),
         '/follow-ups', f.id,
         case when np.email_opt_in and np.follow_up_reminders then 'pending' else 'not_requested' end
  from public.follow_ups f
  join public.people p on p.id = f.person_id
  left join public.notification_preferences np on np.user_id = f.user_id
  where f.status = 'pending' and f.due_at <= now() + interval '1 hour'
    and coalesce(np.follow_up_reminders, true)
  on conflict (user_id, kind, related_id) do nothing;
  get diagnostics c = row_count; n := n + c;

  insert into public.notifications (user_id, kind, title, body, link, related_id, email_status)
  select s.user_id, 'event_soon',
         'Yarın: ' || e.title,
         'Hazırlık planını gözden geçirmek için iyi bir zaman.',
         '/events/' || e.id, s.id,
         case when np.email_opt_in then 'pending' else 'not_requested' end
  from public.saved_events s
  join public.events e on e.id = s.event_id
  left join public.notification_preferences np on np.user_id = s.user_id
  where s.attendance_status in ('interested', 'going')
    and e.starts_at between now() and now() + interval '24 hours'
    and coalesce(np.event_reminders, true)
  on conflict (user_id, kind, related_id) do nothing;
  get diagnostics c = row_count; n := n + c;

  insert into public.notifications (user_id, kind, title, body, link, related_id)
  select s.user_id, 'trial_ending',
         'Deneme süren 3 gün içinde bitiyor',
         'Devam etmek istersen planını Faturalandırma sayfasından seçebilirsin.',
         '/settings/billing', s.user_id
  from public.subscriptions s
  where s.status = 'trialing' and s.stripe_subscription_id is null
    and s.trial_end between now() and now() + interval '3 days'
  on conflict (user_id, kind, related_id) do nothing;
  get diagnostics c = row_count; n := n + c;

  update public.subscriptions set status = 'expired'
  where status = 'trialing' and stripe_subscription_id is null and trial_end < now();

  return n;
end $$;
revoke execute on function public.enqueue_due_notifications() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- avatars bucket: public read, each user writes only inside their own folder
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

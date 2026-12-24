-- Google place ID for an event's venue. Google allows storing place IDs
-- indefinitely; coordinates are not stored (Maps Platform terms allow caching
-- lat/lng for at most 30 days). Maps are rendered from the place ID.
alter table public.events
  add column place_id text
  check (place_id is null or place_id ~ '^[A-Za-z0-9_-]{10,300}$');

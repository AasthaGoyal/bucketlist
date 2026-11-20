-- Bucketlist 004: saved trips, per-stop day themes & ideas, Places search cache. Safe to run more than once.

-- saving / naming trips
alter table public.trips add column if not exists title text;
alter table public.trips add column if not exists saved_at timestamptz;

-- each stop keeps its own day titles (so stops can be built in parallel) and its unused "ideas"
alter table public.trip_stops add column if not exists day_themes jsonb not null default '[]';
alter table public.trip_stops add column if not exists ideas jsonb not null default '[]';

-- cache of Google Places searches (refreshed after 7 days) to make generation faster and cheaper
create table if not exists public.places_cache (
  query_key  text primary key,
  results    jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.places_cache enable row level security;
drop policy if exists "read places cache" on public.places_cache;
create policy "read places cache" on public.places_cache for select to authenticated using (true);
drop policy if exists "add places cache" on public.places_cache;
create policy "add places cache" on public.places_cache for insert to authenticated with check (true);
drop policy if exists "refresh places cache" on public.places_cache;
create policy "refresh places cache" on public.places_cache for update to authenticated using (true) with check (true);

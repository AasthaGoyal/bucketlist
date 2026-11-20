-- Bucketlist 002: multi-stop trips + climate cache. Safe to run more than once.

-- ───────────── trip stops ─────────────
create table if not exists public.trip_stops (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips(id) on delete cascade,
  position     int not null,
  place_name   text not null,
  country_name text,
  country_code text,
  flag         text,
  lat          double precision,
  lng          double precision,
  days         int not null check (days between 1 and 30),
  budget       numeric,                        -- total for this stop (stay + food + activities)
  created_at   timestamptz not null default now()
);
create index if not exists trip_stops_trip_idx on public.trip_stops (trip_id, position);

alter table public.trip_stops enable row level security;
drop policy if exists "own stops" on public.trip_stops;
create policy "own stops" on public.trip_stops
  for all using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));

alter table public.itinerary_items add column if not exists stop_id uuid references public.trip_stops(id) on delete cascade;
create index if not exists items_stop_idx on public.itinerary_items (stop_id);

-- trips: total budget now includes stays; remember the chosen style
alter table public.trips add column if not exists budget_style text not null default 'comfortable';
alter table public.trips drop constraint if exists trips_days_check;
alter table public.trips add constraint trips_days_check check (days between 1 and 60);

-- ───────────── climate cache (shared by all signed-in users) ─────────────
create table if not exists public.climate_cache (
  place_key  text primary key,               -- rounded "lat,lng"
  lat        double precision not null,
  lng        double precision not null,
  normals    jsonb not null,
  fetched_at timestamptz not null default now()
);
alter table public.climate_cache enable row level security;
drop policy if exists "read climate" on public.climate_cache;
create policy "read climate" on public.climate_cache for select to authenticated using (true);
drop policy if exists "add climate" on public.climate_cache;
create policy "add climate" on public.climate_cache for insert to authenticated with check (true);

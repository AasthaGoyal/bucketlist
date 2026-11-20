-- Bucketlist travel app: initial schema
-- Run in Supabase SQL editor (or `supabase db push`).

create extension if not exists "pgcrypto";

-- ───────────── profiles ─────────────
create table if not exists public.profiles (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  name           text,
  home_country   text,                       -- ISO 3166-1 alpha-3
  traveler_types text[] not null default '{}', -- relax, adventure, culture, foodie, nightlife, nature
  interests      text[] not null default '{}',
  pace           text not null default 'balanced' check (pace in ('slow','balanced','packed')),
  budget_style   text not null default 'mid' check (budget_style in ('shoestring','mid','luxury')),
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ───────────── bucket list ─────────────
create table if not exists public.bucket_list_items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  country_code text not null,                -- ISO 3166-1 numeric (matches world-atlas ids)
  country_name text not null,
  place_name   text,                         -- null = whole-country entry
  lat          double precision,
  lng          double precision,
  status       text not null check (status in ('want','visited')),
  notes        text,
  visited_date date,
  created_at   timestamptz not null default now()
);
create index if not exists bucket_user_idx on public.bucket_list_items (user_id);
-- one country-level row per user per country
create unique index if not exists bucket_country_unique
  on public.bucket_list_items (user_id, country_code) where place_name is null;

-- ───────────── trips ─────────────
create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  destination text not null,
  start_date  date,
  days        int not null check (days between 1 and 30),
  budget      numeric not null,
  currency    text not null default 'USD',
  cover_emoji text not null default '✈️',
  status      text not null default 'draft' check (status in ('draft','generating','ready','error')),
  summary     text,
  day_themes  jsonb not null default '[]',   -- [{day_index, theme, neighborhood}]
  created_at  timestamptz not null default now()
);
create index if not exists trips_user_idx on public.trips (user_id);

create table if not exists public.itinerary_items (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips(id) on delete cascade,
  day_index    int not null,
  sort_order   int not null default 0,
  time_slot    text not null check (time_slot in ('morning','afternoon','evening')),
  title        text not null,
  emoji        text not null default '📍',
  category     text,
  place_id     text,                         -- Google Places id (null for custom items)
  address      text,
  rating       numeric,
  review_count int,
  est_cost     numeric,
  duration_min int,
  lat          double precision,
  lng          double precision,
  why_for_you  text,
  locked       boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists items_trip_idx on public.itinerary_items (trip_id, day_index, sort_order);

create table if not exists public.bookings (
  id              uuid primary key default gen_random_uuid(),
  trip_id         uuid not null references public.trips(id) on delete cascade,
  type            text not null check (type in ('flight','hotel')),
  provider        text,
  confirmation_no text,
  start_at        timestamptz,
  end_at          timestamptz,
  origin          text,                      -- flights
  destination     text,                      -- flights
  address         text,                      -- hotels
  raw_source_path text,                      -- Supabase Storage path
  parsed_json     jsonb,
  created_at      timestamptz not null default now()
);
create index if not exists bookings_trip_idx on public.bookings (trip_id);

-- ───────────── row level security ─────────────
alter table public.profiles          enable row level security;
alter table public.bucket_list_items enable row level security;
alter table public.trips             enable row level security;
alter table public.itinerary_items   enable row level security;
alter table public.bookings          enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own bucket list" on public.bucket_list_items;
create policy "own bucket list" on public.bucket_list_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own trips" on public.trips;
create policy "own trips" on public.trips
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own itinerary items" on public.itinerary_items;
create policy "own itinerary items" on public.itinerary_items
  for all using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));

drop policy if exists "own bookings" on public.bookings;
create policy "own bookings" on public.bookings
  for all using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));

-- auto-create a profile row on signup
-- (body uses plain single quotes so it survives copy/paste from chat/markdown)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
'begin
  insert into public.profiles (user_id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>''name'', split_part(new.email, ''@'', 1)));
  return new;
end';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────── storage for booking PDFs ─────────────
insert into storage.buckets (id, name, public) values ('bookings', 'bookings', false)
  on conflict do nothing;

drop policy if exists "own booking files" on storage.objects;
create policy "own booking files" on storage.objects
  for all using (bucket_id = 'bookings' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'bookings' and (storage.foldername(name))[1] = auth.uid()::text);

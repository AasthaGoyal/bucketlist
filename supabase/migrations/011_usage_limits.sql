-- Bucketlist 011: protect against API costs. Safe to run more than once.
--  1. usage_daily: one shared counter per day (UTC) per kind, e.g. live Google Places searches.
--  2. usage_events: per-person daily limits (trip builds, day rebuilds/swaps, place lookups).
-- Nothing here is readable from the app; only the functions below touch these tables.

create table if not exists public.usage_daily (
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (length(kind) <= 40),
  calls integer not null default 0,
  primary key (day, kind)
);
alter table public.usage_daily enable row level security;

-- Adds n to today's counter and returns the new total (atomic).
create or replace function public.bump_usage(p_kind text, p_n integer default 1)
returns integer language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  insert into public.usage_daily (day, kind, calls)
  values ((now() at time zone 'utc')::date, p_kind, greatest(p_n, 0))
  on conflict (day, kind) do update set calls = public.usage_daily.calls + greatest(p_n, 0)
  returning calls into total;
  return total;
end;
$$;
-- signed-in only (every paid search needs a signed-in user), so strangers can't run the counter up
revoke all on function public.bump_usage(text, integer) from public, anon;
grant execute on function public.bump_usage(text, integer) to authenticated;

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (length(kind) <= 40),
  trip_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_kind_time on public.usage_events (user_id, kind, created_at);
alter table public.usage_events enable row level security;

-- Claims one use of `p_kind` for the signed-in user if they're under p_max in the last 24 hours.
-- With p_trip: every stop of the same trip build (within 15 minutes) shares one claim.
create or replace function public.claim_usage(p_kind text, p_max integer, p_trip uuid default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  -- parallel stop builds of one trip arrive together: serialise them per user
  perform pg_advisory_xact_lock(hashtext(uid::text || p_kind));
  if p_trip is not null and exists (
    select 1 from public.usage_events
    where user_id = uid and kind = p_kind and trip_id = p_trip and created_at > now() - interval '15 minutes'
  ) then
    return true;
  end if;
  if (select count(*) from public.usage_events
      where user_id = uid and kind = p_kind and created_at > now() - interval '24 hours') >= p_max then
    return false;
  end if;
  insert into public.usage_events (user_id, kind, trip_id) values (uid, p_kind, p_trip);
  return true;
end;
$$;
revoke all on function public.claim_usage(text, integer, uuid) from public, anon;
grant execute on function public.claim_usage(text, integer, uuid) to authenticated;

-- Admin view of the last 14 days (uses is_admin() from migration 010).
create or replace function public.usage_report()
returns table (day date, kind text, calls integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return query select u.day, u.kind, u.calls from public.usage_daily u
    where u.day > (now() at time zone 'utc')::date - 14 order by u.day desc, u.kind;
end;
$$;
revoke all on function public.usage_report() from public, anon;
grant execute on function public.usage_report() to authenticated;

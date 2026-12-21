-- Bucketlist 015: Gemini call log + admin-only weekly stats (22 Dec 2026). Safe to run more than once.
-- Adds one new table and one read-only function. No existing table changes; no rows are changed or deleted.
-- Each Gemini call made while building or swapping a plan adds one row: how long it took and how it ended
-- (ok, timeout, error 503 ...). No prompt text, place names or email; only the signed-in user's id, so one heavy
-- tester can be told apart from many visitors.
create table if not exists public.ai_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  label text not null check (length(label) <= 20),          -- queries | plan | swap | bookings
  model text not null check (length(model) <= 60),
  duration_ms integer not null check (duration_ms >= 0),
  outcome text not null check (length(outcome) <= 20),     -- ok | timeout | error 503 | error
  limit_ms integer,
  prompt_chars integer,
  tokens_in integer,
  tokens_out integer,
  tokens_thinking integer
);
create index if not exists ai_calls_created_at on public.ai_calls (created_at);

alter table public.ai_calls enable row level security;
drop policy if exists "log own ai calls" on public.ai_calls;
create policy "log own ai calls" on public.ai_calls for insert to authenticated with check (user_id = auth.uid());
grant insert on public.ai_calls to authenticated;
-- nobody can read the log from the app; only the stats function below, for admins

-- Per day for the last `days` days: calls, timeouts, errors, and typical / slow durations.
create or replace function public.ai_call_stats(days integer default 7)
returns table (day date, label text, calls bigint, ok bigint, timeouts bigint, errors bigint, median_ms integer, p90_ms integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;
  return query
    select (a.created_at at time zone 'Pacific/Auckland')::date, a.label,
           count(*),
           count(*) filter (where a.outcome = 'ok'),
           count(*) filter (where a.outcome = 'timeout'),
           count(*) filter (where a.outcome not in ('ok', 'timeout')),
           (percentile_cont(0.5) within group (order by a.duration_ms))::integer,
           (percentile_cont(0.9) within group (order by a.duration_ms))::integer
    from public.ai_calls a
    where a.created_at > now() - make_interval(days => days)
    group by 1, 2
    order by 1 desc, 2;
end;
$$;
revoke all on function public.ai_call_stats(integer) from public, anon;
grant execute on function public.ai_call_stats(integer) to authenticated;

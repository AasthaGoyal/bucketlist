-- Bucketlist 010: affiliate click log + admin-only stats. Safe to run more than once.
-- Each click on a partner link (via /api/out) adds one row. No personal data: no user id, IP or email.
create table if not exists public.affiliate_clicks (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  partner text not null check (length(partner) <= 40),
  page text check (page is null or length(page) <= 200),
  destination text check (destination is null or length(destination) <= 120),
  city text check (city is null or length(city) <= 120)
);
create index if not exists affiliate_clicks_created_at on public.affiliate_clicks (created_at);

alter table public.affiliate_clicks enable row level security;
drop policy if exists "log clicks" on public.affiliate_clicks;
create policy "log clicks" on public.affiliate_clicks for insert to anon, authenticated with check (true);
grant insert on public.affiliate_clicks to anon, authenticated;
-- nobody can read clicks from the app; only the stats function below, for admins

-- Who may see the stats page (/admin/clicks). Add yourself once, in the SQL editor:
--   insert into public.admins (user_id) select id from auth.users where email = 'YOUR EMAIL' on conflict do nothing;
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;
-- no policies: the table is invisible to the app; only the functions below read it

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

-- Clicks per partner and page for the last 7 and 30 days.
create or replace function public.affiliate_click_stats()
returns table (partner text, page text, clicks_7d bigint, clicks_30d bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;
  return query
    select c.partner, coalesce(c.page, '(unknown)'),
           count(*) filter (where c.created_at > now() - interval '7 days'),
           count(*)
    from public.affiliate_clicks c
    where c.created_at > now() - interval '30 days'
    group by 1, 2
    order by 4 desc, 3 desc;
end;
$$;
revoke all on function public.affiliate_click_stats() from public, anon;
grant execute on function public.affiliate_click_stats() to authenticated;

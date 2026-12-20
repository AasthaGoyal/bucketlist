-- Bucketlist 014: click stats from a start date. Safe to run more than once.
-- Adds one read-only function next to the one from 010/012 (which stays as it is). No table changes; no rows are
-- changed or deleted. /admin/clicks passes the day the new click logging went live (20 Dec 2026 report, Task 5):
-- clicks before then were logged by /api/out itself and include bots, so they're left out of the numbers.
create or replace function public.affiliate_click_stats_since(since timestamptz)
returns table (partner text, page text, clicks_7d bigint, clicks_30d bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;
  return query
    with recent as (
      select c.partner, c.page, c.created_at,
             lag(c.created_at) over (
               partition by c.partner, c.page, c.destination, c.city order by c.created_at
             ) as prev_at
      from public.affiliate_clicks c
      where c.created_at > greatest(now() - interval '30 days', since)
    )
    select r.partner, coalesce(r.page, '(unknown)'),
           count(*) filter (where r.created_at > now() - interval '7 days'),
           count(*)
    from recent r
    where r.prev_at is null or r.created_at - r.prev_at >= interval '5 seconds'
    group by 1, 2
    order by 4 desc, 3 desc;
end;
$$;
revoke all on function public.affiliate_click_stats_since(timestamptz) from public, anon;
grant execute on function public.affiliate_click_stats_since(timestamptz) to authenticated;

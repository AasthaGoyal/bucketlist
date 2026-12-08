-- Bucketlist 012: click stats without bursts. Safe to run more than once.
-- Only replaces the stats function from 010 (same name and columns): no table changes, no rows changed or deleted.
-- A "burst" is a click on the same partner, page, destination and city within 5 seconds of the previous one
-- (double-clicks, test scripts). /api/out now skips these when logging; this also hides older ones in the stats.
create or replace function public.affiliate_click_stats()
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
      where c.created_at > now() - interval '30 days'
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
revoke all on function public.affiliate_click_stats() from public, anon;
grant execute on function public.affiliate_click_stats() to authenticated;

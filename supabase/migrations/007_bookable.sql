-- Bucketlist 007: bookable tours & tickets (Viator) on itinerary cards. Safe to run more than once.
alter table public.itinerary_items add column if not exists booking_url text;
alter table public.itinerary_items add column if not exists provider text;

-- Share links: same as 006, now also returning booking links for tours.
create or replace function public.shared_trip(token text)
returns json
language sql
stable
security definer
set search_path = public
as '
  select case when t.id is null then null else json_build_object(
    ''trip'', json_build_object(''id'', t.id, ''title'', t.title, ''destination'', t.destination, ''start_date'', t.start_date,
                              ''days'', t.days, ''currency'', t.currency, ''cover_emoji'', t.cover_emoji, ''summary'', t.summary,
                              ''day_themes'', t.day_themes, ''status'', t.status, ''budget'', 0),
    ''stops'', coalesce((select json_agg(s order by s.position) from (
                 select id, trip_id, position, place_name, country_name, country_code, flag, lat, lng, days, day_themes, arrival
                 from trip_stops where trip_id = t.id) s), ''[]''::json),
    ''items'', coalesce((select json_agg(i order by i.day_index, i.sort_order) from (
                 select id, trip_id, day_index, sort_order, time_slot, title, emoji, category, place_id, address, rating,
                        review_count, est_cost, duration_min, lat, lng, why_for_you, locked, stop_id, created_at,
                        booking_url, provider
                 from itinerary_items where trip_id = t.id) i), ''[]''::json)
  ) end
  from (select 1) one
  left join trips t on length(token) >= 20 and t.share_token = token
';

revoke all on function public.shared_trip(text) from public;
grant execute on function public.shared_trip(text) to anon, authenticated;

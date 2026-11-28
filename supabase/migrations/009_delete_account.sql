-- Bucketlist 009: let people delete their own account from inside the app (App Store rule 5.1.1(v)).
-- Safe to run more than once. Profiles, bucket list, trips, stops, itinerary cards and bookings
-- are removed by the existing "on delete cascade" links; feedback notes keep no user link (set null).
-- Booking files in Storage are removed first by /api/account/delete.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

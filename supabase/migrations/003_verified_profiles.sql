-- Bucketlist 003: an account only "exists" in the app once its email is verified.
-- The profile row is created when the email is confirmed (not at sign-up). Safe to run more than once.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
'begin
  if new.email_confirmed_at is null then
    return new;  -- not verified yet: no profile, nothing in the app
  end if;
  insert into public.profiles (user_id, name, home_country)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>''name'', ''''), split_part(new.email, ''@'', 1)),
    nullif(new.raw_user_meta_data->>''home_country'', '''')
  )
  on conflict (user_id) do nothing;
  return new;
end';

-- runs at sign-up (only creates a profile if the user is somehow already confirmed)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- runs when the user enters their code and the email becomes confirmed
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();

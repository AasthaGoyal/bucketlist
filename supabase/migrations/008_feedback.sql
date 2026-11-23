-- Bucketlist 008: in-app feedback notes. Safe to run more than once.
-- Anyone can send a note; nobody can read notes from the app. Read them in Supabase → Table Editor → feedback.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  email text check (email is null or length(email) <= 200),
  mood text not null check (mood in ('love', 'good', 'confusing', 'bug')),
  message text not null check (length(message) between 1 and 2000),
  page text check (page is null or length(page) <= 200)
);

alter table public.feedback enable row level security;

drop policy if exists "send own feedback" on public.feedback;
create policy "send own feedback" on public.feedback
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "send anonymous feedback" on public.feedback;
create policy "send anonymous feedback" on public.feedback
  for insert to anon with check (user_id is null);

grant insert on public.feedback to anon, authenticated;

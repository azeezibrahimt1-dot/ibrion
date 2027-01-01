-- Run once: Supabase dashboard > SQL Editor > paste > Run
create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  score int not null,
  created_at timestamptz not null default now()
);
alter table public.scores enable row level security;
grant select, insert, update, delete on public.scores to authenticated;
create policy "logged in can read" on public.scores for select to authenticated using (true);
create policy "add own" on public.scores for insert to authenticated with check (auth.uid() = user_id);
create policy "change own" on public.scores for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own" on public.scores for delete to authenticated using (auth.uid() = user_id);

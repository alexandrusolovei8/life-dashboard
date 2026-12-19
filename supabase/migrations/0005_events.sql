-- Calendar events: exams, appointments and anything else with a date.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  kind text not null default 'event' check (kind in ('exam', 'event', 'other')),
  date date not null,
  start_time time,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create index events_user_date_idx on public.events (user_id, date);

alter table public.events enable row level security;

create policy "Own events" on public.events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.events to authenticated;

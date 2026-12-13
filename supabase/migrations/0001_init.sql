-- Life Dashboard: initial schema
-- Every table is owned by a user and protected with Row Level Security,
-- so each person can only read and write their own rows.

-- ---------------------------------------------------------------------------
-- Profiles: per-user settings
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  base_currency char(3) not null default 'EUR',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_date date,
  priority smallint not null default 2 check (priority between 1 and 3), -- 1 high, 2 normal, 3 low
  done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index tasks_user_idx on public.tasks (user_id, done, due_date);

-- ---------------------------------------------------------------------------
-- Expenses (multi-currency)
-- The rate is frozen when the expense is saved, so historical totals
-- never change when exchange rates move.
-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 200),
  category text not null default 'other'
    check (category in ('food', 'transport', 'housing', 'leisure', 'travel', 'health', 'education', 'shopping', 'other')),
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null,
  base_currency char(3) not null,
  rate_to_base numeric(20, 10) not null check (rate_to_base > 0),
  amount_base numeric(14, 2) not null,
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index expenses_user_date_idx on public.expenses (user_id, spent_on desc);

-- ---------------------------------------------------------------------------
-- Habits and daily check-ins
-- ---------------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  weekly_target smallint not null default 7 check (weekly_target between 1 and 7),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.habit_logs (
  habit_id uuid not null references public.habits (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  primary key (habit_id, day)
);
create index habit_logs_user_day_idx on public.habit_logs (user_id, day desc);

-- ---------------------------------------------------------------------------
-- Goals and milestones
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  target_date date,
  created_at timestamptz not null default now()
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index milestones_goal_idx on public.milestones (goal_id, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.tasks      enable row level security;
alter table public.expenses   enable row level security;
alter table public.habits     enable row level security;
alter table public.habit_logs enable row level security;
alter table public.goals      enable row level security;
alter table public.milestones enable row level security;

create policy "Own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Own tasks" on public.tasks
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Own expenses" on public.expenses
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Own habits" on public.habits
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- A log can only point at a habit that belongs to the same user
create policy "Own habit logs" on public.habit_logs
  for all using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

create policy "Own goals" on public.goals
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Own milestones" on public.milestones
  for all using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
  );

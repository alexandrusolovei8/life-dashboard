-- Newer Supabase projects don't grant table access to the API roles
-- automatically. Signed-in users (role "authenticated") get access here;
-- Row Level Security still limits every row to its owner.
-- Signed-out visitors (role "anon") get no access at all.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on
  public.tasks,
  public.expenses,
  public.habits,
  public.habit_logs,
  public.goals,
  public.milestones
to authenticated;

-- Personal API keys, so an iPhone Shortcut can log Apple Pay payments.
-- Only a SHA-256 hash of each key is stored; the key itself is shown once.
-- The shortcut has no Supabase session, so two SECURITY DEFINER functions
-- check the key and act only on the key owner's data.

-- Safe to run even if 0003 was skipped
alter table public.expenses add column if not exists source text;
alter table public.expenses add column if not exists external_id text;
create unique index if not exists expenses_import_unique_idx
  on public.expenses (user_id, source, external_id);

create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default 'Apple Pay' check (char_length(name) between 1 and 60),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.api_tokens enable row level security;

create policy "Own API tokens" on public.api_tokens
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, delete on public.api_tokens to authenticated;

-- Settings of the key's owner (main currency and timezone), or nothing if the key is wrong
create function public.api_token_profile(p_token text)
returns table (base_currency char(3), timezone text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.base_currency, p.timezone
  from public.api_tokens t
  join public.profiles p on p.id = t.user_id
  where t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

-- Log one expense for the key's owner. Repeats with the same external_id are ignored.
create function public.api_log_expense(
  p_token text,
  p_description text,
  p_category text,
  p_amount numeric,
  p_currency text,
  p_rate_to_base numeric,
  p_spent_on date,
  p_source text,
  p_external_id text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_base char(3);
  v_id uuid;
begin
  select t.user_id, p.base_currency into v_user, v_base
  from public.api_tokens t
  join public.profiles p on p.id = t.user_id
  where t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  if v_user is null then
    raise exception 'invalid api token' using errcode = '28000';
  end if;

  update public.api_tokens
  set last_used_at = now()
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  insert into public.expenses (
    user_id, description, category, amount, currency,
    base_currency, rate_to_base, amount_base, spent_on, source, external_id
  )
  values (
    v_user, left(p_description, 200), p_category, round(p_amount, 2), upper(p_currency),
    v_base, p_rate_to_base, round(p_amount * p_rate_to_base, 2), p_spent_on, p_source, p_external_id
  )
  on conflict (user_id, source, external_id) do nothing
  returning id into v_id;

  return json_build_object(
    'inserted', v_id is not null,
    'base_currency', v_base,
    'amount_base', round(p_amount * p_rate_to_base, 2)
  );
end;
$$;

revoke all on function public.api_token_profile(text) from public;
revoke all on function public.api_log_expense(text, text, text, numeric, text, numeric, date, text, text) from public;
grant execute on function public.api_token_profile(text) to anon, authenticated;
grant execute on function public.api_log_expense(text, text, text, numeric, text, numeric, date, text, text) to anon, authenticated;

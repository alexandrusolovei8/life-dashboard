-- Imported expenses remember where they came from (alipay, wechat) and the
-- app's own order number, so importing the same bill twice adds nothing new.
alter table public.expenses
  add column source text,
  add column external_id text;

create unique index expenses_import_unique_idx
  on public.expenses (user_id, source, external_id);

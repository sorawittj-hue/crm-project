-- Ties won deals to the figures in the linked sales workbook. Safe to run more than once.
-- Run after supabase_sales_sheet_migration.sql. Nothing is ever written to the workbook itself.

-- A won deal whose amount still has to be typed into the workbook
alter table public.deals add column if not exists sheet_pending boolean not null default false;

-- The monthly amounts of the workbook that have been accounted for, one row per account and year.
-- Whatever the workbook holds beyond them is new and still needs a deal or an "other sales" mark.
create table if not exists public.sales_sheet_checks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year integer not null check (year between 2000 and 2200),
  person text not null, -- Whose column of the workbook the amounts are from
  amounts jsonb not null check (case when jsonb_typeof(amounts) = 'array' then jsonb_array_length(amounts) = 12 else false end),
  updated_at timestamptz not null default now(),
  unique (owner_id, year)
);

alter table public.sales_sheet_checks enable row level security;
revoke all on public.sales_sheet_checks from anon;
grant select, insert, update, delete on public.sales_sheet_checks to authenticated;

drop policy if exists "Own rows" on public.sales_sheet_checks;
create policy "Own rows" on public.sales_sheet_checks for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

notify pgrst, 'reload schema';

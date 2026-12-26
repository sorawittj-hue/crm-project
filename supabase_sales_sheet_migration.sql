-- Figures read from the team's sales workbook (Excel), one row per account, year and reading day.
-- The app on the computer that has the file reads it and saves the result here. Nothing is ever written to the file.
-- Safe to run more than once. Run before supabase_morning_digest_migration.sql, which uses the table.

create table if not exists public.sales_sheet_days (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year integer not null check (year between 2000 and 2200),
  day date not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  file_name text not null default '',
  file_modified_at timestamptz,
  read_at timestamptz not null default now(),
  unique (owner_id, year, day)
);

alter table public.sales_sheet_days enable row level security;
revoke all on public.sales_sheet_days from anon;
grant select, insert, update, delete on public.sales_sheet_days to authenticated;

-- The file holds colleagues' sales too, so only the account that linked it can read the rows
drop policy if exists "Own rows" on public.sales_sheet_days;
create policy "Own rows" on public.sales_sheet_days for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

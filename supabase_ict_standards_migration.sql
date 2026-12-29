-- Editions of the government's ICT price and specification standard, uploaded from the Tools page.
-- Safe to run more than once. The app ships with one edition and works without this table.

create table if not exists public.ict_standards (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[0-9]{4}-.{1,20}$'), -- Buddhist year and month, such as 2569-10
  label text not null check (char_length(label) <= 60),
  announced text not null default '' check (char_length(announced) <= 60),
  items jsonb not null check (case when jsonb_typeof(items) = 'array' then jsonb_array_length(items) between 1 and 500 else false end),
  notes jsonb not null default '[]'::jsonb check (jsonb_typeof(notes) = 'array'),
  file_name text not null default '' check (char_length(file_name) <= 300),
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- The same public document serves everyone: members read it, only admins change it
alter table public.ict_standards enable row level security;
revoke all on public.ict_standards from anon;
grant select, insert, update, delete on public.ict_standards to authenticated;

drop policy if exists "Members read" on public.ict_standards;
create policy "Members read" on public.ict_standards for select to authenticated using (true);

drop policy if exists "Admins add" on public.ict_standards;
create policy "Admins add" on public.ict_standards for insert to authenticated with check ((select public.is_admin()));

drop policy if exists "Admins change" on public.ict_standards;
create policy "Admins change" on public.ict_standards for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Admins remove" on public.ict_standards;
create policy "Admins remove" on public.ict_standards for delete to authenticated using ((select public.is_admin()));

notify pgrst, 'reload schema';

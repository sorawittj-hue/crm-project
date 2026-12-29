-- Product library: what a member can offer against a customer's TOR.
-- Two kinds of rows: a member's own products, and the company web shop's products, which everyone reads and admins refresh.
-- Prices are before VAT. Safe to run more than once.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid default auth.uid() references auth.users (id) on delete cascade,
  source text not null default 'own' check (source in ('own', 'shop')),
  key text not null unique check (char_length(key) <= 200), -- 'shop:<code>' or '<owner>:<code>': reading the same code again replaces the row
  code text not null default '' check (char_length(code) <= 120),
  name text not null check (char_length(btrim(name)) between 1 and 300),
  brand text not null default '' check (char_length(brand) <= 80),
  kind text not null default 'other' check (kind ~ '^[A-Za-z0-9]{1,30}$'),
  spec text not null default '' check (char_length(spec) <= 20000),
  price numeric(14, 2) check (price is null or price >= 0),
  url text not null default '' check (url = '' or (url ~* '^https?://' and char_length(url) <= 1000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_owner check ((source = 'shop') = (owner_id is null)),
  constraint products_key check (case when source = 'shop' then key like 'shop:%' else key like owner_id::text || ':%' end)
);

create index if not exists products_owner_idx on public.products (owner_id);

alter table public.products enable row level security;
revoke all on public.products from anon;
grant select, insert, update, delete on public.products to authenticated;

drop policy if exists "Read own and shop" on public.products;
create policy "Read own and shop" on public.products for select to authenticated
  using (source = 'shop' or owner_id = (select auth.uid()));

drop policy if exists "Add own" on public.products;
create policy "Add own" on public.products for insert to authenticated
  with check (case when source = 'shop' then (select public.is_admin()) else owner_id = (select auth.uid()) end);

drop policy if exists "Change own" on public.products;
create policy "Change own" on public.products for update to authenticated
  using (case when source = 'shop' then (select public.is_admin()) else owner_id = (select auth.uid()) end)
  with check (case when source = 'shop' then (select public.is_admin()) else owner_id = (select auth.uid()) end);

drop policy if exists "Remove own" on public.products;
create policy "Remove own" on public.products for delete to authenticated
  using (case when source = 'shop' then (select public.is_admin()) else owner_id = (select auth.uid()) end);

notify pgrst, 'reload schema';

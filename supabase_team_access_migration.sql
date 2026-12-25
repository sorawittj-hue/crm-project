-- Team access, account recovery, trash, live sync and stricter row security.
-- Safe to run more than once. Works with both the previous and the current app version.

-- 1. Settings that follow the account instead of one browser -----------------------------------
alter table public.app_settings add column if not exists preferences jsonb not null default '{}'::jsonb;
alter table public.app_settings add column if not exists company_profile jsonb not null default '{}'::jsonb;
-- A new account starts without a target instead of with an invented one
alter table public.app_settings alter column monthly_target set default 0, alter column member_target set default 0;

-- 2. People the admin has already approved: no trial, no lock ----------------------------------
create table if not exists public.approved_emails (
  email text primary key check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.approved_emails enable row level security;
revoke all on public.approved_emails from anon;
drop policy if exists "Admins manage approved emails" on public.approved_emails;
create policy "Admins manage approved emails" on public.approved_emails
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_user boolean := not exists (select 1 from public.user_profiles);
  approved boolean := exists (select 1 from public.approved_emails where email = lower(new.email));
begin
  insert into public.user_profiles (id, email, full_name, role, plan_type, trial_ends_at, created_at)
  values (
    new.id::text,
    new.email,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    case when first_user then 'admin' else 'member' end,
    case when approved then 'pro' else 'trial' end,
    case when approved then null else now() + interval '3 days' end,
    now()
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Accounts without a profile never showed up in the admin's list. Their trial starts now, as it did at their next sign-in before.
insert into public.user_profiles (id, email, full_name, role, plan_type, trial_ends_at, created_at)
select u.id::text, u.email, coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)), 'member', 'trial', now() + interval '3 days', u.created_at
from auth.users u
where u.email is not null and not exists (select 1 from public.user_profiles p where p.id = u.id::text)
on conflict (id) do nothing;

-- 3. What an admin can do for another person ---------------------------------------------------
create or replace function public.approve_members(emails text[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  cleaned text[];
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select array_agg(distinct e) into cleaned
  from (select lower(btrim(x)) as e from unnest(emails) x) s
  where e ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
  if cleaned is null then return 0; end if;
  insert into public.approved_emails (email) select unnest(cleaned) on conflict (email) do nothing;
  -- Matched on the sign-in email, which people cannot edit in their profile
  update public.user_profiles p set plan_type = 'pro', trial_ends_at = null
  from auth.users u
  where u.id::text = p.id and lower(u.email) = any (cleaned) and p.role <> 'admin' and coalesce(p.plan_type, 'trial') not in ('pro', 'suspended');
  return cardinality(cleaned);
end $$;

-- Checks that `target` is a member the caller may manage, and returns the profile
create or replace function public.admin_target(target uuid) returns public.user_profiles
language plpgsql stable security definer set search_path = '' as $$
declare
  found_row public.user_profiles;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into found_row from public.user_profiles where id = target::text;
  if found_row.id is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  if found_row.id = auth.uid()::text or found_row.role = 'admin' then
    raise exception 'Admin accounts cannot be managed this way' using errcode = '42501';
  end if;
  return found_row;
end $$;

-- Someone the admin just signed up: no confirmation mail needed, and they pick their own password at first sign-in
create or replace function public.admin_finish_new_user(target uuid, new_plan text, trial_until timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_target(target);
  if new_plan not in ('pro', 'trial') then raise exception 'Unknown plan' using errcode = '22023'; end if;
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now()),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"temp_password": true}'::jsonb
  where id = target and created_at > now() - interval '1 hour';
  if not found then raise exception 'Only for accounts created in the last hour' using errcode = '22023'; end if;
  update public.user_profiles
  set plan_type = new_plan, trial_ends_at = case when new_plan = 'trial' then trial_until end
  where id = target::text;
end $$;

create or replace function public.admin_set_password(target uuid, new_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_target(target);
  if length(coalesce(new_password, '')) < 8 or octet_length(new_password) > 72 then
    raise exception 'Password must be 8 to 72 characters' using errcode = '22023';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"temp_password": true}'::jsonb,
      updated_at = now()
  where id = target;
  delete from auth.sessions where user_id = target;
  insert into public.audit_log (table_name, record_id, action, changed_by, new_data)
  values ('user_profiles', target::text, 'UPDATE', auth.uid(), '{"password_reset": true}'::jsonb);
end $$;

create or replace function public.admin_transfer_data(from_user uuid, to_user uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  moved integer;
begin
  perform public.admin_target(from_user);
  if from_user = to_user or not exists (select 1 from auth.users where id = to_user) then
    raise exception 'Pick another person' using errcode = '22023';
  end if;
  update public.customers set owner_id = to_user, created_by = to_user::text where owner_id = from_user;
  update public.deals set owner_id = to_user, assigned_to = to_user::text where owner_id = from_user;
  get diagnostics moved = row_count;
  update public.activities set owner_id = to_user, created_by = to_user::text where owner_id = from_user;
  delete from public.notifications where owner_id = from_user;
  return moved;
end $$;

-- Removes the sign-in and everything the person still owns
create or replace function public.admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  profile public.user_profiles := public.admin_target(target);
begin
  insert into public.audit_log (table_name, record_id, action, changed_by, old_data)
  values ('user_profiles', target::text, 'DELETE', auth.uid(), to_jsonb(profile));
  delete from public.approved_emails where email = lower(profile.email);
  delete from public.user_profiles where id = target::text;
  delete from auth.users where id = target;
end $$;

-- One row per person, for the team page
create or replace function public.team_overview() returns table (
  id text, full_name text, email text, role text, plan_type text, trial_ends_at timestamptz, created_at timestamptz, last_seen_at timestamptz,
  personal_target numeric, open_count bigint, open_value numeric, won_count bigint, won_value numeric, won_last_month numeric,
  won_total bigint, lost_total bigint, overdue_count bigint, quiet_count bigint, late_tasks bigint, week_activities bigint
)
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
  month_start date := date_trunc('month', today)::date;
  next_month date := (month_start + interval '1 month')::date;
  last_month date := (month_start - interval '1 month')::date;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  select p.id, p.full_name, p.email, p.role, p.plan_type, p.trial_ends_at, p.created_at, p.last_seen_at, coalesce(p.personal_target, 0),
    d.open_count, coalesce(d.open_value, 0), d.won_count, coalesce(d.won_value, 0), coalesce(d.won_last_month, 0),
    d.won_total, d.lost_total, d.overdue_count, d.quiet_count, a.late_tasks, a.week_activities
  from public.user_profiles p
  cross join lateral (
    select
      count(*) filter (where s.is_open) as open_count,
      sum(s.value) filter (where s.is_open) as open_value,
      count(*) filter (where s.stage = 'won' and s.closed_on >= month_start and s.closed_on < next_month) as won_count,
      sum(s.value) filter (where s.stage = 'won' and s.closed_on >= month_start and s.closed_on < next_month) as won_value,
      sum(s.value) filter (where s.stage = 'won' and s.closed_on >= last_month and s.closed_on < month_start) as won_last_month,
      count(*) filter (where s.stage = 'won') as won_total,
      count(*) filter (where s.stage = 'lost') as lost_total,
      count(*) filter (where s.is_open and s.expected_close_date < today) as overdue_count,
      count(*) filter (where s.is_open and coalesce(s.last_activity, s.created_at) < now() - interval '14 days') as quiet_count
    from (
      select x.*, x.stage not in ('won', 'lost') as is_open, coalesce(x.actual_close_date, (x.updated_at at time zone 'Asia/Bangkok')::date) as closed_on
      from public.deals x where x.owner_id = p.id::uuid and x.deleted_at is null
    ) s
  ) d
  cross join lateral (
    select
      count(*) filter (where t.scheduled_at < now() and t.completed_at is null) as late_tasks,
      count(*) filter (where t.created_at > now() - interval '7 days') as week_activities
    from public.activities t where t.owner_id = p.id::uuid
  ) a
  order by coalesce(d.won_value, 0) desc, coalesce(d.open_value, 0) desc;
end $$;

-- The admin's company details, for quotations made by people with full access
create or replace function public.team_company() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('company_name', s.company_name, 'company_profile', s.company_profile)
  from public.user_profiles boss
  join public.app_settings s on s.id = boss.id
  where boss.role = 'admin' and coalesce(s.company_name, '') <> ''
    and exists (select 1 from public.user_profiles me where me.id = auth.uid()::text and (me.role = 'admin' or me.plan_type = 'pro'))
  order by boss.created_at
  limit 1;
$$;

-- 4. Row security: everyone sees their own rows, admins see all --------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'email' = 'sorawittj@gmail.com', false)
    or exists (select 1 from public.user_profiles where id = auth.uid()::text and role = 'admin');
$$;

do $$
declare
  t text;
begin
  foreach t in array array['deals', 'customers', 'activities', 'team_members', 'email_templates'] loop
    execute format('alter table public.%I alter column owner_id set default auth.uid()', t);
    execute format('drop policy if exists "Own rows" on public.%I', t);
    execute format('create policy "Own rows" on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('drop policy if exists "Admins see all" on public.%I', t);
    execute format('create policy "Admins see all" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;
drop policy if exists "Users can manage their deals" on public.deals;
drop policy if exists user_deals on public.deals;
drop policy if exists "Users can manage their customers" on public.customers;
drop policy if exists user_customers on public.customers;
drop policy if exists "Users can manage their activities" on public.activities;
drop policy if exists user_activities on public.activities;
drop policy if exists "Users can manage their team members" on public.team_members;
drop policy if exists team_admin_write on public.team_members;
drop policy if exists user_email_templates on public.email_templates;

drop policy if exists "Own rows" on public.notifications;
create policy "Own rows" on public.notifications for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "Users can manage their notifications" on public.notifications;
drop policy if exists user_notifications on public.notifications;

drop policy if exists "Own rows" on public.app_settings;
create policy "Own rows" on public.app_settings for all to authenticated
  using (id = (select auth.uid())::text) with check (id = (select auth.uid())::text and owner_id = (select auth.uid()));
drop policy if exists "Users can manage their settings" on public.app_settings;
drop policy if exists app_settings_admin_write on public.app_settings;

drop policy if exists "Admins only" on public.settings;
create policy "Admins only" on public.settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists settings_admin_write on public.settings;

drop policy if exists "Own rows" on public.monthly_sales;
create policy "Own rows" on public.monthly_sales for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "Admins read all" on public.monthly_sales;
create policy "Admins read all" on public.monthly_sales for select to authenticated using ((select public.is_admin()));
drop policy if exists "Users can delete their own monthly sales" on public.monthly_sales;
drop policy if exists "Users can insert their own monthly sales" on public.monthly_sales;
drop policy if exists "Users can update their own monthly sales" on public.monthly_sales;
drop policy if exists "Users can view their own monthly sales" on public.monthly_sales;

drop policy if exists "Own rows" on public.pipeline_stages;
create policy "Own rows" on public.pipeline_stages for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "Users manage own pipeline stages" on public.pipeline_stages;

drop policy if exists "Own entries or admin" on public.audit_log;
create policy "Own entries or admin" on public.audit_log for select to authenticated
  using (changed_by = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Users can read their audit log" on public.audit_log;

drop policy if exists "Read own or admin" on public.user_profiles;
create policy "Read own or admin" on public.user_profiles for select to authenticated
  using (id = (select auth.uid())::text or (select public.is_admin()));
drop policy if exists "Update own or admin" on public.user_profiles;
create policy "Update own or admin" on public.user_profiles for update to authenticated
  using (id = (select auth.uid())::text or (select public.is_admin()))
  with check (id = (select auth.uid())::text or (select public.is_admin()));
drop policy if exists "Admins add and remove" on public.user_profiles;
drop policy if exists "Admins add" on public.user_profiles;
create policy "Admins add" on public.user_profiles for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins remove" on public.user_profiles;
create policy "Admins remove" on public.user_profiles for delete to authenticated using ((select public.is_admin()));
drop policy if exists "Admin read all on user_profiles" on public.user_profiles;
drop policy if exists "Allow admin all access on user_profiles" on public.user_profiles;
drop policy if exists "Allow self updates on user_profiles" on public.user_profiles;
drop policy if exists "Self read on user_profiles" on public.user_profiles;
drop policy if exists "admin delete" on public.user_profiles;
drop policy if exists "update own" on public.user_profiles;
drop policy if exists "view own or admin" on public.user_profiles;

-- 5. Functions: fixed search path, and only the people who need them may call them --------------
alter function public.update_updated_at_column() set search_path = '';
create or replace function public.update_deal_last_activity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.deal_id is not null then
    update public.deals set last_activity = now() where id = new.deal_id;
  end if;
  return new;
end $$;

revoke execute on function public.handle_new_user(), public.record_audit_event(), public.verify_user_profile_integrity(),
  public.update_updated_at_column(), public.update_deal_last_activity() from public, anon, authenticated;
revoke execute on function public.is_admin(), public.get_my_role() from public, anon;
grant execute on function public.is_admin(), public.get_my_role() to authenticated, service_role;
revoke execute on function public.approve_members(text[]), public.admin_target(uuid), public.admin_finish_new_user(uuid, text, timestamptz),
  public.admin_set_password(uuid, text), public.admin_transfer_data(uuid, uuid), public.admin_delete_user(uuid),
  public.team_overview(), public.team_company() from public, anon;
revoke execute on function public.admin_target(uuid) from authenticated;
grant execute on function public.approve_members(text[]), public.admin_finish_new_user(uuid, text, timestamptz),
  public.admin_set_password(uuid, text), public.admin_transfer_data(uuid, uuid), public.admin_delete_user(uuid),
  public.team_overview(), public.team_company() to authenticated;

-- 6. Changes made on one device show up on the others ------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['deals', 'customers', 'activities'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

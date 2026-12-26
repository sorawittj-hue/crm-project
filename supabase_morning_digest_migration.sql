-- Morning summary to LINE / Telegram / webhook, sent by the database itself.
-- Each person turns it on in Settings > การเชื่อมต่อ and picks the hour (app_settings.integrations.digest).
-- Needs pg_cron and pg_net, and the table from supabase_sales_sheet_migration.sql. Safe to run more than once.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.digest_log (
  owner_id uuid not null,
  sent_on date not null,
  sent_at timestamptz not null default now(),
  request_ids bigint[] not null default '{}',
  failed boolean,
  primary key (owner_id, sent_on)
);
alter table private.digest_log enable row level security;

create or replace function private.baht(n numeric) returns text
language sql immutable set search_path = '' as $$ select '฿' || to_char(round(coalesce(n, 0)), 'FM999,999,999,999,990') $$;

-- Full access, admin, or still inside the trial
create or replace function private.can_use(uid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = uid::text and p.plan_type is distinct from 'suspended'
      and (p.role = 'admin' or p.plan_type = 'pro' or coalesce(p.trial_ends_at, p.created_at + interval '3 days') > now())
  );
$$;

create or replace function private.build_digest(uid uuid) returns text
language plpgsql stable set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
  month_start date := date_trunc('month', today)::date;
  days text[] := array['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  months text[] := array['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  prefs jsonb;
  goal numeric;
  body text := '';
  part text;
  total integer;
  amount numeric;
  sheet jsonb;
  sheet_day date;
  figures jsonb;
begin
  select s.integrations -> 'digest' into prefs from public.app_settings s where s.id = uid::text;

  -- Appointments: late ones first, then today by time
  select count(*), string_agg(line, E'\n' order by at) filter (where rank <= 5) into total, part
  from (
    select t.scheduled_at as at, row_number() over (order by t.scheduled_at) as rank,
      '• ' || case when (t.scheduled_at at time zone 'Asia/Bangkok')::date < today
        then 'เลยนัด ' || (today - (t.scheduled_at at time zone 'Asia/Bangkok')::date) || ' วัน'
        else to_char(t.scheduled_at at time zone 'Asia/Bangkok', 'HH24:MI') end
      || ' ' || left(t.title, 80) || coalesce(' (' || nullif(coalesce(d.company, d.title), '') || ')', '') as line
    from public.activities t left join public.deals d on d.id = t.deal_id
    where t.owner_id = uid and t.completed_at is null and t.scheduled_at is not null
      and (t.scheduled_at at time zone 'Asia/Bangkok')::date <= today
      and (d.id is null or (d.deleted_at is null and d.stage not in ('won', 'lost')))
  ) q;
  if total > 0 then
    body := body || E'\n\n📌 นัดที่ต้องทำ ' || total || E' งาน\n' || part || case when total > 5 then E'\n  และอีก ' || (total - 5) || ' งาน' else '' end;
  end if;

  select count(*), sum(value), string_agg(line, E'\n' order by rank) filter (where rank <= 5) into total, amount, part
  from (
    select d.value, row_number() over (order by d.value desc nulls last) as rank,
      '• ' || left(coalesce(nullif(d.company, ''), d.title), 60) || ' ' || private.baht(d.value) || ' เลย ' || (today - d.expected_close_date) || ' วัน' as line
    from public.deals d
    where d.owner_id = uid and d.deleted_at is null and d.stage not in ('won', 'lost') and d.expected_close_date < today
  ) q;
  if total > 0 then
    body := body || E'\n\n⏰ เลยวันปิด ' || total || ' ดีล รวม ' || private.baht(amount) || E'\n' || part || case when total > 5 then E'\n  และอีก ' || (total - 5) || ' ดีล' else '' end;
  end if;

  select count(*), sum(value), string_agg(line, E'\n' order by rank) filter (where rank <= 5) into total, amount, part
  from (
    select d.value, row_number() over (order by d.expected_close_date, d.value desc nulls last) as rank,
      '• ' || left(coalesce(nullif(d.company, ''), d.title), 60) || ' ' || private.baht(d.value) || ' '
      || case d.expected_close_date - today when 0 then 'วันนี้' when 1 then 'พรุ่งนี้' else 'อีก ' || (d.expected_close_date - today) || ' วัน' end as line
    from public.deals d
    where d.owner_id = uid and d.deleted_at is null and d.stage not in ('won', 'lost') and d.expected_close_date between today and today + 7
  ) q;
  if total > 0 then
    body := body || E'\n\n🎯 ถึงวันปิดใน 7 วัน ' || total || ' ดีล รวม ' || private.baht(amount) || E'\n' || part || case when total > 5 then E'\n  และอีก ' || (total - 5) || ' ดีล' else '' end;
  end if;

  select coalesce(sum(d.value), 0) into amount from public.deals d
  where d.owner_id = uid and d.deleted_at is null and d.stage = 'won'
    and coalesce(d.actual_close_date, (d.updated_at at time zone 'Asia/Bangkok')::date) between month_start and today;
  select coalesce(nullif(p.personal_target, 0), nullif(s.monthly_target, 0)) into goal
  from public.user_profiles p left join public.app_settings s on s.id = p.id where p.id = uid::text;

  -- The linked sales file, when it has a figure for this month, counts more than the deals in the app
  select r.data, r.day into sheet, sheet_day from public.sales_sheet_days r
  where r.owner_id = uid and r.year = extract(year from today)::int order by r.day desc limit 1;
  figures := sheet -> 'people' -> (sheet ->> 'me')::int;
  part := figures -> 'sales' ->> (extract(month from today)::int - 1);
  if part is not null then
    amount := part::numeric;
    if (sheet ->> 'useTargets')::boolean then
      goal := coalesce(nullif((figures -> 'targets' ->> (extract(month from today)::int - 1))::numeric, 0), goal);
    end if;
  end if;
  body := body || case when part is null then E'\n\n💰 เดือนนี้ปิดได้ ' else E'\n\n💰 ยอดขายเดือนนี้ ' end || private.baht(amount)
    || case when goal > 0 then ' จากเป้า ' || private.baht(goal) || ' (' || round(amount * 100 / goal) || '%)' else '' end
    || case when part is null then '' else ' ตามไฟล์ที่อ่านเมื่อ ' || extract(day from sheet_day) || ' ' || months[extract(month from sheet_day)::int] end;

  return 'สรุปเช้านี้ วัน' || days[extract(dow from today)::int + 1] || ' ' || extract(day from today) || ' ' || months[extract(month from today)::int]
    || body
    || case when prefs ->> 'url' ~ '^https://[a-z0-9.-]+$' then E'\n\nเปิดงานวันนี้: ' || (prefs ->> 'url') || '/command' else '' end;
end $$;

create or replace function private.send_digest(uid uuid) returns bigint[]
language plpgsql security definer set search_path = '' as $$
declare
  channels jsonb;
  message text := private.build_digest(uid);
  ids bigint[] := '{}';
begin
  select integrations into channels from public.app_settings where id = uid::text;
  if (channels #>> '{line_oa,enabled}') = 'true' and channels #>> '{line_oa,channel_token}' <> '' and channels #>> '{line_oa,user_id}' <> '' then
    ids := ids || net.http_post(
      url := 'https://api.line.me/v2/bot/message/push',
      body := jsonb_build_object('to', btrim(channels #>> '{line_oa,user_id}'), 'messages', jsonb_build_array(jsonb_build_object('type', 'text', 'text', left(message, 4900)))),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || btrim(channels #>> '{line_oa,channel_token}')));
  end if;
  if (channels #>> '{telegram,enabled}') = 'true' and btrim(channels #>> '{telegram,bot_token}') ~ '^[0-9]+:[A-Za-z0-9_-]+$' and channels #>> '{telegram,chat_id}' <> '' then
    ids := ids || net.http_post(
      url := 'https://api.telegram.org/bot' || btrim(channels #>> '{telegram,bot_token}') || '/sendMessage',
      body := jsonb_build_object('chat_id', btrim(channels #>> '{telegram,chat_id}'), 'text', left(message, 4000), 'disable_web_page_preview', true),
      headers := '{"Content-Type": "application/json"}'::jsonb);
  end if;
  -- Public host names only: no IP addresses, ports or internal names
  if (channels #>> '{webhook,enabled}') = 'true' and lower(channels #>> '{webhook,webhook_url}') ~ '^https://([a-z0-9-]+\.)+[a-z]{2,}(/|\?|$)' then
    ids := ids || net.http_post(
      url := channels #>> '{webhook,webhook_url}',
      body := jsonb_build_object('event', 'DAILY_DIGEST', 'text', message, 'data', '{}'::jsonb),
      headers := jsonb_strip_nulls(jsonb_build_object('Content-Type', 'application/json', 'X-Nova-Signature', nullif(channels #>> '{webhook,secret_key}', ''))));
  end if;
  return ids;
end $$;

-- Runs every hour: sends to everyone whose chosen hour it is, once a day
create or replace function private.run_digests() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  local_now timestamp := now() at time zone 'Asia/Bangkok';
  person record;
  ids bigint[];
  sent integer := 0;
begin
  update private.digest_log l
  set failed = (select coalesce(bool_or(r.error_msg is not null or r.timed_out or r.status_code not between 200 and 299), true) from net._http_response r where r.id = any (l.request_ids))
  where l.failed is null and l.sent_at < now() - interval '5 minutes';
  delete from private.digest_log where sent_on < local_now::date - 60;

  for person in
    select s.id::uuid as uid from public.app_settings s
    where s.id ~ '^[0-9a-f-]{36}$' and s.integrations #>> '{digest,enabled}' = 'true'
      and s.integrations #>> '{digest,hour}' = extract(hour from local_now)::int::text
  loop
    begin
      if private.can_use(person.uid) then
        insert into private.digest_log (owner_id, sent_on) values (person.uid, local_now::date) on conflict do nothing;
        if found then
          ids := private.send_digest(person.uid);
          if cardinality(ids) = 0 then
            delete from private.digest_log where owner_id = person.uid and sent_on = local_now::date;
          else
            update private.digest_log set request_ids = ids where owner_id = person.uid and sent_on = local_now::date;
            sent := sent + 1;
          end if;
        end if;
      end if;
    exception when others then
      raise warning 'digest for % failed: %', person.uid, sqlerrm;
    end;
  end loop;
  return sent;
end $$;

-- What the signed-in person would get right now
create or replace function public.my_digest() returns text
language sql stable security definer set search_path = '' as $$ select private.build_digest(auth.uid()) where auth.uid() is not null $$;

create or replace function public.my_digest_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('sent_at', sent_at, 'failed', failed) from private.digest_log where owner_id = auth.uid() order by sent_on desc limit 1;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.my_digest(), public.my_digest_status() from public, anon;
grant execute on function public.my_digest(), public.my_digest_status() to authenticated;

select cron.schedule('nova-morning-digest', '0 * * * *', 'select private.run_digests()');

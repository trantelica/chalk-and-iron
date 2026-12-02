-- Chalk and Iron, Phase 5, stage 5C: notifications, the server side
-- (2 December 2026). Follows docs/TECHNICAL_DESIGN.md Section 7
-- ("Notifications: the three switches, coach cards and the daily reminder")
-- and docs/SPEC.md Section 2, "Other".
--
-- Plain-language summary for Nate:
--   * Your account gets three notification switches: rest alerts (on),
--     coach cards (on) and the daily reminder (off), and a reminder time that
--     starts at 7:00 am. They apply to every phone you allowed notifications
--     on. Settings (stage 5E) will show them; until then they keep these
--     starting values.
--   * When your coach adds a card, your phones get one notification for it,
--     showing what the card is, which opens the Coach screen. A card sent from
--     your own planner sends none. A coach that repeats itself within a minute
--     adds no second card, so no second notification.
--   * With the daily reminder on, at your time in your own time zone, your
--     phones get "Today: <workout>" on a day with a planned workout you have
--     not started yet. Never on a rest day, never twice on one day.
--   * Two new scheduled jobs: one every minute looks for reminders that are
--     due; one every 5 seconds hands waiting notifications to the app's
--     server, which sends them. Nothing you have is changed. Safe to run more
--     than once.

-- ---------------------------------------------------------------------------
-- 1. The three switches and the reminder time, on the account
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists notify_rest_alerts boolean not null default true,
  add column if not exists notify_coach_cards boolean not null default true,
  add column if not exists reminder_on boolean not null default false,
  add column if not exists reminder_time time not null default '07:00',
  -- When the reminder was last turned on or its time changed: a reminder is
  -- sent only for a time that comes after this, so turning it on at 7:30 for
  -- 7:00 does not send one at once.
  add column if not exists reminder_set_at timestamptz;

alter table public.profiles drop constraint if exists reminder_time_whole_minute;
alter table public.profiles add constraint reminder_time_whole_minute
  check (extract(second from reminder_time) = 0);

-- The settings as the app reads them (stage 5E's Settings page; and the
-- workout screen, so "Turn on rest alerts" respects the rest-alert switch).
-- Only the person's own sign-in: a coach's pass is refused.
create or replace function public.get_notification_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  p public.profiles;
begin
  if me is null then
    raise exception 'Only you can see your notification settings, signed in to the app.' using errcode = '42501';
  end if;
  select * into p from public.profiles where id = me;
  return jsonb_build_object(
    'rest_alerts', p.notify_rest_alerts,
    'coach_cards', p.notify_coach_cards,
    'daily_reminder', p.reminder_on,
    'reminder_time', to_char(p.reminder_time, 'HH24:MI'),
    'time_zone', p.time_zone);
end $$;

-- Changes any of the four. p_settings holds only what changes, for example
--   { "daily_reminder": true, "reminder_time": "06:30" }
-- Switches are true or false; the time is 24-hour "HH:MM" in the person's own
-- time zone. Anything else is refused with a plain message and nothing is
-- changed. Returns the settings as they now are (as get_notification_settings).
create or replace function public.set_notification_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  k text;
  v_time time;
  cur public.profiles;
  rem_on boolean;
begin
  if me is null then
    raise exception 'Only you can change your notification settings, signed in to the app.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_settings) is distinct from 'object' then
    raise exception 'Send the settings to change, for example {"daily_reminder": true}.' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_settings) loop
    if k not in ('rest_alerts', 'coach_cards', 'daily_reminder', 'reminder_time') then
      raise exception '"%" is not a notification setting. The settings are rest_alerts, coach_cards, daily_reminder and reminder_time.', k
        using errcode = '22023';
    end if;
    if k <> 'reminder_time' and jsonb_typeof(p_settings -> k) is distinct from 'boolean' then
      raise exception '% is on or off: true or false.', k using errcode = '22023';
    end if;
  end loop;
  if p_settings ? 'reminder_time' then
    if jsonb_typeof(p_settings -> 'reminder_time') is distinct from 'string'
       or (p_settings ->> 'reminder_time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'The reminder time is 24-hour "HH:MM", for example "07:00" or "18:30".' using errcode = '22023';
    end if;
    v_time := (p_settings ->> 'reminder_time')::time;
  end if;

  select * into cur from public.profiles where id = me for update;
  rem_on := coalesce((p_settings ->> 'daily_reminder')::boolean, cur.reminder_on);
  update public.profiles set
    notify_rest_alerts = coalesce((p_settings ->> 'rest_alerts')::boolean, notify_rest_alerts),
    notify_coach_cards = coalesce((p_settings ->> 'coach_cards')::boolean, notify_coach_cards),
    reminder_on = rem_on,
    reminder_time = coalesce(v_time, reminder_time),
    -- Turning the reminder on, or changing its time, starts it afresh.
    reminder_set_at = case
      when rem_on and (not cur.reminder_on or (v_time is not null and v_time <> cur.reminder_time)) then now()
      else reminder_set_at end
  where id = me;
  return public.get_notification_settings();
end $$;

revoke all on function public.get_notification_settings(), public.set_notification_settings(jsonb) from public, anon;
grant execute on function public.get_notification_settings(), public.set_notification_settings(jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. The notifications waiting to be sent, and those sent
-- ---------------------------------------------------------------------------

-- One row per notification to send: a coach's card (ref: the card's id) or a
-- day's reminder (ref: the day, as YYYY-MM-DD). One of each per person and
-- ref, ever, which is what makes "once per card" and "at most one reminder a
-- day" hold even if a job runs late or twice. The app's server sends each row
-- once (sent_at), and records what happened (result). Server only: nobody
-- signed in can read or write it.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('coach_card', 'reminder')),
  ref text not null,
  created_at timestamptz not null default now(),
  handed_at timestamptz,
  sent_at timestamptz,
  result text,
  unique (user_id, kind, ref)
);
create index if not exists notifications_waiting on public.notifications (created_at) where handed_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select, insert, update, delete on public.notifications to service_role;

-- ---------------------------------------------------------------------------
-- 3. A coach's card: one notification, when it is added
-- ---------------------------------------------------------------------------

-- Runs after a card is added. Only a card a connected coach added
-- (add_coach_proposal): not a day sent from the planner, and not a card loaded
-- by the server (the coach eval reset). Only while the coach-card switch is on
-- and a phone has allowed notifications. A repeated call inside the one-minute
-- guard adds no card, so this never runs for it.
create or replace function app.queue_coach_card_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source is distinct from 'planner' and new.status = 'pending' and app.is_coach()
     and exists (select 1 from public.profiles p where p.id = new.user_id and p.notify_coach_cards)
     and exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id) then
    insert into public.notifications (user_id, kind, ref) values (new.user_id, 'coach_card', new.id::text)
    on conflict (user_id, kind, ref) do nothing;
  end if;
  return null;
end $$;

drop trigger if exists queue_coach_card_notification on public.proposals;
create trigger queue_coach_card_notification after insert on public.proposals
  for each row execute function app.queue_coach_card_notification();

-- ---------------------------------------------------------------------------
-- 4. The daily reminder: which are due
-- ---------------------------------------------------------------------------

-- The training day at a moment, in a time zone: the day rolls over at 3:00 am
-- (as app.training_day_now).
create or replace function app.training_day_at(p_at timestamptz, p_tz text) returns date
language sql stable set search_path = '' as $$
  select ((p_at at time zone p_tz) - interval '3 hours')::date
$$;

-- When a training day's reminder is due: the reminder time on that day, in the
-- person's time zone, as their clock reads it that day (so 7:00 am stays
-- 7:00 am across a daylight-saving change). A time before 3:00 am belongs to
-- the end of the training day, so it is that clock time early the next
-- calendar morning. The only times a change touches are in the night: one
-- skipped when clocks jump forward (2:30 am) is sent an hour on by the clock
-- (3:30 am), and one that happens twice when clocks go back (1:30 am) is sent
-- the second time.
create or replace function app.reminder_due_at(p_day date, p_time time, p_tz text) returns timestamptz
language sql stable set search_path = '' as $$
  select ((case when p_time >= time '03:00' then p_day else p_day + 1 end) + p_time) at time zone p_tz
$$;

-- How late a reminder may still be sent if the job runs late: an hour.
-- Queues one reminder row for each person whose reminder is due at p_now:
--   * the reminder is on, the account is active and not being deleted, and a
--     phone has allowed notifications;
--   * p_now is at or after a training day's reminder time, and less than an
--     hour after. The day before is looked at too, so a time between 2:00 and
--     3:00 am still goes out when the job runs late past the 3:00 am rollover,
--     or on the night clocks jump forward;
--   * that time came after the reminder was turned on or last changed;
--   * no reminder row for that training day yet (at most one a day, however
--     often this runs).
-- Whether the day has a planned workout not yet started is checked when the
-- row is sent (/api/notify-due), with the same rule Home uses for Today
-- (src/rules/today.ts), so a rest day sends nothing. Returns how many it queued.
create or replace function app.queue_due_reminders(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  with zones as (select name from pg_catalog.pg_timezone_names),
  -- Only time zones the database knows, so one bad entry cannot stop the job for everyone.
  people as materialized (
    select p.id, app.training_day_at(p_now, p.time_zone) as today, p.reminder_time, p.time_zone, p.reminder_set_at
    from public.profiles p
    where p.reminder_on and p.account_status = 'active' and p.delete_requested_at is null
      and p.time_zone in (select name from zones)
      and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
  ),
  due as (
    select x.id as user_id, d.day, x.reminder_set_at, app.reminder_due_at(d.day, x.reminder_time, x.time_zone) as at
    from people x cross join lateral (values (x.today), (x.today - 1)) as d (day)
  ),
  added as (
    insert into public.notifications (user_id, kind, ref)
    select d.user_id, 'reminder', d.day::text from due d
    where p_now >= d.at and p_now < d.at + interval '1 hour'
      and d.at >= coalesce(d.reminder_set_at, '-infinity'::timestamptz)
    on conflict (user_id, kind, ref) do nothing
    returning 1
  )
  select count(*)::integer into n from added;
  -- Rows past use: a month is plenty to keep "once" true and to look back.
  delete from public.notifications where created_at < p_now - interval '30 days';
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Handing waiting notifications to the app's server
-- ---------------------------------------------------------------------------

-- Every 5 seconds: each notification not yet handed over, from the last ten
-- minutes, goes to /api/notify-due, which checks it is still wanted, marks it
-- sent and sends it to the person's phones. A backlog older than ten minutes
-- (if the scheduler was stopped) is never sent late.
create or replace function app.hand_over_notifications() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  a record;
  n integer := 0;
begin
  for a in
    update public.notifications set handed_at = now()
    where handed_at is null and sent_at is null and created_at > now() - interval '10 minutes'
    returning id
  loop
    perform net.http_post(
      url := 'https://chalkandiron.vercel.app/api/notify-due',
      body := jsonb_build_object('id', a.id),
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 30000
    );
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function app.queue_coach_card_notification(), app.training_day_at(timestamptz, text),
  app.reminder_due_at(date, time, text), app.queue_due_reminders(timestamptz), app.hand_over_notifications()
  from public, anon, authenticated;

-- The two scheduled jobs. Only where the scheduler exists (the live project
-- and Supabase's local version; the in-memory test database has none, and
-- tests the functions above directly).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.unschedule(jobid) from cron.job where jobname in ('notifications', 'daily-reminders');
    perform cron.schedule('notifications', '5 seconds', 'select app.hand_over_notifications()');
    perform cron.schedule('daily-reminders', '* * * * *', 'select app.queue_due_reminders(now())');
  end if;
end $$;

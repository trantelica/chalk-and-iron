-- Chalk and Iron, Phase 6, stage 6A: the time zone can be changed
-- (5 December 2026). Follows docs/TECHNICAL_DESIGN.md Section 13 (stage 6A)
-- and Section 7 ("Notifications"), and docs/SPEC.md Section 5 (Settings).
--
-- Plain-language summary for Nate:
--   * Your account's time zone can now be changed in Settings, under
--     Notifications. Only a real time zone name is kept (for example
--     "America/Denver"); anything else is refused with a plain message.
--   * A change takes effect at once: the training day (which rolls over at
--     3:00 am), Home and the daily reminder all follow the new zone.
--   * A change starts the daily reminder afresh, as turning it on does, so a
--     reminder time that has already passed in the new zone is not sent late.
--     One training day still never gets two reminders.
--   * Any account whose time zone is not a real zone name (there should be
--     none) is set to America/Denver, the starting zone. Safe to run more
--     than once.

-- ---------------------------------------------------------------------------
-- 1. What counts as a real time zone name
-- ---------------------------------------------------------------------------

-- A zone name from the IANA list, as phones and browsers give them:
-- "Area/Place" (for example America/Denver, America/Argentina/Buenos_Aires),
-- or UTC. It must also be a zone this database knows, so the training day
-- and the reminder can be worked out in it. Old aliases (US/Mountain), fixed
-- offsets (Etc/GMT+7, EST5EDT) and file paths (posix/...) are refused.
create or replace function app.is_time_zone(p_zone text) returns boolean
language sql stable set search_path = '' as $$
  select p_zone is not null
    and (p_zone = 'UTC'
         or p_zone ~ '^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)/[A-Za-z0-9_+-]+(/[A-Za-z0-9_+-]+)?$')
    and exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_zone)
$$;

revoke all on function app.is_time_zone(text) from public, anon;
grant execute on function app.is_time_zone(text) to authenticated, service_role;

-- Bring any account that does not meet it in line (pre-release rule, AGENTS.md).
update public.profiles set time_zone = 'America/Denver' where not app.is_time_zone(time_zone);

-- The check itself: however the zone is written (Settings, a direct write to
-- the column, the coach eval reset), a name that is not real is refused.
alter table public.profiles drop constraint if exists time_zone_is_real;
alter table public.profiles add constraint time_zone_is_real check (app.is_time_zone(time_zone));

-- ---------------------------------------------------------------------------
-- 2. A change starts the daily reminder afresh
-- ---------------------------------------------------------------------------

-- reminder_set_at (stage 5C) is the moment from which reminder times count:
-- one before it is never sent. A zone change moves every reminder time, so it
-- resets this, exactly as turning the reminder on or changing its time does.
-- Without it, moving east past 7:00 am would send that morning's reminder at
-- once, late. "One reminder per training day" is kept separately, by the one
-- reminder row per person and day (public.notifications).
create or replace function app.time_zone_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.time_zone is distinct from old.time_zone then
    new.reminder_set_at := now();
  end if;
  return new;
end $$;

drop trigger if exists time_zone_changed on public.profiles;
create trigger time_zone_changed before update of time_zone on public.profiles
  for each row execute function app.time_zone_changed();

-- ---------------------------------------------------------------------------
-- 3. Settings changes the zone with the other notification settings
-- ---------------------------------------------------------------------------

-- As stage 5C's set_notification_settings, with one more setting, time_zone:
-- a real zone name, or a plain refusal and nothing changed.
create or replace function public.set_notification_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  k text;
  v_time time;
  v_zone text;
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
    if k not in ('rest_alerts', 'coach_cards', 'daily_reminder', 'reminder_time', 'time_zone') then
      raise exception '"%" is not a notification setting. The settings are rest_alerts, coach_cards, daily_reminder, reminder_time and time_zone.', k
        using errcode = '22023';
    end if;
    if k not in ('reminder_time', 'time_zone') and jsonb_typeof(p_settings -> k) is distinct from 'boolean' then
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
  if p_settings ? 'time_zone' then
    v_zone := p_settings ->> 'time_zone';
    if jsonb_typeof(p_settings -> 'time_zone') is distinct from 'string' or not app.is_time_zone(v_zone) then
      raise exception '"%" is not a time zone this app knows. Pick one from the list, for example America/Denver.',
        coalesce(left(v_zone, 64), (p_settings -> 'time_zone')::text) using errcode = '22023';
    end if;
  end if;

  select * into cur from public.profiles where id = me for update;
  rem_on := coalesce((p_settings ->> 'daily_reminder')::boolean, cur.reminder_on);
  update public.profiles set
    notify_rest_alerts = coalesce((p_settings ->> 'rest_alerts')::boolean, notify_rest_alerts),
    notify_coach_cards = coalesce((p_settings ->> 'coach_cards')::boolean, notify_coach_cards),
    reminder_on = rem_on,
    reminder_time = coalesce(v_time, reminder_time),
    -- A changed zone also starts it afresh (the time_zone_changed trigger).
    time_zone = coalesce(v_zone, time_zone),
    -- Turning the reminder on, or changing its time, starts it afresh.
    reminder_set_at = case
      when rem_on and (not cur.reminder_on or (v_time is not null and v_time <> cur.reminder_time)) then now()
      else reminder_set_at end
  where id = me;
  return public.get_notification_settings();
end $$;

-- ---------------------------------------------------------------------------
-- 4. Joining: a phone zone the app does not know falls back to the start zone
-- ---------------------------------------------------------------------------

-- As before (20261117000200_accounts.sql), except that the phone's zone is
-- kept only if it is real, so an odd phone setting cannot stop someone joining.
-- Home then offers the phone's zone if it differs (the time zone notice).
create or replace function public.register_with_invite(p_code text, p_user uuid, p_email text,
                                                       p_display_name text, p_time_zone text, p_starter jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  inv public.invites;
begin
  select * into inv from public.invites
  where code_hash = app.hash_code(p_code) and purpose = 'invite'
  for update;
  if not found or inv.used_at is not null or inv.cancelled_at is not null or inv.expires_at <= now() then
    raise exception 'This invite link is not valid. Ask the person who invited you for a new one.'
      using errcode = 'invalid_authorization_specification';
  end if;

  insert into public.profiles (id, email, display_name, time_zone, is_admin)
  values (p_user, trim(p_email), trim(p_display_name),
          case when app.is_time_zone(p_time_zone) then p_time_zone else 'America/Denver' end, inv.grants_admin);
  insert into public.coach_profiles (user_id) values (p_user);
  perform app.seed_account(p_user, p_starter);

  update public.invites set used_at = now(), used_by = p_user where id = inv.id;
end $$;

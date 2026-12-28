-- Chalk and Iron: simple usage figures on the Admin page (28 December 2026).
-- Follows docs/TECHNICAL_DESIGN.md Section 17 (Nate, 28 Dec).
--
-- Plain-language summary for Nate:
--   * A new table, usage_days, notes that a person used the app on a day: when
--     they first and last used it that day, and which sign-in they were using.
--     It says nothing about what they did.
--   * The app adds to it through one guarded step, record_use, while someone
--     has it open with a connection. A coach's sign-in cannot.
--   * A second guarded step, admin_usage, gives the Admin page one line per
--     account: last used, days used in the last 30, sign-ins, workouts
--     finished (all, and in the last 30 days) and the last workout's date.
--     Only an admin can run it. It gives counts and dates, never what is in a
--     workout.
--   * It only adds. No row that exists today changes, and the app that is live
--     when this runs works as before. Use is counted from the day the new app
--     goes live; workouts are counted from the ones already saved.
--   * Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. The days a person used the app
-- ---------------------------------------------------------------------------
-- One row per person, day and sign-in. A day is a training day (it rolls over
-- at 3:00 am in the person's time zone). A sign-in is known by the moment it
-- began, which renewing it keeps, so one phone that stays signed in counts as
-- one sign-in however long it is used.
create table if not exists public.usage_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  signed_in_at timestamptz not null,
  first_used_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  primary key (user_id, day, signed_in_at)
);

revoke all on public.usage_days from public, anon, authenticated;
alter table public.usage_days enable row level security;
drop policy if exists own_rows_read on public.usage_days;
-- Each person can read their own (it is in their export). A coach pass reads nothing here.
create policy own_rows_read on public.usage_days for select to authenticated
  using (user_id = (select app.can_write_uid()));
grant select on public.usage_days to authenticated;
grant all on public.usage_days to service_role;

-- ---------------------------------------------------------------------------
-- 2. Noting a use
-- ---------------------------------------------------------------------------
-- The moment and the day are the database's own, never the phone's.
create or replace function public.record_use() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
begin
  if me is null then
    raise exception 'Only the app''s own sign-in records its use.' using errcode = '42501';
  end if;
  insert into public.usage_days as u (user_id, day, signed_in_at)
  values (me, app.training_day_now(me), to_timestamp(app.signed_in_at()::double precision))
  on conflict (user_id, day, signed_in_at) do update set last_used_at = now();
end $$;

-- ---------------------------------------------------------------------------
-- 3. The Admin page's figures
-- ---------------------------------------------------------------------------
-- A workout counts when it is finished and has at least one set or cardio row
-- logged in it, as in the coach's weekly summary. One a coach's change split
-- in two counts once (its first part is marked 'replaced').
create or replace function public.admin_usage()
returns table (id uuid, last_used_at timestamptz, days_used_30 integer, sign_ins integer,
               workouts integer, workouts_30 integer, last_workout_on date)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return query
    with today as (
      select p.id as uid, app.training_day_now(p.id) as d from public.profiles p
    ), used as (
      select u.user_id as uid, max(u.last_used_at) as last_at,
             (count(distinct u.day) filter (where u.day > t.d - 30))::integer as days,
             (count(distinct u.signed_in_at))::integer as signs
      from public.usage_days u join today t on t.uid = u.user_id
      group by u.user_id
    ), logged as (
      select distinct se.session_id as sid
      from public.session_exercises se
      join public.set_logs sl on sl.session_exercise_id = se.id and sl.deleted_at is null
    ), done as (
      select s.user_id as uid, count(*)::integer as n,
             (count(*) filter (where s.local_date > t.d - 30))::integer as n30,
             max(s.local_date) as last_on
      from public.sessions s
      join logged l on l.sid = s.id
      join today t on t.uid = s.user_id
      where s.status = 'finished' and s.finish_reason is distinct from 'replaced'
      group by s.user_id
    )
    select p.id, used.last_at, coalesce(used.days, 0), coalesce(used.signs, 0),
           coalesce(done.n, 0), coalesce(done.n30, 0), done.last_on
    from public.profiles p
    left join used on used.uid = p.id
    left join done on done.uid = p.id;
end $$;

revoke all on function public.record_use(), public.admin_usage() from public, anon;
grant execute on function public.record_use(), public.admin_usage() to authenticated, service_role;

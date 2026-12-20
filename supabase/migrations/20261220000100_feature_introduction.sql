-- Chalk and Iron, fix-order item 7a: the feature introduction's data
-- (20 December 2026). Follows docs/SPEC.md Section 5, "Feature introduction:
-- the tour and tips" (approved by Nate, 18 Dec), and docs/TECHNICAL_DESIGN.md
-- Section 14.
--
-- Plain-language summary for Nate:
--   * A new table, intro_progress, keeps with the account what the
--     introduction has done: which part of the tour was finished or skipped
--     (and when Show the tour again was pressed), and for each tip how many
--     times it showed, when it last showed, when Got it was pressed, and when
--     the feature was first used. One row per person and per tour part or tip.
--   * It holds only what nothing else in the account already shows. Whether
--     a gym was saved, a workout or exercise added, an exercise swapped, a
--     superset broken, cardio logged, a coach connected or a skin changed is
--     worked out from the records the account already keeps.
--   * One new fact on gyms: when its equipment or notes (where its weights
--     are kept) were last changed after it was made. The database stamps it
--     itself, whether the change came from the planner or from a coach's card,
--     so "Check your gym" knows whether a gym is still as first made.
--   * One new setting on the profile: Show tips (on to start).
--   * Each person reads only their own rows. Nothing is written to the table
--     directly: the phone's changes (sent with everything else it logged,
--     including after a time with no signal) and the planner's go through the
--     same door as a logged set, which also ignores a change sent twice.
--   * A coach sign-in can neither read nor change any of it.
--   * Pre-release rule: nothing older needs carrying over. Gyms made before
--     today count as still as first made. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. What the introduction has done, per person
-- ---------------------------------------------------------------------------

create table if not exists public.intro_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The two parts of the tour, then the tips in the spec's table order.
  item text not null check (item in (
    'tour_home', 'tour_workout',
    'set_details', 'add_set', 'tray', 'swap', 'stats', 'break_superset', 'pause',
    'gym_setup', 'gym_check', 'own_workout', 'own_exercise', 'planner', 'coach', 'cardio', 'look')),
  -- A tip: how many times it has shown (after three without Got it it counts as done).
  shown_count integer not null default 0 check (shown_count >= 0),
  -- A tip: the last time it showed (one tip a day, across the phone and the planner).
  last_shown_at timestamptz,
  -- A tip: Got it. A tour part: Done or Skip tour.
  done_at timestamptz,
  -- A tip: the first time the person used its feature, where no other record shows it.
  used_at timestamptz,
  -- A tour part: the last time Show the tour again was pressed. The part shows
  -- again when this is later than done_at.
  replay_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, item)
);

revoke all on public.intro_progress from public, anon, authenticated;
alter table public.intro_progress enable row level security;
drop policy if exists own_rows_read on public.intro_progress;
-- The app's own sign-in only: a coach pass reads nothing here.
create policy own_rows_read on public.intro_progress for select to authenticated
  using (user_id = (select app.can_write_uid()));
-- Read only. A mark is added through apply_changes (kind intro.mark), never directly.
grant select on public.intro_progress to authenticated;
grant all on public.intro_progress to service_role;

-- ---------------------------------------------------------------------------
-- 2. Show tips (Settings > Getting started > Tips)
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists tips_on boolean not null default true;
grant update (tips_on) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3. When a gym's contents were last changed
-- ---------------------------------------------------------------------------
-- "Check your gym" shows while every gym is still as first made (from a
-- preset, by hand or by the coach) and is done once a gym's equipment or
-- weights have been changed. The weights are a line in the gym's notes
-- (src/rules/gym-weights.ts), so a change to the equipment or the notes
-- counts. Renaming a gym or making it the default does not.

alter table public.gyms add column if not exists contents_changed_at timestamptz;

create or replace function app.gym_contents_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.equipment is distinct from old.equipment or new.notes is distinct from old.notes then
    new.contents_changed_at := now();
  else
    new.contents_changed_at := old.contents_changed_at; -- kept by the database alone
  end if;
  return new;
end $$;
drop trigger if exists gym_contents_changed on public.gyms;
create trigger gym_contents_changed before update on public.gyms
  for each row execute function app.gym_contents_changed();

create or replace function app.gym_contents_new() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.contents_changed_at := null; -- a new gym is as first made
  return new;
end $$;
drop trigger if exists gym_contents_new on public.gyms;
create trigger gym_contents_new before insert on public.gyms
  for each row execute function app.gym_contents_new();

-- ---------------------------------------------------------------------------
-- 4. Recording a mark: Shown, Got it or Done, Used, Show the tour again
-- ---------------------------------------------------------------------------
-- Each mark merges into what is kept, so marks from two devices, or from a
-- phone that was offline, give the same result in any order: the latest Got
-- it, Done and Show the tour again win, the earliest use wins, and each
-- showing adds one. apply_changes remembers each change's id, so a showing
-- sent twice counts once. The moment is the device's own, never later than
-- the server's clock.
create or replace function app.intro_mark(p_me uuid, d jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_item text := d ->> 'item';
  v_event text := d ->> 'event';
  v_at timestamptz;
  is_tour boolean;
begin
  if p_me is null or p_me is distinct from app.can_write_uid() then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  begin
    v_at := (d ->> 'at')::timestamptz;
  exception when others then
    raise exception 'A mark needs a time.' using errcode = '22023';
  end;
  v_at := least(coalesce(v_at, now()), now());
  is_tour := v_item in ('tour_home', 'tour_workout');
  if v_item is null or v_item not in (
    'tour_home', 'tour_workout',
    'set_details', 'add_set', 'tray', 'swap', 'stats', 'break_superset', 'pause',
    'gym_setup', 'gym_check', 'own_workout', 'own_exercise', 'planner', 'coach', 'cardio', 'look') then
    raise exception 'Unknown part of the introduction: %', coalesce(v_item, '(none)') using errcode = '22023';
  end if;
  if v_event is null or (is_tour and v_event not in ('done', 'replay')) or (not is_tour and v_event not in ('shown', 'done', 'used')) then
    raise exception 'A % cannot be marked %.', case when is_tour then 'tour part' else 'tip' end, coalesce(v_event, '(nothing)')
      using errcode = '22023';
  end if;
  insert into public.intro_progress (user_id, item) values (p_me, v_item) on conflict (user_id, item) do nothing;
  update public.intro_progress set
    shown_count = shown_count + case when v_event = 'shown' then 1 else 0 end,
    last_shown_at = case when v_event = 'shown' then greatest(last_shown_at, v_at) else last_shown_at end,
    done_at = case when v_event = 'done' then greatest(done_at, v_at) else done_at end,
    used_at = case when v_event = 'used' then least(coalesce(used_at, v_at), v_at) else used_at end,
    replay_at = case when v_event = 'replay' then greatest(replay_at, v_at) else replay_at end,
    updated_at = now()
  where user_id = p_me and item = v_item;
end $$;
revoke all on function app.intro_mark(uuid, jsonb) from public, anon;
grant execute on function app.intro_mark(uuid, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Changes from a phone: the introduction's marks
-- ---------------------------------------------------------------------------
-- As in 20261202000200_cardio.sql, section 8, with one more kind of change,
-- intro.mark, before the last line.
create or replace function app.apply_one_change(p_me uuid, p_kind text, d jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  s public.sessions;
  b public.session_blocks;
  x public.session_exercises;
  l public.set_logs;
  other record;
  existing record;
  frozen boolean := false;
  stale boolean := false;
  in_rev integer;
  stop_at timestamptz;
  accepted_at timestamptz;
  block_ids uuid[];
  exercise_ids uuid[];
  touched uuid[] := '{}';
  cur uuid;
  fire timestamptz;
  nm text;
  n integer;
begin
  if p_kind = 'session.put' then
    -- The whole session as the phone has it: header, blocks and the plan
    -- snapshot. Sets travel separately (set.put), so they are never overwritten here.
    s := jsonb_populate_record(null::public.sessions, d -> 'session');
    if s.id is null then
      raise exception 'A session needs an id.';
    end if;
    select status, ended_at, finish_reason, plan_revision into existing from public.sessions where id = s.id;
    -- Changed by the account since this copy was made: an accepted coach's
    -- change to today (stage 4D, 26 Nov). The copy names the revision of the
    -- plan it was made from; an older one never overwrites the account's plan.
    in_rev := coalesce(s.plan_revision, 0);
    stale := coalesce(found and existing.finish_reason is distinct from 'replaced' and in_rev < existing.plan_revision, false);
    -- Replaced by a day sent from the planner: never reopened (20 Nov).
    frozen := coalesce(found and existing.finish_reason = 'replaced', false);
    -- Unless the phone had in fact finished it before the day was accepted, with
    -- no connection, so its "finished" had not arrived yet (review, 23 Nov):
    -- then nothing was running to replace, and the workout is put back as the
    -- phone finished it, with its campaign day.
    if frozen and s.status = 'finished' and s.ended_at is not null then
      select max(p.decided_at) into accepted_at from public.proposals p
      where p.user_id = p_me and p.status = 'accepted' and p.result ->> 'replaced_session_id' = s.id::text;
      if accepted_at is not null and s.ended_at <= accepted_at then
        frozen := false;
        update public.sessions set source_kind = coalesce(s.source_kind, 'ad_hoc'), campaign_day_id = s.campaign_day_id
        where id = s.id and user_id = p_me;
      end if;
    end if;
    if s.status = 'active' and not frozen then
      -- Only one active session per person (decided 17 Nov, question 30).
      select id, workout_name, started_at, last_activity_at into other
      from public.sessions where user_id = p_me and status = 'active' and id <> s.id;
      if found then
        return jsonb_build_object('conflict', jsonb_build_object(
          'code', 'other_active', 'session_id', other.id, 'workout_name', other.workout_name,
          'started_at', other.started_at, 'last_activity_at', other.last_activity_at));
      end if;
    end if;
    if not frozen and existing.status = 'finished' and s.status = 'active' and existing.ended_at < now() - interval '48 hours' then
      raise exception 'A finished workout can be reopened only within 48 hours of finishing.';
    end if;
    if not frozen then
      insert into public.sessions (id, user_id, local_date, source_kind, campaign_day_id, workout_id, workout_name, gym_id,
                                   started_at, ended_at, status, finish_reason, clock_banked_seconds, clock_running_since,
                                   rest_ends_at, rest_total_seconds, last_activity_at, break_undo, plan_revision)
      values (s.id, p_me, s.local_date, coalesce(s.source_kind, 'ad_hoc'), s.campaign_day_id, s.workout_id, s.workout_name, s.gym_id,
              s.started_at, s.ended_at, s.status, s.finish_reason, coalesce(s.clock_banked_seconds, 0), s.clock_running_since,
              s.rest_ends_at, s.rest_total_seconds, coalesce(s.last_activity_at, s.started_at), s.break_undo, in_rev)
      on conflict (id) do update set
        local_date = excluded.local_date, workout_name = excluded.workout_name,
        ended_at = excluded.ended_at, status = excluded.status, finish_reason = excluded.finish_reason,
        clock_banked_seconds = excluded.clock_banked_seconds, clock_running_since = excluded.clock_running_since,
        rest_ends_at = excluded.rest_ends_at, rest_total_seconds = excluded.rest_total_seconds,
        last_activity_at = excluded.last_activity_at,
        -- An older copy's Undo break would undo the account's plan, so it is not taken.
        break_undo = case when stale then public.sessions.break_undo else excluded.break_undo end,
        plan_revision = greatest(public.sessions.plan_revision, excluded.plan_revision);

      -- A workout started from a prepared plan for today uses it up (design
      -- Section 2, today_plans). New on 19 Nov, with the Home screen's Today panel.
      if d ->> 'today_plan_id' is not null then
        update public.today_plans set consumed_at = coalesce(consumed_at, now()) where id = (d ->> 'today_plan_id')::uuid;
        -- The plan came from accepting a card that split a running session (20 Nov).
        update public.sessions ss set split_from_session_id = (p.result ->> 'replaced_session_id')::uuid
        from public.today_plans t join public.proposals p on t.made_by = 'proposal:' || p.id::text
        where t.id = (d ->> 'today_plan_id')::uuid and ss.id = s.id and ss.split_from_session_id is null
          and p.result ->> 'replaced_session_id' is not null;
      end if;
    end if;

    -- Blocks: a broken-out block after the superset it came from. For a
    -- replaced workout too, as the phone has them (a break or a reorder made
    -- before its changes arrived), but with every clock stopped, never below
    -- what the account had banked (24 Nov). A clock still running on the phone
    -- stops at the account's end time, or at the phone's last step if that came
    -- later: work done there with no signal still counts (24 Nov).
    if frozen then
      stop_at := greatest(existing.ended_at, coalesce(s.last_activity_at, existing.ended_at));
    end if;
    block_ids := '{}';
    for b in
      select * from jsonb_populate_recordset(null::public.session_blocks, coalesce(d -> 'blocks', '[]'))
      order by (broken_from_block_id is not null), position
    loop
      block_ids := block_ids || b.id;
      insert into public.session_blocks (id, user_id, session_id, position, superset_letter, time_budget_seconds,
                                         clock_started_at, clock_banked_seconds, clock_running_since, clock_stopped_at,
                                         broken_at, broken_from_block_id, members_at_break, sets_done_at_break, sets_planned_at_break)
      values (b.id, p_me, s.id, b.position, b.superset_letter, coalesce(b.time_budget_seconds, 0),
              b.clock_started_at,
              -- A replaced workout's clocks stop: time the phone's clock was still
              -- running up to the stop is banked (24 Nov).
              case when frozen
                then coalesce(b.clock_banked_seconds, 0)
                     + case when b.clock_running_since is null then 0
                            else greatest(0, extract(epoch from (stop_at - b.clock_running_since))) end
                else coalesce(b.clock_banked_seconds, 0) end,
              case when frozen then null else b.clock_running_since end,
              case when frozen and b.clock_started_at is not null
                then coalesce(b.clock_stopped_at, greatest(stop_at, b.clock_started_at)) else b.clock_stopped_at end,
              b.broken_at, b.broken_from_block_id, b.members_at_break, b.sets_done_at_break, b.sets_planned_at_break)
      on conflict (id) do update set
        position = excluded.position, superset_letter = excluded.superset_letter,
        time_budget_seconds = excluded.time_budget_seconds, clock_started_at = excluded.clock_started_at,
        -- Never less than the account already banked for a replaced workout's block (24 Nov).
        clock_banked_seconds = case when frozen then greatest(public.session_blocks.clock_banked_seconds, excluded.clock_banked_seconds)
                                    else excluded.clock_banked_seconds end,
        clock_running_since = excluded.clock_running_since,
        clock_stopped_at = excluded.clock_stopped_at, broken_at = excluded.broken_at,
        broken_from_block_id = excluded.broken_from_block_id, members_at_break = excluded.members_at_break,
        sets_done_at_break = excluded.sets_done_at_break, sets_planned_at_break = excluded.sets_planned_at_break
      -- An older copy than the account's plan adds only blocks the account has never seen (26 Nov).
      where public.session_blocks.session_id = excluded.session_id and not stale;
    end loop;

    -- The plan snapshot. A swap changes the exercise in place, so its sets'
    -- records move with it and both exercises are worked out again. For a
    -- replaced workout too (review, 23 Nov): a swap made on the phone before
    -- its changes arrived must not leave the sets under the old exercise. Only
    -- an exercise still to do keeps the state the account gave it.
    exercise_ids := '{}';
    for x in select * from jsonb_populate_recordset(null::public.session_exercises, coalesce(d -> 'exercises', '[]')) loop
      exercise_ids := exercise_ids || x.id;
      select exercise_id into existing from public.session_exercises where id = x.id;
      if found and not stale and existing.exercise_id <> x.exercise_id then
        touched := touched || existing.exercise_id || x.exercise_id;
      end if;
      insert into public.session_exercises (id, user_id, session_id, block_id, exercise_id, exercise_name_then, position_in_block,
                                            planned_set_types, planned_reps, planned_weight_lb, planned_weight_entered_value,
                                            planned_weight_entered_unit, seed_weights_lb, planned_rest_seconds, work_seconds,
                                            state, origin, swapped_from_exercise_id, sets_before_break,
                                            planned_minutes, planned_distance, planned_distance_unit, planned_calories)
      values (x.id, p_me, s.id, x.block_id, x.exercise_id, x.exercise_name_then, coalesce(x.position_in_block, 0),
              x.planned_set_types, x.planned_reps, x.planned_weight_lb, x.planned_weight_entered_value,
              x.planned_weight_entered_unit, x.seed_weights_lb, x.planned_rest_seconds, x.work_seconds,
              case when frozen and coalesce(x.state, 'open') = 'open' then 'replaced' else coalesce(x.state, 'open') end,
              coalesce(x.origin, 'plan'), x.swapped_from_exercise_id, x.sets_before_break,
              x.planned_minutes, x.planned_distance, x.planned_distance_unit, x.planned_calories)
      on conflict (id) do update set
        block_id = excluded.block_id, exercise_id = excluded.exercise_id, exercise_name_then = excluded.exercise_name_then,
        position_in_block = excluded.position_in_block, planned_set_types = excluded.planned_set_types,
        planned_reps = excluded.planned_reps, planned_weight_lb = excluded.planned_weight_lb,
        planned_weight_entered_value = excluded.planned_weight_entered_value,
        planned_weight_entered_unit = excluded.planned_weight_entered_unit, seed_weights_lb = excluded.seed_weights_lb,
        planned_rest_seconds = excluded.planned_rest_seconds, work_seconds = excluded.work_seconds,
        state = case when frozen and excluded.state = 'replaced' then public.session_exercises.state else excluded.state end,
        origin = excluded.origin, swapped_from_exercise_id = excluded.swapped_from_exercise_id,
        sets_before_break = excluded.sets_before_break,
        planned_minutes = excluded.planned_minutes, planned_distance = excluded.planned_distance,
        planned_distance_unit = excluded.planned_distance_unit, planned_calories = excluded.planned_calories
      -- The same for exercises: one the phone added offline is kept, so its sets are not lost (26 Nov).
      where public.session_exercises.session_id = excluded.session_id and not stale;
    end loop;

    if frozen then
      return jsonb_build_object('replaced', s.id, 'exercises', to_jsonb(touched), 'session', s.id);
    end if;

    if stale then
      -- The phone is told, and replays the accepted change on its own copy
      -- (src/rules/today-change.ts), then sends that copy at the new revision.
      return jsonb_build_object('stale', s.id, 'exercises', to_jsonb(touched), 'session', s.id);
    end if;

    -- Exercises the phone no longer has and nothing was ever logged on: taken
    -- out of today's workout by an accepted change (26 Nov).
    delete from public.session_exercises se
    where se.session_id = s.id and se.id <> all (exercise_ids)
      and not exists (select 1 from public.set_logs sl where sl.session_exercise_id = se.id);

    -- Blocks the phone no longer has (an undone break) and nothing points to.
    delete from public.session_blocks sb
    where sb.session_id = s.id and sb.id <> all (block_ids)
      and not exists (select 1 from public.session_exercises se where se.block_id = sb.id)
      and not exists (select 1 from public.session_blocks c where c.broken_from_block_id = sb.id);

    cur := s.current_session_exercise_id;
    if cur is not null and not (cur = any (exercise_ids)) then
      cur := null;
    end if;
    update public.sessions set current_session_exercise_id = cur where id = s.id and current_session_exercise_id is distinct from cur;
    if s.status <> 'active' then
      update public.rest_alerts set status = 'cancelled' where session_id = s.id and status = 'scheduled';
    end if;
    return jsonb_build_object('exercises', to_jsonb(touched), 'session', s.id);

  elsif p_kind = 'set.put' then
    -- One logged set, new or edited. The last change to reach the server wins,
    -- except that a deleted set stays deleted (design Section 6).
    l := jsonb_populate_record(null::public.set_logs, d);
    select deleted_at, session_exercise_id into existing from public.set_logs where id = l.id;
    if found and existing.deleted_at is not null then
      return jsonb_build_object('ignored', 'deleted');
    end if;
    insert into public.set_logs (id, user_id, session_exercise_id, set_number, weight_lb, entered_value, entered_unit,
                                 reps, set_type, rpe, logged_at, record_types, duration_seconds, distance, distance_unit, calories)
    values (l.id, p_me, l.session_exercise_id, l.set_number, l.weight_lb, l.entered_value, l.entered_unit,
            l.reps, coalesce(l.set_type, 'working'), l.rpe, l.logged_at, '{}', l.duration_seconds, l.distance, l.distance_unit, l.calories)
    on conflict (id) do update set
      set_number = excluded.set_number, weight_lb = excluded.weight_lb, entered_value = excluded.entered_value,
      entered_unit = excluded.entered_unit, reps = excluded.reps, set_type = excluded.set_type, rpe = excluded.rpe,
      duration_seconds = excluded.duration_seconds, distance = excluded.distance, distance_unit = excluded.distance_unit,
      calories = excluded.calories,
      record_types = case when excluded.set_type = 'warm_up' then '{}' else public.set_logs.record_types end
    where public.set_logs.deleted_at is null and public.set_logs.session_exercise_id = excluded.session_exercise_id;
    -- A late set on an exercise of a replaced workout: it was done after all (20 Nov).
    update public.session_exercises set state = 'done' where id = l.session_exercise_id and state = 'replaced';
    select array_agg(se.exercise_id) into touched from public.session_exercises se where se.id = l.session_exercise_id;
    return jsonb_build_object('exercises', to_jsonb(coalesce(touched, '{}')),
      'session', (select se.session_id from public.session_exercises se where se.id = l.session_exercise_id));

  elsif p_kind = 'set.delete' then
    update public.set_logs set deleted_at = coalesce(deleted_at, (d ->> 'deleted_at')::timestamptz, now()), record_types = '{}'
    where id = (d ->> 'id')::uuid
    returning session_exercise_id into cur;
    if cur is null then
      return jsonb_build_object('ignored', 'unknown set');
    end if;
    select array_agg(se.exercise_id) into touched from public.session_exercises se where se.id = cur;
    return jsonb_build_object('exercises', to_jsonb(coalesce(touched, '{}')),
      'session', (select se.session_id from public.session_exercises se where se.id = cur));

  elsif p_kind = 'session.finish_other' then
    -- The person chose to finish a workout left running on another device.
    perform app.cut_back_and_finish((d ->> 'session_id')::uuid, 'user');
    return '{}'::jsonb;

  elsif p_kind = 'rest.set' then
    -- When rest ends (or null when it stopped). The server sends "Rest over"
    -- at that moment to a phone in the background (design Section 7).
    update public.rest_alerts set status = 'cancelled'
    where session_id = (d ->> 'session_id')::uuid and status = 'scheduled';
    fire := (d ->> 'fire_at')::timestamptz;
    if fire is not null and fire > now()
       and exists (select 1 from public.sessions where id = (d ->> 'session_id')::uuid and status = 'active') then
      insert into public.rest_alerts (user_id, session_id, fire_at) values (p_me, (d ->> 'session_id')::uuid, fire);
    end if;
    return '{}'::jsonb;

  elsif p_kind = 'display_unit.put' then
    -- The phone's lb/kg switch: a remembered display choice, never a library
    -- edit, so it raises no version and never makes a proposal out of date.
    insert into public.exercise_display_units (user_id, exercise_id, unit)
    values (p_me, (d ->> 'exercise_id')::uuid, d ->> 'unit')
    on conflict (user_id, exercise_id) do update set unit = excluded.unit;
    return '{}'::jsonb;

  elsif p_kind = 'note.put' then
    -- The one-line note: a deliberate edit to the exercise (confirmed by
    -- Nathan, 17 Nov). The last change to reach the server wins.
    update public.exercises set note = left(coalesce(d ->> 'note', ''), 500)
    where id = (d ->> 'exercise_id')::uuid and note is distinct from left(coalesce(d ->> 'note', ''), 500);
    return '{}'::jsonb;

  elsif p_kind = 'exercise.create' then
    -- A swap to an alternate not yet in the library (spec Section 2,
    -- Quick-swap; design question 16). The phone makes the exercise at once,
    -- with its own id, and sends it ahead of the workout that uses it. It
    -- joins the library with what is known from the original; anything not
    -- known (usually equipment) stays empty, which only a swap may do.
    if exists (select 1 from public.exercises where id = (d ->> 'id')::uuid) then
      return '{}'::jsonb; -- already here (sent twice, or made on another phone)
    end if;
    nm := left(btrim(coalesce(d ->> 'name', '')), 120);
    -- Two phones offline could both make it. The second keeps its own id, so
    -- its sets are never lost, under a name that does not clash.
    n := 1;
    while exists (select 1 from public.exercises where user_id = p_me and archived_at is null and lower(name) = lower(nm)) loop
      n := n + 1;
      nm := left(btrim(d ->> 'name'), 110) || ' (' || n || ')';
    end loop;
    -- A swap from a cardio exercise makes a cardio exercise (stage 5B).
    insert into public.exercises (id, user_id, name, muscle_group_id, focus_id, equipment_id, default_unit,
                                  work_seconds, rest_seconds, is_cardio, created_via)
    values ((d ->> 'id')::uuid, p_me, nm, (d ->> 'muscle_group_id')::uuid, (d ->> 'focus_id')::uuid,
            (d ->> 'equipment_id')::uuid, case when coalesce((d ->> 'is_cardio')::boolean, false) then 'bw' else d ->> 'default_unit' end,
            coalesce((d ->> 'work_seconds')::integer, 45),
            coalesce((d ->> 'rest_seconds')::integer, 120), coalesce((d ->> 'is_cardio')::boolean, false), 'swap');
    return '{}'::jsonb;

  elsif p_kind = 'exercise.confirm' then
    -- The one-tap confirm of a swap-made exercise's suggested details. An
    -- ordinary edit, so it raises the exercise's version as any edit does.
    -- Only an exercise made by a swap is changed this way.
    update public.exercises set
      muscle_group_id = (d ->> 'muscle_group_id')::uuid,
      focus_id = (d ->> 'focus_id')::uuid,
      equipment_id = (d ->> 'equipment_id')::uuid,
      default_unit = case when is_cardio then 'bw' else d ->> 'default_unit' end,
      work_seconds = (d ->> 'work_seconds')::integer,
      rest_seconds = (d ->> 'rest_seconds')::integer
    where id = (d ->> 'id')::uuid and created_via = 'swap';
    return '{}'::jsonb;

  elsif p_kind = 'intro.mark' then
    -- The feature introduction (fix-order item 7a, 20 Dec): a tip shown,
    -- Got it, a feature used, a tour part done, or Show the tour again.
    perform app.intro_mark(p_me, d);
    return '{}'::jsonb;
  end if;
  raise exception 'Unknown kind of change: %', p_kind;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Everything the introduction decides from, in one read
-- ---------------------------------------------------------------------------
-- What Home, the workout screen, Settings and the planner need to decide
-- which tour part or tip shows (src/rules/intro.ts): the kept marks, the
-- Show tips setting, and the facts the account's own records already show.
-- A finished workout is one finished with at least one set logged, not one
-- ended by a day sent from the planner: a workout started and left without a
-- set is not counted. The app's own sign-in only; a coach pass is refused.
create or replace function public.intro_facts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  p public.profiles;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select * into p from public.profiles where id = me;
  return jsonb_build_object(
    'read_at', now(),
    'joined_at', p.created_at,
    'time_zone', p.time_zone,
    'setup_done', to_jsonb(p.setup_done),
    'tips_on', p.tips_on,
    'skin', p.skin,
    'accent', p.accent,
    'finished_workouts', (
      select count(*) from public.sessions s
      where s.user_id = me and s.status = 'finished' and s.finish_reason <> 'replaced'
        and exists (select 1 from public.set_logs l join public.session_exercises se on se.id = l.session_exercise_id
                    where se.session_id = s.id and l.user_id = me and l.deleted_at is null)),
    -- The latest finished workouts' ids, so a phone does not count twice one
    -- it finished offline and the account has since received.
    'latest_finished', coalesce((
      select jsonb_agg(f.id) from (
        select s.id from public.sessions s
        where s.user_id = me and s.status = 'finished' and s.finish_reason <> 'replaced'
        order by s.ended_at desc nulls last limit 12) f), '[]'),
    'gyms_saved', (select count(*) from public.gyms g where g.user_id = me and g.archived_at is null),
    'gym_changed', exists (select 1 from public.gyms g where g.user_id = me and g.contents_changed_at is not null),
    -- The starter library has no workouts, so any workout was added: built in the Library or accepted from the coach.
    'workout_added', exists (select 1 from public.workouts w where w.user_id = me),
    -- Built in the Library or accepted from the coach; not one a swap made on its own.
    'exercise_added', exists (select 1 from public.exercises e where e.user_id = me and e.created_via in ('planner', 'proposal')),
    'swapped', exists (select 1 from public.session_exercises se where se.user_id = me and se.swapped_from_exercise_id is not null),
    'broke_superset', exists (select 1 from public.session_blocks b where b.user_id = me and b.broken_at is not null),
    'cardio_logged', exists (select 1 from public.cardio_logs c where c.user_id = me),
    'coach_used', exists (select 1 from public.connector_calls c where c.user_id = me and c.ok),
    'progress', coalesce((
      select jsonb_agg(jsonb_build_object('item', i.item, 'shown_count', i.shown_count, 'last_shown_at', i.last_shown_at,
                                          'done_at', i.done_at, 'used_at', i.used_at, 'replay_at', i.replay_at) order by i.item)
      from public.intro_progress i where i.user_id = me), '[]')
  );
end $$;
revoke all on function public.intro_facts() from public, anon;
grant execute on function public.intro_facts() to authenticated, service_role;

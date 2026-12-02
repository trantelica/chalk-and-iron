-- Chalk and Iron, Phase 5, stage 5B: cardio data (2 December 2026).
-- Follows docs/SPEC.md Section 2 ("Records, stats and graph", "Other"),
-- Section 4 ("Coach intake") and docs/TECHNICAL_DESIGN.md Sections 2, 3 and
-- 12 (stage 5B). Nate decided the rules on 30 November 2026.
--
-- Plain-language summary for Nate:
--   * An exercise can be a cardio exercise (screens show it with a heart).
--     That is set when it is made and never changes. A cardio exercise needs
--     no muscle group and no swap alternates, has no weight, and is planned
--     and logged in minutes, with distance and calories if you want them.
--   * Every account gets the thirteen starter cardio exercises you approved
--     (Treadmill Run to Jump Rope), unless it already has one by that name.
--   * A workout row, a campaign day's change to a row, today's plan and a
--     running workout can hold a cardio row: minutes, with optional distance
--     and calories. Its time budget is the minutes and it counts toward
--     efficiency; it never counts toward weight volume.
--   * Cardio logged on its own (the Cardio screen, stage 5D) and cardio rows
--     logged inside a workout make one list, "cardio_entries", each entry
--     marked whether it came from a workout. Cardio entries can hold calories.
--   * Cardio records per exercise: longest time, longest distance and most
--     calories, each only from entries that have that number. A tie is not a
--     record, and no record is given on the first day an exercise is done,
--     as for lifts.
--   * The coach intake gains "How much cardio should your coach plan?":
--     none, short warm-ups or finishers, or sessions of its own.
--   * Existing data is brought in line in this same step (pre-release rule):
--     a cardio entry made before now is linked to the cardio exercise of the
--     same name (one is made if there is none). Nothing is deleted. Safe to
--     run more than once.

-- ---------------------------------------------------------------------------
-- 1. Cardio exercises
-- ---------------------------------------------------------------------------

alter table public.exercises add column if not exists is_cardio boolean not null default false;

-- A cardio exercise needs no muscle group; only a swap-made exercise may lack
-- equipment. It has no weight: bodyweight unit, not assisted, load count 1.
alter table public.exercises drop constraint if exists exercises_check;
alter table public.exercises drop constraint if exists exercises_complete_check;
alter table public.exercises add constraint exercises_complete_check
  check (created_via = 'swap' or ((muscle_group_id is not null or is_cardio) and equipment_id is not null));
alter table public.exercises drop constraint if exists exercises_cardio_has_no_weight;
alter table public.exercises add constraint exercises_cardio_has_no_weight
  check (not is_cardio or (default_unit = 'bw' and not assisted and load_count = 1));

-- Whether an exercise is cardio is set when it is made: its rows, entries and
-- history all have the shape of its kind, so it never changes afterwards.
create or replace function app.cardio_kind_fixed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_cardio is distinct from old.is_cardio then
    raise exception '% is % exercise, and that cannot be changed. Make a new exercise instead.',
      old.name, case when old.is_cardio then 'a cardio' else 'a lifting' end using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists cardio_kind_fixed on public.exercises;
create trigger cardio_kind_fixed before update of is_cardio on public.exercises
  for each row execute function app.cardio_kind_fixed();

-- Whether an exercise is cardio, for the checks below.
create or replace function app.is_cardio_exercise(p_exercise uuid) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select e.is_cardio from public.exercises e where e.id = p_exercise), false)
$$;

-- ---------------------------------------------------------------------------
-- 2. A cardio row: in a workout, a campaign day's override, a running workout
-- ---------------------------------------------------------------------------
-- Minutes 1 to 240, distance above 0 in mi, km or m, calories 1 to 10,000.

alter table public.workout_items
  add column if not exists minutes integer,
  add column if not exists distance numeric(10, 3),
  add column if not exists distance_unit text,
  add column if not exists calories integer;
alter table public.workout_items alter column sets drop not null, alter column reps drop not null;
alter table public.workout_items drop constraint if exists workout_items_cardio_check;
alter table public.workout_items add constraint workout_items_cardio_check check (
  (minutes between 1 and 240) is not false
  and (distance > 0) is not false and (distance_unit in ('mi', 'km', 'm')) is not false
  and (distance is null) = (distance_unit is null)
  and (calories between 1 and 10000) is not false
  -- A lifting row has sets and reps; a cardio row has minutes, and no rest or superset.
  and (case when minutes is null then sets is not null and reps is not null and distance is null and calories is null
            else sets is null and reps is null and rest_seconds is null and superset_letter is null end));

alter table public.campaign_day_overrides
  add column if not exists minutes integer,
  add column if not exists distance numeric(10, 3),
  add column if not exists distance_unit text,
  add column if not exists calories integer;
alter table public.campaign_day_overrides drop constraint if exists campaign_day_overrides_cardio_check;
alter table public.campaign_day_overrides add constraint campaign_day_overrides_cardio_check check (
  (minutes between 1 and 240) is not false
  and (distance > 0) is not false and (distance_unit in ('mi', 'km', 'm')) is not false
  and (distance is null) = (distance_unit is null)
  and (calories between 1 and 10000) is not false
  and ((minutes is null and distance is null and calories is null)
       or (sets is null and reps is null and weight_lb is null and rest_seconds is null)));

alter table public.session_exercises
  add column if not exists planned_minutes integer,
  add column if not exists planned_distance numeric(10, 3),
  add column if not exists planned_distance_unit text,
  add column if not exists planned_calories integer;
alter table public.session_exercises alter column planned_reps drop not null;
-- A cardio row's work is its minutes, up to 240 minutes.
alter table public.session_exercises drop constraint if exists session_exercises_work_seconds_check;
alter table public.session_exercises add constraint session_exercises_work_seconds_check check (work_seconds between 5 and 14400);
alter table public.session_exercises drop constraint if exists session_exercises_cardio_check;
alter table public.session_exercises add constraint session_exercises_cardio_check check (
  (planned_minutes between 1 and 240) is not false
  and (planned_distance > 0) is not false and (planned_distance_unit in ('mi', 'km', 'm')) is not false
  and (planned_distance is null) = (planned_distance_unit is null)
  and (planned_calories between 1 and 10000) is not false
  and (case when planned_minutes is null then planned_reps is not null and planned_distance is null and planned_calories is null
            else planned_reps is null and planned_weight_lb is null and cardinality(planned_set_types) = 1 end));

-- A cardio row logged in a workout: one set_logs row with its time, and
-- distance and calories if given; no weight and no reps.
alter table public.set_logs
  add column if not exists duration_seconds integer,
  add column if not exists distance numeric(10, 3),
  add column if not exists distance_unit text,
  add column if not exists calories integer;
alter table public.set_logs alter column reps drop not null, alter column entered_value drop not null,
  alter column entered_unit drop not null;
alter table public.set_logs drop constraint if exists set_logs_record_types_check;
alter table public.set_logs add constraint set_logs_record_types_check check (record_types <@ array['heaviest', '6_plus',
  '10_plus', '20_plus', 'most_reps', 'longest_time', 'longest_distance', 'most_calories']);
alter table public.set_logs drop constraint if exists set_logs_cardio_check;
alter table public.set_logs add constraint set_logs_cardio_check check (
  (duration_seconds between 1 and 86400) is not false
  and (distance > 0) is not false and (distance_unit in ('mi', 'km', 'm')) is not false
  and (distance is null) = (distance_unit is null)
  and (calories between 1 and 10000) is not false
  and (case when duration_seconds is null
            then reps is not null and entered_value is not null and entered_unit is not null and distance is null and calories is null
            else reps is null and entered_value is null and entered_unit is null and weight_lb is null and set_type = 'working' end));

-- Each row has the shape of its exercise's kind. The checks above hold the
-- shapes; these hold the kind, with a plain sentence for the person.
create or replace function app.check_row_kind() returns trigger
language plpgsql set search_path = '' as $$
declare
  cardio boolean;
  item_ex uuid;
  nm text;
begin
  if tg_table_name = 'workout_items' then
    cardio := app.is_cardio_exercise(new.exercise_id);
    if cardio and new.minutes is null then
      select name into nm from public.exercises where id = new.exercise_id;
      raise exception '% is a cardio exercise: plan it in minutes, with distance and calories if you like, and no sets, reps, rest or superset.', nm
        using errcode = 'check_violation';
    elsif not cardio and new.minutes is not null then
      select name into nm from public.exercises where id = new.exercise_id;
      raise exception '% is not a cardio exercise: plan it in sets and reps, not minutes.', nm using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'campaign_day_overrides' then
    select exercise_id into item_ex from public.workout_items where id = new.workout_item_id;
    cardio := app.is_cardio_exercise(item_ex);
    if new.exercise_id is not null and app.is_cardio_exercise(new.exercise_id) is distinct from cardio then
      raise exception 'A day can swap a cardio row only for another cardio exercise, and a lifting row only for another lift.'
        using errcode = 'check_violation';
    end if;
    if cardio and (new.sets is not null or new.reps is not null or new.weight_lb is not null or new.rest_seconds is not null) then
      raise exception 'A cardio row changes only its minutes, distance and calories.' using errcode = 'check_violation';
    elsif not cardio and (new.minutes is not null or new.distance is not null or new.calories is not null) then
      raise exception 'Only a cardio row has minutes, distance and calories.' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'session_exercises' then
    cardio := app.is_cardio_exercise(new.exercise_id);
    if cardio is distinct from (new.planned_minutes is not null) then
      select name into nm from public.exercises where id = new.exercise_id;
      raise exception '% is % exercise, so it is planned in %.', nm,
        case when cardio then 'a cardio' else 'a lifting' end, case when cardio then 'minutes' else 'sets and reps' end
        using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'set_logs' then
    select app.is_cardio_exercise(se.exercise_id) into cardio from public.session_exercises se where se.id = new.session_exercise_id;
    if coalesce(cardio, false) is distinct from (new.duration_seconds is not null) then
      raise exception '%', case when cardio then 'A cardio row is logged as a time, with distance and calories if you like.'
                                else 'A lifting set is logged with weight and reps, not a time.' end
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists check_row_kind on public.workout_items;
create trigger check_row_kind before insert or update of exercise_id, minutes, sets, reps on public.workout_items
  for each row execute function app.check_row_kind();
drop trigger if exists check_row_kind on public.campaign_day_overrides;
create trigger check_row_kind before insert or update on public.campaign_day_overrides
  for each row execute function app.check_row_kind();
drop trigger if exists check_row_kind on public.session_exercises;
create trigger check_row_kind before insert or update of exercise_id, planned_minutes on public.session_exercises
  for each row execute function app.check_row_kind();
drop trigger if exists check_row_kind on public.set_logs;
create trigger check_row_kind before insert or update of duration_seconds, reps on public.set_logs
  for each row execute function app.check_row_kind();

-- ---------------------------------------------------------------------------
-- 3. Cardio entries: one list
-- ---------------------------------------------------------------------------
-- cardio_logs holds cardio logged on its own. Each entry names its cardio
-- exercise (its "type"), and can hold calories and the records it set.

alter table public.cardio_logs
  add column if not exists exercise_id uuid,
  add column if not exists calories integer,
  add column if not exists record_types text[] not null default '{}';
alter table public.cardio_logs drop constraint if exists cardio_logs_exercise_fk;
alter table public.cardio_logs add constraint cardio_logs_exercise_fk
  foreign key (exercise_id, user_id) references public.exercises (id, user_id);
alter table public.cardio_logs drop constraint if exists cardio_logs_calories_check;
alter table public.cardio_logs add constraint cardio_logs_calories_check check (calories between 1 and 10000);
alter table public.cardio_logs drop constraint if exists cardio_logs_record_types_check;
alter table public.cardio_logs add constraint cardio_logs_record_types_check
  check (record_types <@ array['longest_time', 'longest_distance', 'most_calories']);
-- A distance is above 0 (an entry with none leaves it empty).
update public.cardio_logs set distance = null, distance_unit = null where distance = 0;
alter table public.cardio_logs drop constraint if exists cardio_logs_distance_check;
alter table public.cardio_logs add constraint cardio_logs_distance_check check (distance > 0);
create index if not exists cardio_logs_by_exercise on public.cardio_logs (exercise_id, local_date);

-- An entry's exercise must be a cardio one.
create or replace function app.check_cardio_entry() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not app.is_cardio_exercise(new.exercise_id) then
    raise exception 'A cardio entry names a cardio exercise.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists check_cardio_entry on public.cardio_logs;
create trigger check_cardio_entry before insert or update of exercise_id on public.cardio_logs
  for each row execute function app.check_cardio_entry();

-- ---------------------------------------------------------------------------
-- 4. The starter cardio exercises, in every account
-- ---------------------------------------------------------------------------
-- New accounts get them from data/starter-library.json (version 3) through
-- app.seed_account, below. Accounts made before now get them here, with the
-- same list, unless they already have a live exercise with that name.

create or replace function app.add_starter_cardio(p_user uuid, p_list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ex jsonb;
  v_eq uuid;
begin
  for ex in select * from jsonb_array_elements(p_list) loop
    if exists (select 1 from public.exercises x where x.user_id = p_user and x.archived_at is null
               and lower(x.name) = lower(ex ->> 'name')) then
      continue;
    end if;
    select t.id into v_eq from public.vocabulary_terms t
    where t.user_id = p_user and t.kind = 'equipment' and lower(t.name) = lower(ex ->> 'equipment')
    order by t.archived_at nulls first limit 1;
    if v_eq is null then
      -- Removed from this account's vocabulary: brought back, as in the starter vocabulary.
      insert into public.vocabulary_terms (user_id, kind, name, sort_order)
      values (p_user, 'equipment', ex ->> 'equipment',
              coalesce((select max(sort_order) + 1 from public.vocabulary_terms where user_id = p_user and kind = 'equipment'), 1))
      returning id into v_eq;
    end if;
    insert into public.exercises (user_id, name, muscle_group_id, focus_id, equipment_id, default_unit, work_seconds,
                                  rest_seconds, note, load_count, assisted, is_cardio, created_via)
    values (p_user, ex ->> 'name', null, null, v_eq, 'bw', coalesce((ex ->> 'work_seconds')::integer, 45),
            coalesce((ex ->> 'rest_seconds')::integer, 0), coalesce(ex ->> 'note', ''), 1, false, true, 'starter');
  end loop;
end $$;
revoke all on function app.add_starter_cardio(uuid, jsonb) from public, anon, authenticated;

do $$
declare
  list constant jsonb := $starter$[
    {"name": "Treadmill Run", "equipment": "cardio machine"},
    {"name": "Outdoor Run", "equipment": "bodyweight"},
    {"name": "Incline Treadmill Walk", "equipment": "cardio machine"},
    {"name": "Outdoor Walk", "equipment": "bodyweight"},
    {"name": "Stationary Bike", "equipment": "cardio machine"},
    {"name": "Outdoor Ride", "equipment": "bodyweight"},
    {"name": "Rowing Machine", "equipment": "cardio machine"},
    {"name": "Elliptical", "equipment": "cardio machine"},
    {"name": "Stair Climber", "equipment": "cardio machine"},
    {"name": "Air Bike", "equipment": "cardio machine"},
    {"name": "Ski Erg", "equipment": "cardio machine"},
    {"name": "Swim", "equipment": "bodyweight"},
    {"name": "Jump Rope", "equipment": "bodyweight"}
  ]$starter$::jsonb;
  p record;
begin
  for p in select id from public.profiles loop
    -- Only accounts that have their starter vocabulary (every real account does).
    if exists (select 1 from public.vocabulary_terms t where t.user_id = p.id) then
      perform app.add_starter_cardio(p.id, list);
    end if;
  end loop;
end $$;

-- New accounts: as before (20261117000800), with cardio exercises (no muscle
-- group, bodyweight unit) taken from the file as they are marked.
create or replace function app.seed_account(p_user uuid, p_starter jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mg jsonb;
  f jsonb;
  eq jsonb;
  ex jsonb;
  tier text;
  mg_id uuid;
  n integer := 0;
  m integer;
begin
  for mg in select * from jsonb_array_elements(p_starter -> 'vocabulary' -> 'muscle_groups') loop
    n := n + 1;
    insert into public.vocabulary_terms (user_id, kind, name, sort_order)
    values (p_user, 'muscle_group', mg ->> 'name', n) returning id into mg_id;
    m := 0;
    for f in select * from jsonb_array_elements(coalesce(mg -> 'focus', '[]'::jsonb)) loop
      m := m + 1;
      insert into public.vocabulary_terms (user_id, kind, name, parent_id, sort_order)
      values (p_user, 'focus', f #>> '{}', mg_id, m);
    end loop;
  end loop;
  n := 0;
  for eq in select * from jsonb_array_elements(p_starter -> 'vocabulary' -> 'equipment') loop
    n := n + 1;
    insert into public.vocabulary_terms (user_id, kind, name, sort_order)
    values (p_user, 'equipment', eq #>> '{}', n);
  end loop;

  for ex in select * from jsonb_array_elements(p_starter -> 'exercises') loop
    if coalesce((ex ->> 'cardio')::boolean, false) then
      insert into public.exercises (user_id, name, muscle_group_id, focus_id, equipment_id, default_unit,
                                    work_seconds, rest_seconds, note, load_count, assisted, is_cardio, created_via)
      select p_user, ex ->> 'name', null, null, e.id, 'bw', coalesce((ex ->> 'work_seconds')::integer, 45),
             coalesce((ex ->> 'rest_seconds')::integer, 0), coalesce(ex ->> 'note', ''), 1, false, true, 'starter'
      from public.vocabulary_terms e
      where e.user_id = p_user and e.kind = 'equipment' and lower(e.name) = lower(ex ->> 'equipment');
      if not found then
        raise exception 'Starter exercise % names equipment that is not in the vocabulary', ex ->> 'name';
      end if;
      continue;
    end if;
    insert into public.exercises (user_id, name, muscle_group_id, focus_id, equipment_id, default_unit,
                                  work_seconds, rest_seconds, note, load_count, assisted, created_via)
    select p_user, ex ->> 'name', g.id, fo.id, e.id, ex ->> 'default_unit',
           (ex ->> 'work_seconds')::integer, (ex ->> 'rest_seconds')::integer, coalesce(ex ->> 'note', ''),
           coalesce((ex ->> 'load_count')::integer, 1), coalesce((ex ->> 'assisted')::boolean, false), 'starter'
    from public.vocabulary_terms g
    left join public.vocabulary_terms fo on fo.user_id = p_user and fo.kind = 'focus' and fo.parent_id = g.id
                                         and lower(fo.name) = lower(ex ->> 'focus')
    join public.vocabulary_terms e on e.user_id = p_user and e.kind = 'equipment' and lower(e.name) = lower(ex ->> 'equipment')
    where g.user_id = p_user and g.kind = 'muscle_group' and lower(g.name) = lower(ex ->> 'muscle_group');
    if not found then
      raise exception 'Starter exercise % names a muscle group or equipment that is not in the vocabulary', ex ->> 'name';
    end if;
    if ex ->> 'focus' is not null and not exists (
         select 1 from public.exercises x where x.user_id = p_user and x.name = ex ->> 'name' and x.focus_id is not null) then
      raise exception 'Starter exercise % names a focus value that is not in the vocabulary', ex ->> 'name';
    end if;
  end loop;

  for ex in select * from jsonb_array_elements(p_starter -> 'exercises') loop
    foreach tier in array array['bodyweight', 'basic_gym', 'full_gym'] loop
      if ex -> 'alternates' ->> tier is not null then
        insert into public.exercise_alternates (user_id, exercise_id, tier, name, alternate_exercise_id)
        select p_user, x.id, tier, ex -> 'alternates' ->> tier,
               (select a.id from public.exercises a
                where a.user_id = p_user and lower(a.name) = lower(ex -> 'alternates' ->> tier))
        from public.exercises x where x.user_id = p_user and x.name = ex ->> 'name';
      end if;
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Existing cardio entries, linked to their exercise (pre-release rule)
-- ---------------------------------------------------------------------------
-- An entry made before now names its type as text. It is linked to the live
-- cardio exercise of that name; if there is none, one is made with that name.
-- Then the text column goes: the exercise's name is the entry's type.
do $$
declare
  r record;
  v_ex uuid;
  v_eq uuid;
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'cardio_logs' and column_name = 'type') then
    return;
  end if;
  for r in select distinct c.user_id, btrim(c.type) as type from public.cardio_logs c where c.exercise_id is null loop
    select e.id into v_ex from public.exercises e
    where e.user_id = r.user_id and e.is_cardio and e.archived_at is null and lower(e.name) = lower(r.type);
    if v_ex is null then
      select t.id into v_eq from public.vocabulary_terms t
      where t.user_id = r.user_id and t.kind = 'equipment' and lower(t.name) in ('cardio machine', 'bodyweight')
      order by lower(t.name) = 'cardio machine' desc, t.archived_at nulls first limit 1;
      -- A lift already has the name: the cardio one says so.
      insert into public.exercises (user_id, name, equipment_id, default_unit, rest_seconds, is_cardio, created_via)
      values (r.user_id,
              case when exists (select 1 from public.exercises e where e.user_id = r.user_id and e.archived_at is null
                                and lower(e.name) = lower(r.type)) then left(r.type, 110) || ' (cardio)' else left(r.type, 120) end,
              v_eq, 'bw', 0, true, case when v_eq is null then 'swap' else 'planner' end)
      returning id into v_ex;
    end if;
    update public.cardio_logs set exercise_id = v_ex where user_id = r.user_id and exercise_id is null and btrim(type) = r.type;
  end loop;
  alter table public.cardio_logs drop column type;
end $$;
alter table public.cardio_logs alter column exercise_id set not null;

-- The one cardio list (spec Section 2, "Other"): entries logged on their own,
-- and cardio rows logged inside a workout, marked with the workout. Read with
-- the person's own access (row-level security applies through it).
create or replace view public.cardio_entries with (security_invoker = true) as
  select c.id, c.user_id, c.local_date, c.exercise_id, c.duration_seconds, c.distance, c.distance_unit, c.calories,
         c.notes, c.record_types, false as from_workout, null::uuid as session_id, null::text as workout_name,
         c.created_at as logged_at
  from public.cardio_logs c
  union all
  select l.id, l.user_id, s.local_date, se.exercise_id, l.duration_seconds, l.distance, l.distance_unit, l.calories,
         '' as notes, l.record_types, true as from_workout, s.id as session_id, s.workout_name, l.logged_at
  from public.set_logs l
  join public.session_exercises se on se.id = l.session_exercise_id
  join public.sessions s on s.id = se.session_id
  where l.duration_seconds is not null and l.deleted_at is null;
revoke all on public.cardio_entries from public, anon, authenticated;
grant select on public.cardio_entries to authenticated;

-- ---------------------------------------------------------------------------
-- 6. The intake's cardio question (spec Section 4, "Coach intake")
-- ---------------------------------------------------------------------------
-- "How much cardio should your coach plan?" None, Short warm-ups or finishers,
-- or Sessions of its own. Empty until answered, like every intake field.
alter table public.coach_profiles add column if not exists cardio_plan text;
alter table public.coach_profiles drop constraint if exists coach_profiles_cardio_plan_check;
alter table public.coach_profiles add constraint coach_profiles_cardio_plan_check
  check (cardio_plan in ('none', 'short', 'sessions'));

-- ---------------------------------------------------------------------------
-- 7. Records, cardio ones included
-- ---------------------------------------------------------------------------
-- As before (20261117001100) for lifts. For a cardio exercise: longest time,
-- longest distance and most calories (spec Section 2, "Records, stats and
-- graph"), over the one cardio list in date order, each only from entries that
-- have that number. A record must strictly beat every entry before it (a tie is
-- not one), and none is given on the first day the exercise was done. Distances
-- are compared in metres. Both kinds of entry keep the records they set.
create or replace function app.distance_m(p_distance numeric, p_unit text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_unit when 'mi' then p_distance * 1609.344 when 'km' then p_distance * 1000 when 'm' then p_distance end
$$;

create or replace function app.recalc_cardio_records(p_exercise uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  s record;
  first_day date := null;
  best_time integer := null;
  best_m numeric := null;
  best_kcal integer := null;
  earned text[];
  m numeric;
begin
  for s in
    select c.id, false as in_workout, c.local_date, c.created_at as at, c.duration_seconds, c.distance, c.distance_unit,
           c.calories, c.record_types
    from public.cardio_logs c where c.exercise_id = p_exercise
    union all
    select l.id, true, x.local_date, l.logged_at, l.duration_seconds, l.distance, l.distance_unit, l.calories, l.record_types
    from public.set_logs l
    join public.session_exercises se on se.id = l.session_exercise_id
    join public.sessions x on x.id = se.session_id
    where se.exercise_id = p_exercise and l.deleted_at is null and l.duration_seconds is not null
    order by 3, 4, 1
  loop
    earned := '{}';
    m := app.distance_m(s.distance, s.distance_unit);
    if first_day is not null and first_day < s.local_date then
      if s.duration_seconds is not null and (best_time is null or s.duration_seconds > best_time) then
        earned := earned || 'longest_time'::text;
      end if;
      if m is not null and (best_m is null or m > best_m) then
        earned := earned || 'longest_distance'::text;
      end if;
      if s.calories is not null and (best_kcal is null or s.calories > best_kcal) then
        earned := earned || 'most_calories'::text;
      end if;
    end if;
    if s.record_types is distinct from earned then
      if s.in_workout then
        update public.set_logs set record_types = earned where id = s.id;
      else
        update public.cardio_logs set record_types = earned where id = s.id;
      end if;
    end if;
    first_day := coalesce(first_day, s.local_date);
    best_time := greatest(best_time, s.duration_seconds);
    best_m := greatest(best_m, m);
    best_kcal := greatest(best_kcal, s.calories);
  end loop;
end $$;

create or replace function app.recalc_records(p_exercise uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ex record;
  s record;
  first_day date := null;
  best numeric[] := array[null, null, null, null]::numeric[]; -- 1+, 6+, 10+, 20+
  limits integer[] := array[1, 6, 10, 20];
  names text[] := array['heaviest', '6_plus', '10_plus', '20_plus'];
  best_reps integer := 0;
  earned text[];
  i integer;
  beats boolean;
begin
  select e.default_unit, e.assisted, e.is_cardio into ex from public.exercises e where e.id = p_exercise;
  if not found then
    return;
  end if;
  if ex.is_cardio then
    perform app.recalc_cardio_records(p_exercise);
    return;
  end if;
  for s in
    select l.id, l.weight_lb, l.reps, l.set_type, l.record_types, x.local_date
    from public.set_logs l
    join public.session_exercises se on se.id = l.session_exercise_id
    join public.sessions x on x.id = se.session_id
    where se.exercise_id = p_exercise and l.deleted_at is null and l.reps is not null
    order by x.local_date, x.started_at, x.id, l.set_number
  loop
    earned := '{}';
    if s.set_type <> 'warm_up' and first_day is not null and first_day < s.local_date then
      if ex.default_unit = 'bw' then
        if s.reps > best_reps then
          earned := array['most_reps'];
        end if;
      elsif s.weight_lb is not null and s.weight_lb > 0 then
        for i in 1..4 loop
          if s.reps >= limits[i] then
            if best[i] is null then
              beats := true;
            elsif ex.assisted then
              beats := s.weight_lb < best[i];
            else
              beats := s.weight_lb > best[i];
            end if;
            if beats then
              earned := earned || names[i];
            end if;
          end if;
        end loop;
      end if;
    end if;
    if s.record_types is distinct from earned then
      update public.set_logs set record_types = earned where id = s.id;
    end if;
    -- This set now counts as "before" for the ones after it.
    if first_day is null then
      first_day := s.local_date;
    end if;
    if s.set_type <> 'warm_up' then
      best_reps := greatest(best_reps, s.reps);
      if s.weight_lb is not null then
        for i in 1..4 loop
          if s.reps >= limits[i] then
            if best[i] is null then
              best[i] := s.weight_lb;
            elsif ex.assisted then
              best[i] := least(best[i], s.weight_lb);
            else
              best[i] := greatest(best[i], s.weight_lb);
            end if;
          end if;
        end loop;
      end if;
    end if;
  end loop;
end $$;

-- An entry logged on its own (added, edited or removed) works its exercise's
-- records out again, as a set from a phone does through apply_changes. A
-- change only to the records themselves does not fire it.
create or replace function app.cardio_entry_records() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    perform app.recalc_records(old.exercise_id);
  end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.exercise_id is distinct from old.exercise_id) then
    perform app.recalc_records(new.exercise_id);
  end if;
  return null;
end $$;
drop trigger if exists cardio_entry_records on public.cardio_logs;
create trigger cardio_entry_records
  after insert or delete or update of exercise_id, local_date, duration_seconds, distance, distance_unit, calories
  on public.cardio_logs for each row execute function app.cardio_entry_records();

-- Records for every cardio exercise that has entries, now that they exist.
do $$
declare
  e uuid;
begin
  for e in select distinct exercise_id from public.cardio_logs loop
    perform app.recalc_records(e);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 8. Changes from a phone: cardio rows and their logs
-- ---------------------------------------------------------------------------
-- As in 20261126000100_accept_and_decline.sql, with a cardio row's plan
-- (planned minutes, distance and calories) and a cardio log's time, distance
-- and calories carried, and a swap-made exercise taking its original's kind.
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
  end if;
  raise exception 'Unknown kind of change: %', p_kind;
end $$;

-- ---------------------------------------------------------------------------
-- 9. What the phone knows about past sessions, cardio included
-- ---------------------------------------------------------------------------
-- As in 20261117001100, with a cardio log's time, distance and calories, and
-- cardio logged on its own (each entry its own session id), so "last time" and
-- cardio records on the phone count the whole cardio list. The answer gains
-- columns, so the function is made again.
drop function if exists public.exercise_memory(uuid);
create or replace function public.exercise_memory(p_exclude uuid default null)
returns table (exercise_id uuid, session_id uuid, local_date date, started_at timestamptz, set_number integer,
               weight_lb numeric, entered_value numeric, entered_unit text, reps integer, set_type text, recent boolean,
               duration_seconds integer, distance numeric, distance_unit text, calories integer)
language sql stable security invoker set search_path = '' as $$
  with sets as (
    select se.exercise_id, x.id as session_id, x.local_date, x.started_at, l.id as set_id, l.set_number, l.weight_lb,
           l.entered_value, l.entered_unit, l.reps, l.set_type, ex.default_unit, ex.assisted, ex.is_cardio,
           l.duration_seconds, l.distance, l.distance_unit, l.calories
    from public.set_logs l
    join public.session_exercises se on se.id = l.session_exercise_id
    join public.sessions x on x.id = se.session_id
    join public.exercises ex on ex.id = se.exercise_id
    where l.deleted_at is null and (p_exclude is null or x.id <> p_exclude)
    union all
    -- Cardio logged on its own, as a one-set "session" of its own (stage 5B),
    -- so the phone's cardio records count the whole cardio list.
    select c.exercise_id, c.id, c.local_date, c.created_at, c.id, 1, null, null, null, null, 'working', 'bw', false, true,
           c.duration_seconds, c.distance, c.distance_unit, c.calories
    from public.cardio_logs c
  ),
  ranked_sessions as (
    select s.exercise_id, s.session_id,
           dense_rank() over (partition by s.exercise_id order by s.started_at desc, s.session_id desc) as rk
    from (select distinct exercise_id, session_id, started_at from sets) s
  ),
  recent as (
    select s.set_id from sets s
    join ranked_sessions r on r.exercise_id = s.exercise_id and r.session_id = s.session_id
    where r.rk <= 6
  ),
  limits as (select unnest(array[1, 6, 10, 20]) as t),
  weighted_best as (
    select set_id from (
      select s.set_id, row_number() over (
        partition by s.exercise_id, lim.t
        order by case when s.assisted then s.weight_lb end asc nulls last,
                 case when not s.assisted then s.weight_lb end desc nulls last,
                 s.local_date desc, s.started_at desc, s.set_number desc) as rn
      from sets s cross join limits lim
      where s.default_unit <> 'bw' and s.set_type <> 'warm_up' and s.weight_lb is not null and s.reps >= lim.t
    ) z where rn = 1
  ),
  bw_best as (
    select set_id from (
      select s.set_id, row_number() over (partition by s.exercise_id order by s.reps desc, s.local_date desc, s.started_at desc, s.set_number desc) as rn
      from sets s where s.default_unit = 'bw' and not s.is_cardio and s.set_type <> 'warm_up'
    ) z where rn = 1
  ),
  e1rm_best as (
    select set_id from (
      select s.set_id, row_number() over (partition by s.exercise_id order by s.weight_lb * (1 + s.reps / 30.0) desc) as rn
      from sets s where s.default_unit <> 'bw' and not s.assisted and s.set_type <> 'warm_up' and s.weight_lb is not null
    ) z where rn = 1
  ),
  -- The best cardio entries however old: longest time, distance and most calories.
  cardio_best as (
    select set_id from (
      select s.set_id, k.kind, row_number() over (partition by s.exercise_id, k.kind order by
               case k.kind when 't' then s.duration_seconds::numeric when 'd' then app.distance_m(s.distance, s.distance_unit)
                           else s.calories::numeric end desc nulls last, s.local_date desc, s.started_at desc) as rn,
             case k.kind when 't' then s.duration_seconds::numeric when 'd' then app.distance_m(s.distance, s.distance_unit)
                         else s.calories::numeric end as v
      from sets s cross join (values ('t'), ('d'), ('c')) k(kind) where s.is_cardio
    ) z where rn = 1 and v is not null
  )
  select s.exercise_id, s.session_id, s.local_date, s.started_at, s.set_number, s.weight_lb, s.entered_value,
         s.entered_unit, s.reps, s.set_type, s.set_id in (select set_id from recent),
         s.duration_seconds, s.distance, s.distance_unit, s.calories
  from sets s
  where s.set_id in (select set_id from recent union select set_id from weighted_best
                     union select set_id from bw_best union select set_id from e1rm_best union select set_id from cardio_best)
  order by s.exercise_id, s.local_date, s.started_at, s.set_number
$$;
revoke all on function public.exercise_memory(uuid) from public, anon;
grant execute on function public.exercise_memory(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Accepting a coach's card: cardio exercises and cardio rows
-- ---------------------------------------------------------------------------
-- As in 20261126000100, with each exercise's kind, and each row's and
-- override's cardio plan.
create or replace function public.proposal_context(p_proposal uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  p record;
  v_date date;
  sa public.sessions;
  v_camp uuid;
  wanted uuid[];
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select id, kind, status, payload, source into p from public.proposals where id = p_proposal and user_id = me;
  if not found then
    return jsonb_build_object('proposal', null);
  end if;
  v_date := coalesce(case when (p.payload ->> 'local_date') ~ '^\d{4}-\d{2}-\d{2}$' then (p.payload ->> 'local_date')::date end,
                     ((now() at time zone (select pr.time_zone from public.profiles pr where pr.id = me)) - interval '3 hours')::date);
  select * into sa from public.sessions where user_id = me and status = 'active' and local_date = v_date;
  select id into v_camp from public.campaigns where user_id = me and status = 'active';

  select coalesce(array_agg(distinct x), '{}') into wanted from (
    select se.exercise_id as x from public.session_exercises se where sa.id is not null and se.session_id = sa.id
    union all
    select (v #>> '{}')::uuid from jsonb_path_query(p.payload, 'strict $.**') v
    where jsonb_typeof(v) = 'string' and (v #>> '{}') ~* uuid_re
    union all
    select (v #>> '{}')::uuid from public.today_plans tp, jsonb_path_query(tp.plan, 'strict $.**') v
    where tp.user_id = me and tp.local_date = v_date and tp.consumed_at is null and jsonb_typeof(v) = 'string' and (v #>> '{}') ~* uuid_re
    union all
    select i.exercise_id from public.workout_items i join public.campaign_days d on d.workout_id = i.workout_id where d.campaign_id = v_camp
    union all
    select o.exercise_id from public.campaign_day_overrides o join public.campaign_days d on d.id = o.campaign_day_id where d.campaign_id = v_camp
  ) w where x is not null;

  return jsonb_build_object(
    'proposal', jsonb_build_object('id', p.id, 'kind', p.kind, 'status', p.status, 'source', p.source, 'payload', p.payload),
    'date', to_char(v_date, 'YYYY-MM-DD'),
    'session', case when sa.id is null then null else to_jsonb(sa) end,
    'mark', case when sa.id is null then null else app.session_mark(sa.id) end,
    'blocks', coalesce((select jsonb_agg(to_jsonb(b)) from public.session_blocks b where sa.id is not null and b.session_id = sa.id), '[]'),
    'exercises', coalesce((select jsonb_agg(to_jsonb(x)) from public.session_exercises x where sa.id is not null and x.session_id = sa.id), '[]'),
    'sets', coalesce((select jsonb_agg(to_jsonb(l)) from public.set_logs l join public.session_exercises x on x.id = l.session_exercise_id
                      where sa.id is not null and x.session_id = sa.id and l.deleted_at is null), '[]'),
    'plan', jsonb_build_object(
      'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'local_date', x.local_date, 'status', x.status,
                              'campaign_day_id', x.campaign_day_id, 'workout_name', x.workout_name, 'finish_reason', x.finish_reason))
                            from public.sessions x where x.user_id = me and x.local_date = v_date), '[]'),
      'campaigns', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'start_date', c.start_date, 'week_count', c.week_count, 'status', c.status))
                             from public.campaigns c where c.id = v_camp), '[]'),
      'days', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'campaign_id', d.campaign_id, 'week', d.week, 'weekday', d.weekday, 'workout_id', d.workout_id))
                        from public.campaign_days d where d.campaign_id = v_camp), '[]'),
      'shifts', coalesce((select jsonb_agg(jsonb_build_object('campaign_id', s.campaign_id, 'blank_week_starts_on', s.blank_week_starts_on))
                          from public.campaign_shifts s where s.campaign_id = v_camp), '[]'),
      'overrides', coalesce((select jsonb_agg(jsonb_build_object('campaign_day_id', o.campaign_day_id, 'workout_item_id', o.workout_item_id,
                               'exercise_id', o.exercise_id, 'sets', o.sets, 'reps', o.reps, 'weight_lb', o.weight_lb, 'rest_seconds', o.rest_seconds,
                               'minutes', o.minutes, 'distance', o.distance, 'distance_unit', o.distance_unit, 'calories', o.calories))
                             from public.campaign_day_overrides o join public.campaign_days d on d.id = o.campaign_day_id where d.campaign_id = v_camp), '[]'),
      'today_plans', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'local_date', t.local_date, 'workout_id', t.workout_id,
                                 'campaign_day_id', t.campaign_day_id, 'plan', t.plan, 'consumed_at', t.consumed_at, 'created_at', t.created_at))
                               from public.today_plans t where t.user_id = me and t.local_date = v_date and t.consumed_at is null), '[]'),
      'workouts', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'name', w.name, 'archived_at', w.archived_at))
                            from public.workouts w where w.user_id = me and (w.id in (select d.workout_id from public.campaign_days d where d.campaign_id = v_camp)
                              or w.id in (select t.workout_id from public.today_plans t where t.user_id = me and t.local_date = v_date and t.consumed_at is null))), '[]'),
      'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'workout_id', i.workout_id, 'position', i.position, 'exercise_id', i.exercise_id,
                            'sets', i.sets, 'reps', i.reps, 'rest_seconds', i.rest_seconds, 'superset_letter', i.superset_letter,
                            'minutes', i.minutes, 'distance', i.distance, 'distance_unit', i.distance_unit, 'calories', i.calories))
                         from public.workout_items i where i.user_id = me and (i.workout_id in (select d.workout_id from public.campaign_days d where d.campaign_id = v_camp)
                           or i.workout_id in (select t.workout_id from public.today_plans t where t.user_id = me and t.local_date = v_date and t.consumed_at is null))), '[]')),
    'library', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'name', e.name, 'muscle', coalesce(mg.name, ''), 'equipment', coalesce(eq.name, ''), 'unit', e.default_unit,
        'assisted', e.assisted, 'load_count', e.load_count, 'work_seconds', e.work_seconds, 'rest_seconds', e.rest_seconds,
        'archived', e.archived_at is not null, 'is_cardio', e.is_cardio,
        'alternates', coalesce((select jsonb_agg(jsonb_build_object('tier', a.tier, 'name', a.name) order by a.tier)
                                from public.exercise_alternates a where a.exercise_id = e.id), '[]')))
      from public.exercises e
      left join public.vocabulary_terms mg on mg.id = e.muscle_group_id
      left join public.vocabulary_terms eq on eq.id = e.equipment_id
      where e.user_id = me and e.id = any (wanted)), '[]'),
    'memory', coalesce((select jsonb_agg(to_jsonb(m)) from public.exercise_memory(sa.id) m where m.exercise_id = any (wanted)), '[]'));
end $$;

-- A new exercise from a card, cardio or not.
create or replace function app.proposal_new_exercise(me uuid, x jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v uuid;
  nm text := left(btrim(coalesce(x ->> 'name', '')), 120);
begin
  if nm = '' then
    raise exception 'A new exercise on this card has no name.' using errcode = 'CI001';
  end if;
  -- Added since the card was made under the same name: out of date, never a duplicate (design Section 5).
  if exists (select 1 from public.exercises e where e.user_id = me and e.archived_at is null and lower(e.name) = lower(nm)) then
    raise exception '% is already in your library, added since this card was made.', nm using errcode = 'CI002';
  end if;
  -- A cardio exercise (stage 5B) has no weight and needs no muscle group or alternates.
  insert into public.exercises (user_id, name, muscle_group_id, focus_id, equipment_id, default_unit, work_seconds, rest_seconds, note,
                                is_cardio, created_via)
  values (me, nm, nullif(x ->> 'muscle_group_id', '')::uuid, nullif(x ->> 'focus_id', '')::uuid, nullif(x ->> 'equipment_id', '')::uuid,
          case when coalesce((x ->> 'is_cardio')::boolean, false) then 'bw' else x ->> 'default_unit' end,
          coalesce((x ->> 'work_seconds')::integer, 45),
          coalesce((x ->> 'rest_seconds')::integer, case when coalesce((x ->> 'is_cardio')::boolean, false) then 0 else 120 end),
          left(coalesce(x ->> 'note', ''), 500), coalesce((x ->> 'is_cardio')::boolean, false), 'proposal')
  returning id into v;
  perform app.proposal_set_alternates(me, v, x -> 'alternates');
  return v;
end $$;

-- A workout's rows from a card, cardio rows included.
create or replace function app.proposal_workout_items(me uuid, p_workout uuid, items jsonb, refs jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  it jsonb;
  pos integer := 0;
  v_ex uuid;
  v_row uuid;
  kept uuid[] := '{}';
  n integer;
begin
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 40 then
    raise exception 'A workout needs between 1 and 40 exercises.' using errcode = 'CI001';
  end if;
  for it in select value from jsonb_array_elements(items) loop
    v_ex := app.proposal_exercise_ref(me, it, refs);
    -- A cardio row is planned in minutes; a lifting row in sets and reps (stage 5B).
    if app.is_cardio_exercise(v_ex) is distinct from (it ->> 'minutes' is not null) then
      raise exception '% on this card is % exercise, so its row needs %.', (select e.name from public.exercises e where e.id = v_ex),
        case when app.is_cardio_exercise(v_ex) then 'a cardio' else 'a lifting' end,
        case when app.is_cardio_exercise(v_ex) then 'minutes, not sets and reps' else 'sets and reps, not minutes' end
        using errcode = 'CI001';
    end if;
    select i.id into v_row from public.workout_items i
    where i.workout_id = p_workout and i.user_id = me and i.exercise_id = v_ex and i.id <> all (kept)
    order by i.position limit 1;
    if found then
      update public.workout_items set position = pos, sets = (it ->> 'sets')::integer, reps = (it ->> 'reps')::integer,
        rest_seconds = (it ->> 'rest_seconds')::integer, superset_letter = nullif(it ->> 'superset_letter', ''),
        minutes = (it ->> 'minutes')::integer, distance = round((it ->> 'distance')::numeric, 3),
        distance_unit = nullif(it ->> 'distance_unit', ''), calories = (it ->> 'calories')::integer
      where id = v_row and user_id = me;
    else
      insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps, rest_seconds, superset_letter,
                                        minutes, distance, distance_unit, calories)
      values (me, p_workout, pos, v_ex, (it ->> 'sets')::integer, (it ->> 'reps')::integer, (it ->> 'rest_seconds')::integer,
              nullif(it ->> 'superset_letter', ''), (it ->> 'minutes')::integer, round((it ->> 'distance')::numeric, 3),
              nullif(it ->> 'distance_unit', ''), (it ->> 'calories')::integer)
      returning id into v_row;
    end if;
    kept := kept || v_row;
    pos := pos + 1;
  end loop;
  delete from public.workout_items where workout_id = p_workout and user_id = me and id <> all (kept);

  -- An exercise joining a superset takes its set count (spec Section 10), on
  -- every campaign day too: a day's set override that would leave a superset
  -- uneven gives way to the workout's.
  with uneven as (
    select d.id as day_id, i.superset_letter as letter
    from public.campaign_days d
    join public.workout_items i on i.workout_id = d.workout_id
    left join public.campaign_day_overrides o on o.campaign_day_id = d.id and o.workout_item_id = i.id
    where d.workout_id = p_workout and d.user_id = me and i.superset_letter is not null
    group by d.id, i.superset_letter
    having count(distinct coalesce(o.sets, i.sets)) > 1
  ), evened as (
    update public.campaign_day_overrides o set sets = null
    from uneven u, public.workout_items i
    where o.campaign_day_id = u.day_id and i.id = o.workout_item_id and i.superset_letter = u.letter and o.sets is not null and o.user_id = me
    returning 1
  )
  select count(distinct day_id) into n from uneven;
  return n;
end $$;

-- A campaign card, with a cardio row's minutes, distance and calories on a day (as in 20261130000100).
create or replace function app.accept_campaign(me uuid, pl jsonb, p_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v uuid := nullif(pl ->> 'campaign_id', '')::uuid;
  refs jsonb := app.proposal_new_exercises(me, pl -> 'new_exercises');
  wrefs jsonb := '{}';
  w jsonb;
  d jsonb;
  o jsonb;
  made boolean := v is null;
  c public.campaigns;
  v_day uuid;
  v_dayw uuid;
  v_w uuid;
  wk record;
  v_item uuid;
  v_week date;
  v_lb numeric;
begin
  if pl -> 'new_workouts' is not null and jsonb_typeof(pl -> 'new_workouts') <> 'array' then
    raise exception 'The new workouts on this card are not a list.' using errcode = 'CI001';
  end if;
  for w in select value from jsonb_array_elements(coalesce(pl -> 'new_workouts', '[]')) loop
    wrefs := wrefs || jsonb_build_object(coalesce(nullif(w ->> 'ref', ''), btrim(w ->> 'name')), app.proposal_new_workout(me, w, refs));
  end loop;

  if made then
    if coalesce(btrim(pl ->> 'name'), '') = '' or pl ->> 'start_date' is null or pl ->> 'week_count' is null then
      raise exception 'A new campaign needs a name, a start date and a number of weeks.' using errcode = 'CI001';
    end if;
    -- A new campaign arrives as a draft; the person activates it (spec Section 10).
    insert into public.campaigns (user_id, name, start_date, week_count, status)
    values (me, left(btrim(pl ->> 'name'), 120), (pl ->> 'start_date')::date, (pl ->> 'week_count')::integer, 'draft')
    returning id into v;
  else
    select * into c from public.campaigns where id = v and user_id = me;
    if not found then
      raise exception 'The campaign this card edits is not in your campaigns.' using errcode = 'CI001';
    end if;
    update public.campaigns set
      name = case when pl ? 'name' then left(btrim(pl ->> 'name'), 120) else name end,
      start_date = case when pl ? 'start_date' then (pl ->> 'start_date')::date else start_date end,
      week_count = case when pl ? 'week_count' then (pl ->> 'week_count')::integer else week_count end
    where id = v and user_id = me;
    -- Fewer weeks: the days past the new end go.
    delete from public.campaign_days where campaign_id = v and user_id = me
      and week > (select week_count from public.campaigns where id = v);
  end if;

  -- Shift forward a week (spec Section 10): the week holding today (or the
  -- start, if later) is left empty and every later day moves back a week. It
  -- does not count toward the six-week limit.
  if coalesce((pl ->> 'shift_forward_weeks')::integer, 0) <> 0 then
    if made then
      raise exception 'Only a campaign you already have can be shifted forward.' using errcode = 'CI001';
    end if;
    if (pl ->> 'shift_forward_weeks')::integer <> 1 then
      raise exception 'A campaign is shifted forward one week at a time.' using errcode = 'CI001';
    end if;
    if c.status = 'finished' then
      raise exception 'A finished campaign cannot be shifted forward.' using errcode = 'CI002';
    end if;
    v_week := greatest(app.training_day_now(me), c.start_date);
    v_week := v_week - (extract(isodow from v_week)::integer - 1);
    while exists (select 1 from public.campaign_shifts s where s.campaign_id = v and s.blank_week_starts_on = v_week) loop
      v_week := v_week + 7;
    end loop;
    insert into public.campaign_shifts (user_id, campaign_id, blank_week_starts_on, made_by)
    values (me, v, v_week, 'proposal:' || p_id::text);
  end if;

  if pl -> 'days' is not null and jsonb_typeof(pl -> 'days') <> 'array' then
    raise exception 'The days on this card are not a list.' using errcode = 'CI001';
  end if;
  for d in select value from jsonb_array_elements(coalesce(pl -> 'days', '[]')) loop
    select id, workout_id into v_day, v_dayw from public.campaign_days
    where campaign_id = v and user_id = me and week = (d ->> 'week')::integer and weekday = (d ->> 'weekday')::integer;
    if coalesce((d ->> 'rest')::boolean, false) then
      delete from public.campaign_days where id = v_day and user_id = me;
      continue;
    end if;
    if nullif(d ->> 'new_workout', '') is not null then
      v_w := (wrefs ->> (d ->> 'new_workout'))::uuid;
      if v_w is null then
        raise exception 'This card names a new workout, %, that it does not bring.', d ->> 'new_workout' using errcode = 'CI001';
      end if;
    else
      v_w := nullif(d ->> 'workout_id', '')::uuid;
      select x.name, x.archived_at into wk from public.workouts x where x.id = v_w and x.user_id = me;
      if v_w is null or not found then
        raise exception 'A workout on this card is not in your library.' using errcode = 'CI001';
      end if;
      -- The coach can only name a live workout, so one archived now was archived since the card was made.
      if wk.archived_at is not null then
        raise exception '% was archived after your coach sent this card.', wk.name using errcode = 'CI002';
      end if;
    end if;
    if v_day is null then
      insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id)
      values (me, v, (d ->> 'week')::integer, (d ->> 'weekday')::integer, v_w) returning id into v_day;
    elsif v_dayw is distinct from v_w then
      -- A new workout for the day: its old overrides go with the old workout.
      update public.campaign_days set workout_id = v_w where id = v_day and user_id = me;
    elsif d ? 'overrides' then
      delete from public.campaign_day_overrides where campaign_day_id = v_day and user_id = me;
    end if;
    if d -> 'overrides' is not null and jsonb_typeof(d -> 'overrides') <> 'array' then
      raise exception 'A day''s overrides on this card are not a list.' using errcode = 'CI001';
    end if;
    for o in select value from jsonb_array_elements(coalesce(d -> 'overrides', '[]')) loop
      -- "item" is the row's place in the day's workout, counting from 0.
      select i.id into v_item from public.workout_items i where i.workout_id = v_w and i.user_id = me
      order by i.position offset greatest(0, coalesce((o ->> 'item')::integer, -1)) limit 1;
      if not found or (o ->> 'item') is null or (o ->> 'item')::integer < 0 then
        raise exception 'An override on this card names a row its day''s workout does not have.' using errcode = 'CI001';
      end if;
      v_lb := round((o ->> 'weight_lb')::numeric, 3);
      insert into public.campaign_day_overrides (user_id, campaign_day_id, workout_id, workout_item_id, exercise_id, sets, reps,
                                                 weight_lb, weight_entered_value, weight_entered_unit, rest_seconds,
                                                 minutes, distance, distance_unit, calories)
      values (me, v_day, v_w, v_item,
              case when nullif(o ->> 'exercise_id', '') is not null or nullif(o ->> 'new_exercise', '') is not null
                   then app.proposal_exercise_ref(me, o, refs) end,
              (o ->> 'sets')::integer, (o ->> 'reps')::integer, v_lb,
              case when v_lb is not null then coalesce(round((o ->> 'weight_entered_value')::numeric, 3), v_lb) end,
              case when v_lb is not null then coalesce(o ->> 'weight_entered_unit', 'lb') end,
              (o ->> 'rest_seconds')::integer,
              (o ->> 'minutes')::integer, round((o ->> 'distance')::numeric, 3), nullif(o ->> 'distance_unit', ''),
              (o ->> 'calories')::integer)
      on conflict (campaign_day_id, workout_item_id) do update set
        exercise_id = excluded.exercise_id, sets = excluded.sets, reps = excluded.reps, weight_lb = excluded.weight_lb,
        weight_entered_value = excluded.weight_entered_value, weight_entered_unit = excluded.weight_entered_unit,
        rest_seconds = excluded.rest_seconds, minutes = excluded.minutes, distance = excluded.distance,
        distance_unit = excluded.distance_unit, calories = excluded.calories;
    end loop;
  end loop;

  select * into c from public.campaigns where id = v;
  return jsonb_build_object('campaign_id', v, 'created', made, 'name', c.name, 'status', c.status,
    'new_exercise_ids', coalesce((select jsonb_agg(value) from jsonb_each(refs)), '[]'),
    'new_workout_ids', coalesce((select jsonb_agg(value) from jsonb_each(wrefs)), '[]'));
end $$;

-- One cardio item of today's plan, checked and tidied (stage 5B): minutes 1
-- to 240, distance above 0 in mi, km or m with its unit, calories 1 to 10,000,
-- and no sets, reps, rest, weight or superset. Raises CI001 with a sentence.
create or replace function app.cardio_plan_item(it jsonb, nm text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  one jsonb;
begin
  if jsonb_typeof(it -> 'minutes') is distinct from 'number' or (it ->> 'minutes')::numeric <> trunc((it ->> 'minutes')::numeric)
     or (it ->> 'minutes')::numeric not between 1 and 240 then
    raise exception '% is cardio: it needs 1 to 240 minutes.', nm using errcode = 'CI001';
  end if;
  if coalesce(jsonb_typeof(it -> 'sets'), 'null') <> 'null' or coalesce(jsonb_typeof(it -> 'reps'), 'null') <> 'null'
     or coalesce(jsonb_typeof(it -> 'rest_seconds'), 'null') <> 'null' or coalesce(jsonb_typeof(it -> 'weight_lb'), 'null') <> 'null'
     or coalesce(jsonb_typeof(it -> 'superset_letter'), 'null') <> 'null' then
    raise exception '% is cardio: it has minutes, distance and calories, not sets, reps, rest, weight or a superset.', nm using errcode = 'CI001';
  end if;
  one := jsonb_build_object('exercise_id', it ->> 'exercise_id', 'minutes', (it ->> 'minutes')::numeric::integer);
  if coalesce(jsonb_typeof(it -> 'distance'), 'null') <> 'null' then
    if jsonb_typeof(it -> 'distance') <> 'number' or (it ->> 'distance')::numeric <= 0 or (it ->> 'distance')::numeric > 1000000
       or coalesce(it ->> 'distance_unit', '') not in ('mi', 'km', 'm') then
      raise exception '% has a distance that is not readable: a number above 0, in mi, km or m.', nm using errcode = 'CI001';
    end if;
    one := one || jsonb_build_object('distance', round((it ->> 'distance')::numeric, 3), 'distance_unit', it ->> 'distance_unit');
  end if;
  if coalesce(jsonb_typeof(it -> 'calories'), 'null') <> 'null' then
    if jsonb_typeof(it -> 'calories') <> 'number' or (it ->> 'calories')::numeric <> trunc((it ->> 'calories')::numeric)
       or (it ->> 'calories')::numeric not between 1 and 10000 then
      raise exception '% needs calories of 1 to 10,000.', nm using errcode = 'CI001';
    end if;
    one := one || jsonb_build_object('calories', (it ->> 'calories')::numeric::integer);
  end if;
  return one;
end $$;
revoke all on function app.cardio_plan_item(jsonb, text) from public, anon, authenticated;

-- Today's plan from a card: a cardio item is checked by app.cardio_plan_item.
create or replace function app.proposal_plan_items(me uuid, items jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  it jsonb;
  ex record;
  bad record;
  out jsonb := '[]';
  one jsonb;
begin
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 40 then
    raise exception 'Today''s workout needs between 1 and 40 exercises.' using errcode = 'CI001';
  end if;
  for it in select value from jsonb_array_elements(items) loop
    select e.name, e.archived_at, e.is_cardio into ex from public.exercises e where e.id = nullif(it ->> 'exercise_id', '')::uuid and e.user_id = me;
    if not found then
      raise exception 'An exercise on this card is not in your library.' using errcode = 'CI001';
    end if;
    if ex.is_cardio then
      out := out || jsonb_build_array(app.cardio_plan_item(it, ex.name));
      continue;
    end if;
    if (it ->> 'sets')::integer not between 1 and 12 or (it ->> 'reps')::integer not between 1 and 50
       or coalesce((it ->> 'rest_seconds')::integer, 0) not between 0 and 600
       or coalesce((it ->> 'weight_lb')::numeric, 0) not between 0 and 2000
       or coalesce(it ->> 'superset_letter', 'A') !~ '^[A-Z]$' then
      raise exception '% on this card has sets, reps, rest or weight out of range.', ex.name using errcode = 'CI001';
    end if;
    one := jsonb_build_object('exercise_id', it ->> 'exercise_id', 'sets', (it ->> 'sets')::integer, 'reps', (it ->> 'reps')::integer);
    if it ->> 'rest_seconds' is not null then one := one || jsonb_build_object('rest_seconds', (it ->> 'rest_seconds')::integer); end if;
    if it ->> 'superset_letter' is not null then one := one || jsonb_build_object('superset_letter', it ->> 'superset_letter'); end if;
    if it ->> 'weight_lb' is not null then one := one || jsonb_build_object('weight_lb', round((it ->> 'weight_lb')::numeric, 3)); end if;
    out := out || jsonb_build_array(one);
  end loop;
  select x.v ->> 'superset_letter' as letter, count(*) as members into bad
  from jsonb_array_elements(out) as x(v) where x.v ? 'superset_letter'
  group by x.v ->> 'superset_letter'
  having count(*) not between 2 and 3 or count(distinct x.v ->> 'sets') > 1
  limit 1;
  if found then
    raise exception 'Superset % must have two or three exercises with the same number of sets.', bad.letter using errcode = 'CI001';
  end if;
  return out;
end $$;

-- A day sent from the planner, which may hold cardio rows (as in 20261120000100).
create or replace function public.decide_planner_proposal(p_proposal uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  p public.proposals;
  pl jsonb;
  items jsonb;
  it jsonb;
  ex record;
  bad record;
  n integer := 0;
  v_date date;
  v_workout uuid;
  v_day uuid;
  v_name text;
  v_session uuid;
  v_plan_id uuid;
  plan_out jsonb := '[]';
  one jsonb;
  res jsonb;
  msg text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if p_proposal is null or p_accept is null then
    raise exception 'Say which card, and whether to accept it.' using errcode = '22023';
  end if;

  select * into p from public.proposals where id = p_proposal and user_id = me for update;
  if not found then
    return jsonb_build_object('ok', false, 'status', null, 'code', 'not_found',
      'message', 'This card is not in your inbox.');
  end if;
  if p.source <> 'planner' or p.kind <> 'today_change' or p.applies_to <> 'today' then
    return jsonb_build_object('ok', false, 'status', p.status, 'code', 'not_planner',
      'message', 'Only a day sent from the planner can be decided here.');
  end if;

  -- Out of date: it cannot be accepted, but it can be dismissed (design Section 5).
  if p.status = 'out_of_date' then
    if p_accept then
      return jsonb_build_object('ok', false, 'status', p.status, 'code', 'out_of_date',
        'message', 'Something this card would change was edited since it was sent. Dismiss it and send the day again.');
    end if;
    update public.proposals set status = 'rejected', decided_at = now() where id = p.id and user_id = me;
    return jsonb_build_object('ok', true, 'status', 'rejected', 'message', 'Dismissed. Nothing was changed.');
  end if;
  if p.status <> 'pending' then
    return jsonb_build_object('ok', false, 'status', p.status, 'code', 'already_decided',
      'message', case p.status when 'accepted' then 'This card was already accepted.'
                               when 'rejected' then 'This card was already dismissed.'
                               else 'This card''s day has already ended.' end);
  end if;

  -- A today card expires at the 3:00 am rollover (spec Section 10, "Proposals").
  if p.expires_at is not null and p.expires_at <= now() then
    update public.proposals set status = 'expired' where id = p.id and user_id = me;
    return jsonb_build_object('ok', false, 'status', 'expired', 'code', 'expired',
      'message', 'This card''s day ended at 3:00 am, so it has expired. Nothing was changed.');
  end if;

  if not p_accept then
    -- Dismiss is the same as declining, and changes nothing else.
    update public.proposals set status = 'rejected', decided_at = now() where id = p.id and user_id = me;
    return jsonb_build_object('ok', true, 'status', 'rejected', 'message', 'Dismissed. Nothing was changed.');
  end if;

  -- ------------------------------------------------ check the plan
  pl := p.payload;
  begin
    v_date := (pl ->> 'local_date')::date;
    v_workout := nullif(pl ->> 'workout_id', '')::uuid;
    v_day := nullif(pl ->> 'campaign_day_id', '')::uuid;
  exception when others then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid',
      'message', 'This card''s day, workout or campaign day is not readable.');
  end;
  if v_date is null or coalesce(pl ->> 'local_date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', 'This card has no day.');
  end if;
  v_name := left(btrim(coalesce(pl ->> 'workout_name', '')), 120);
  if v_workout is not null and not exists (select 1 from public.workouts w where w.id = v_workout and w.user_id = me) then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', 'This card''s workout is not in your library.');
  end if;
  if v_day is not null and not exists (select 1 from public.campaign_days d where d.id = v_day and d.user_id = me) then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', 'This card''s campaign day is not in your campaigns.');
  end if;
  items := pl -> 'plan_items';
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 40 then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', 'This card needs between 1 and 40 exercises.');
  end if;
  for it in select value from jsonb_array_elements(items) loop
    n := n + 1;
    if jsonb_typeof(it) is distinct from 'object'
       or coalesce(it ->> 'exercise_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('Exercise %s on this card is not readable.', n));
    end if;
    select e.name, e.archived_at, e.is_cardio into ex from public.exercises e where e.id = (it ->> 'exercise_id')::uuid and e.user_id = me;
    if not found then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('Exercise %s on this card is not in your library.', n));
    end if;
    if ex.archived_at is not null then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid',
        'message', format('%s is archived. Restore it in the library, or send the day without it.', ex.name));
    end if;
    -- A cardio row (stage 5B): minutes, with distance and calories if given.
    if ex.is_cardio then
      begin
        plan_out := plan_out || jsonb_build_array(app.cardio_plan_item(it, ex.name));
      exception when sqlstate 'CI001' then
        get stacked diagnostics msg = message_text;
        return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', msg);
      end;
      continue;
    end if;
    if jsonb_typeof(it -> 'sets') is distinct from 'number' or (it ->> 'sets')::numeric not in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12) then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('%s needs 1 to 12 sets.', ex.name));
    end if;
    if jsonb_typeof(it -> 'reps') is distinct from 'number' or (it ->> 'reps')::numeric <> trunc((it ->> 'reps')::numeric)
       or (it ->> 'reps')::numeric not between 1 and 50 then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('%s needs 1 to 50 reps.', ex.name));
    end if;
    if coalesce(jsonb_typeof(it -> 'rest_seconds'), 'null') <> 'null' and (
         jsonb_typeof(it -> 'rest_seconds') <> 'number' or (it ->> 'rest_seconds')::numeric <> trunc((it ->> 'rest_seconds')::numeric)
         or (it ->> 'rest_seconds')::numeric not between 0 and 600) then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('%s needs a rest of 0 to 600 seconds.', ex.name));
    end if;
    if coalesce(jsonb_typeof(it -> 'superset_letter'), 'null') <> 'null' and (
         jsonb_typeof(it -> 'superset_letter') <> 'string' or (it ->> 'superset_letter') !~ '^[A-Z]$') then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('%s has a superset letter that is not A to Z.', ex.name));
    end if;
    if coalesce(jsonb_typeof(it -> 'weight_lb'), 'null') <> 'null' and (
         jsonb_typeof(it -> 'weight_lb') <> 'number' or (it ->> 'weight_lb')::numeric not between 0 and 2000) then
      return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid', 'message', format('%s has a weight that is not readable.', ex.name));
    end if;
    -- Only the fields the phone reads (src/rules/today.ts planItems), nothing else.
    one := jsonb_build_object('exercise_id', it ->> 'exercise_id', 'sets', (it ->> 'sets')::numeric::integer, 'reps', (it ->> 'reps')::numeric::integer);
    if coalesce(jsonb_typeof(it -> 'rest_seconds'), 'null') <> 'null' then one := one || jsonb_build_object('rest_seconds', (it ->> 'rest_seconds')::numeric::integer); end if;
    if coalesce(jsonb_typeof(it -> 'superset_letter'), 'null') <> 'null' then one := one || jsonb_build_object('superset_letter', it ->> 'superset_letter'); end if;
    if coalesce(jsonb_typeof(it -> 'weight_lb'), 'null') <> 'null' then one := one || jsonb_build_object('weight_lb', round((it ->> 'weight_lb')::numeric, 3)); end if;
    plan_out := plan_out || jsonb_build_array(one);
  end loop;
  -- A superset has two or three exercises, each with the same sets (spec Section 10, "Supersets").
  select x.v ->> 'superset_letter' as letter, count(*) as members, count(distinct x.v ->> 'sets') as set_counts into bad
  from jsonb_array_elements(plan_out) as x(v)
  where x.v ? 'superset_letter'
  group by x.v ->> 'superset_letter'
  having count(*) not between 2 and 3 or count(distinct x.v ->> 'sets') > 1
  limit 1;
  if found then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid',
      'message', case when bad.members not between 2 and 3
                      then format('Superset %s must have two or three exercises.', bad.letter)
                      else format('Every exercise in superset %s must have the same number of sets.', bad.letter) end);
  end if;

  -- ------------------------------------------------ apply it
  -- A workout running now is split (spec Section 10, "Proposals"): what was
  -- logged is saved as its own ad hoc workout, ended at its last step with
  -- its clocks cut back, and the sent day starts afterwards as a new one,
  -- from the phone, using the prepared plan made below.
  select s.id into v_session from public.sessions s where s.user_id = me and s.status = 'active' for update;
  if found then
    perform app.cut_back_and_finish(v_session, 'replaced');
    -- No longer the campaign's day, so that day shows as Missed if it is not done.
    update public.sessions set source_kind = 'ad_hoc', campaign_day_id = null where id = v_session and user_id = me;
  end if;

  -- Today's prepared plan, for today only. The library and the campaign are
  -- never changed (spec Section 1, rule 3).
  insert into public.today_plans (user_id, local_date, source_kind, campaign_day_id, workout_id, plan, made_by)
  values (me, v_date, case when v_day is not null then 'campaign_day' else 'workout' end, v_day, v_workout,
          jsonb_build_object('items', plan_out, 'name', nullif(v_name, '')), 'proposal:' || p.id::text)
  returning id into v_plan_id;

  res := jsonb_build_object('today_plan_id', v_plan_id, 'replaced_session_id', v_session);
  update public.proposals set status = 'accepted', decided_at = now(), result = res where id = p.id and user_id = me;
  return jsonb_build_object('ok', true, 'status', 'accepted', 'today_plan_id', v_plan_id, 'replaced_session_id', v_session,
    'message', case when v_session is null then 'Accepted. It is today''s workout.'
                    else 'Accepted. The workout you were doing is saved, and this one is ready to start from Home.' end);
end $$;

-- A profile card, with the intake's cardio answer (as in 20261130000100).
create or replace function app.accept_profile(me uuid, pl jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  f jsonb := pl -> 'profile';
  g jsonb := pl -> 'gym';
  v_gym uuid;
  gy public.gyms;
  made boolean := false;
  touches_list boolean;
begin
  if f is null and g is null then
    raise exception 'This card has nothing to change.' using errcode = 'CI001';
  end if;
  if jsonb_typeof(f) = 'object' then
    insert into public.coach_profiles (user_id) values (me) on conflict (user_id) do nothing;
    update public.coach_profiles c set
      goals = case when f ? 'goals' then coalesce(f ->> 'goals', '') else c.goals end,
      injuries_and_limits = case when f ? 'injuries_and_limits' then coalesce(f ->> 'injuries_and_limits', '') else c.injuries_and_limits end,
      weekly_schedule = case when f ? 'weekly_schedule' then coalesce(f ->> 'weekly_schedule', '') else c.weekly_schedule end,
      notes = case when f ? 'notes' then coalesce(f ->> 'notes', '') else c.notes end,
      coach_style = case when f ? 'coach_style' then nullif(f ->> 'coach_style', '') else c.coach_style end,
      experience = case when f ? 'experience' then nullif(f ->> 'experience', '') else c.experience end,
      priorities = case when f ? 'priorities' then coalesce(nullif(f -> 'priorities', 'null'::jsonb), '[]') else c.priorities end,
      progression_pace = case when f ? 'progression_pace' then nullif(f ->> 'progression_pace', '') else c.progression_pace end,
      workout_minutes = case when f ? 'workout_minutes' then (f ->> 'workout_minutes')::integer else c.workout_minutes end,
      days_per_week = case when f ? 'days_per_week' then (f ->> 'days_per_week')::integer else c.days_per_week end,
      variety = case when f ? 'variety' then nullif(f ->> 'variety', '') else c.variety end,
      exercises_liked = case when f ? 'exercises_liked' then coalesce(f ->> 'exercises_liked', '') else c.exercises_liked end,
      exercises_to_avoid = case when f ? 'exercises_to_avoid' then coalesce(f ->> 'exercises_to_avoid', '') else c.exercises_to_avoid end,
      how_to_coach_me = case when f ? 'how_to_coach_me' then coalesce(f ->> 'how_to_coach_me', '') else c.how_to_coach_me end,
      cardio_plan = case when f ? 'cardio_plan' then nullif(f ->> 'cardio_plan', '') else c.cardio_plan end
    where c.user_id = me;
  end if;
  if jsonb_typeof(g) = 'object' then
    touches_list := g ? 'add_equipment' or g ? 'remove_equipment';
    v_gym := nullif(g ->> 'gym_id', '')::uuid;
    if v_gym is null then
      if coalesce(btrim(g ->> 'name'), '') = '' then
        raise exception 'A new gym on this card has no name.' using errcode = 'CI001';
      end if;
      insert into public.gyms (user_id, name, equipment, notes)
      values (me, left(btrim(g ->> 'name'), 80),
              case when touches_list then app.gym_equipment_after('{}'::text[], g -> 'add_equipment', g -> 'remove_equipment')
                   else '{}'::text[] end,
              coalesce(g ->> 'notes', ''))
      returning id into v_gym;
      made := true;
    else
      select * into gy from public.gyms x where x.id = v_gym and x.user_id = me for update;
      if not found then
        raise exception 'The gym this card edits is not in your gyms.' using errcode = 'CI001';
      end if;
      if gy.archived_at is not null then
        raise exception 'The gym this card edits has been removed.' using errcode = 'CI001';
      end if;
      -- Adds and removes are applied to the list as it is now, not as it was
      -- when the card was made, so an item added since is never lost. A card
      -- that does not touch the list leaves it exactly as it is.
      update public.gyms x set
        name = case when g ? 'name' then left(btrim(g ->> 'name'), 80) else x.name end,
        equipment = case when not touches_list then x.equipment
                         else app.gym_equipment_after(coalesce(x.equipment, '{}'), g -> 'add_equipment', g -> 'remove_equipment') end,
        notes = case when g ? 'notes' then coalesce(g ->> 'notes', '') else x.notes end
      where x.id = v_gym and x.user_id = me;
    end if;
    if g ? 'make_default' and (g ->> 'make_default')::boolean then
      update public.gyms set is_default = false where user_id = me and is_default and id <> v_gym;
      update public.gyms set is_default = true where id = v_gym and user_id = me and not is_default;
    elsif g ? 'make_default' then
      update public.gyms set is_default = false where id = v_gym and user_id = me and is_default;
    end if;
  end if;
  return jsonb_build_object('profile', jsonb_typeof(f) = 'object', 'gym_id', v_gym, 'gym_created', made);
end $$;

-- ---------------------------------------------------------------------------
-- 11. The planner's workout save, and the eval loader
-- ---------------------------------------------------------------------------
-- As in 20261123000100, with a cardio row's minutes, distance and calories.
create or replace function public.save_workout(p_workout uuid, p_items jsonb, p_removed uuid[], p_day_sets jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not exists (select 1 from public.workouts w where w.id = p_workout and w.user_id = me) then
    raise exception 'This workout is not in your library.' using errcode = '22023';
  end if;

  insert into public.workout_items (id, user_id, workout_id, position, exercise_id, sets, reps, rest_seconds, superset_letter,
                                    minutes, distance, distance_unit, calories)
  select i.id, me, p_workout, i.position, i.exercise_id, i.sets, i.reps, i.rest_seconds, i.superset_letter,
         i.minutes, i.distance, i.distance_unit, i.calories
  from jsonb_populate_recordset(null::public.workout_items, coalesce(p_items, '[]')) i
  on conflict (id) do update set
    position = excluded.position, exercise_id = excluded.exercise_id, sets = excluded.sets, reps = excluded.reps,
    rest_seconds = excluded.rest_seconds, superset_letter = excluded.superset_letter,
    minutes = excluded.minutes, distance = excluded.distance, distance_unit = excluded.distance_unit, calories = excluded.calories
  where public.workout_items.workout_id = excluded.workout_id;

  -- Only campaign days that use this workout (the database also checks the link).
  insert into public.campaign_day_overrides (user_id, campaign_day_id, workout_id, workout_item_id, sets)
  select me, (o ->> 'campaign_day_id')::uuid, p_workout, (o ->> 'workout_item_id')::uuid, (o ->> 'sets')::integer
  from jsonb_array_elements(coalesce(p_day_sets, '[]')) o
  on conflict (campaign_day_id, workout_item_id) do update set sets = excluded.sets;

  delete from public.workout_items where workout_id = p_workout and id = any (coalesce(p_removed, '{}'));
end $$;

-- The eval loader, with the intake's cardio answer (as in 20261125000100). Cardio records are worked out as entries are added.
create or replace function public.load_coach_eval_state(p_starter jsonb, p_state jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid;
  n integer;
  batch jsonb;
  t text;
  r jsonb;
  cols text;
  v_ex uuid;
  counts jsonb := '{}';
  allowed text[] := array['gyms', 'workouts', 'workout_items', 'campaigns', 'campaign_days',
                          'campaign_day_overrides', 'campaign_shifts', 'today_plans', 'sessions',
                          'session_blocks', 'session_exercises', 'set_logs', 'cardio_logs',
                          'proposals', 'proposal_targets', 'weekly_checkins'];
begin
  select count(*) into n from public.profiles where is_eval_account;
  if n <> 1 then
    raise exception 'No account is marked as the coach eval account (docs/SETUP.md).' using errcode = '42501';
  end if;
  select id into me from public.profiles where is_eval_account;

  -- Clear, in an order the links between records allow.
  delete from public.proposals where user_id = me;
  delete from public.weekly_checkins where user_id = me;
  delete from public.today_plans where user_id = me;
  delete from public.rest_alerts where user_id = me;
  delete from public.sessions where user_id = me;
  delete from public.cardio_logs where user_id = me;
  delete from public.campaigns where user_id = me;
  delete from public.workouts where user_id = me;
  delete from public.exercise_alternates where user_id = me;
  delete from public.exercise_display_units where user_id = me;
  delete from public.exercises where user_id = me;
  delete from public.vocabulary_terms where user_id = me and kind = 'focus';
  delete from public.vocabulary_terms where user_id = me;
  delete from public.gyms where user_id = me;
  delete from public.coach_profiles where user_id = me;

  insert into public.coach_profiles (user_id) values (me);
  perform app.seed_account(me, p_starter);

  if p_state ? 'profile' then
    update public.profiles set
      time_zone = coalesce(p_state -> 'profile' ->> 'time_zone', time_zone),
      totals_unit = coalesce(p_state -> 'profile' ->> 'totals_unit', totals_unit)
    where id = me;
  end if;

  if jsonb_typeof(p_state -> 'coach_profile') = 'object' then
    update public.coach_profiles c set
      (goals, injuries_and_limits, weekly_schedule, notes, coach_style, experience, priorities,
       progression_pace, workout_minutes, days_per_week, variety, exercises_liked, exercises_to_avoid,
       how_to_coach_me, cardio_plan) =
      (select x.goals, x.injuries_and_limits, x.weekly_schedule, x.notes, x.coach_style, x.experience,
              x.priorities, x.progression_pace, x.workout_minutes, x.days_per_week, x.variety,
              x.exercises_liked, x.exercises_to_avoid, x.how_to_coach_me, x.cardio_plan
       from jsonb_populate_record(c, p_state -> 'coach_profile') x)
    where c.user_id = me;
  end if;

  for batch in select * from jsonb_array_elements(coalesce(p_state -> 'rows', '[]')) loop
    t := batch ->> 'table';
    if t is null or not (t = any (allowed)) then
      raise exception 'The eval state names a table it may not fill: %', coalesce(t, '(none)') using errcode = '22023';
    end if;
    for r in select * from jsonb_array_elements(batch -> 'rows') loop
      if r ? 'exercise' then
        select e.id into v_ex from public.exercises e
        where e.user_id = me and e.archived_at is null and lower(e.name) = lower(r ->> 'exercise');
        if not found then
          raise exception 'The eval state names an exercise the starter library does not have: %', r ->> 'exercise'
            using errcode = '22023';
        end if;
        r := (r - 'exercise') || jsonb_build_object('exercise_id', v_ex);
      end if;
      r := r || jsonb_build_object('user_id', me);
      select string_agg(format('%I', k), ', ') into cols from jsonb_object_keys(r) k;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)',
                     t, cols, cols, t) using r;
    end loop;
    counts := counts || jsonb_build_object(t, coalesce((counts ->> t)::integer, 0) + jsonb_array_length(batch -> 'rows'));
  end loop;

  -- Records (heaviest, 6+, 10+, 20+, most reps) as the app works them out.
  for v_ex in select distinct se.exercise_id from public.session_exercises se where se.user_id = me loop
    perform app.recalc_records(v_ex);
  end loop;

  return jsonb_build_object('state', p_state ->> 'name', 'user_id', me, 'rows', counts);
end $$;

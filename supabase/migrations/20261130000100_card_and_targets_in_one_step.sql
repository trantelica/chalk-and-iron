-- Chalk and Iron, Phase 5, stage 5A: what Phase 4 left (30 November 2026).
-- Follows docs/TECHNICAL_DESIGN.md Section 3 ("How the propose tools are
-- built", "What each proposal carries, and how it is decided", "What the
-- connector may not do") and Section 12 (stage 5A).
--
-- Plain-language summary for Nate:
--   * A coach's card and the records it would change are now saved in one
--     step, so a card can never be left without them (until now they were two
--     steps, and a hiccup between them could leave a card that would not go
--     out of date when you edit what it changes). A coach's pass now adds a
--     card only through this one step; it can no longer write the card's rows
--     directly. A call repeated word for word within a minute still returns
--     the first card instead of adding a second.
--   * Accept refuses, and changes nothing, when a coach's card for a gym holds
--     an equipment item that is not text, or names an exercise or a workout
--     you have archived since the coach sent it (that card becomes out of
--     date, as when you edit what a card changes).
--   * The old way for a coach's card to replace a gym's whole equipment list
--     is removed from Accept: cards add and remove single items.
--   * No table is removed and no data you have is changed. Safe to run more
--     than once.

-- ---------------------------------------------------------------------------
-- 1. A coach's card and its targets, in one guarded step
-- ---------------------------------------------------------------------------

-- Called by the connector (src/server/connector/repeat.ts, addProposal) with
-- one card:
--   { "source": "ChatGPT", "kind": "workout", "applies_to": "library",
--     "summary_lines": ["..."], "payload": {...}, "expires_at": null,
--     "request_hash": "<64 hex>",
--     "targets": [ { "record_kind": "workouts", "record_id": "...", "version_seen": 3 } ] }
-- Adds the pending card and all its targets together, or nothing. Only a
-- coach's pass may call it, and only for its own person: every row gets the
-- signed-in person's id, and each target must be one of their own records.
-- The one-minute repeat guard: the same call (same request_hash) made in the
-- last minute returns that card, marked "repeat", and adds nothing.
create or replace function public.add_coach_proposal(p_card jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.current_uid();
  v_hash text;
  p public.proposals;
  t jsonb;
  v_id uuid;
  mine boolean;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not app.is_coach() then
    raise exception 'Only a connected coach adds a card this way.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_card) is distinct from 'object'
     or jsonb_typeof(p_card -> 'summary_lines') is distinct from 'array'
     or jsonb_typeof(p_card -> 'payload') is distinct from 'object'
     or coalesce(jsonb_typeof(p_card -> 'targets'), 'null') not in ('array', 'null') then
    raise exception 'A card needs its summary lines, its payload and a list of targets.' using errcode = '22023';
  end if;
  if p_card ->> 'source' = 'planner' then
    raise exception 'A coach cannot add a card from the planner.' using errcode = '42501';
  end if;
  v_hash := nullif(p_card ->> 'request_hash', '');
  if v_hash is not null and v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'A request fingerprint is 64 hex characters.' using errcode = '22023';
  end if;

  if v_hash is not null then
    -- Two identical calls at the same moment wait for each other, so the second sees the first.
    perform pg_advisory_xact_lock(hashtextextended(me::text || ':' || v_hash, 0));
    select * into p from public.proposals x
    where x.user_id = me and x.request_hash = v_hash and x.created_at >= now() - interval '60 seconds'
    order by x.created_at limit 1;
    if found then
      return jsonb_build_object('proposal_id', p.id, 'status', p.status, 'applies_to', p.applies_to,
                                'expires_at', p.expires_at, 'repeat', true);
    end if;
  end if;

  insert into public.proposals (user_id, source, kind, applies_to, summary_lines, payload, expires_at, request_hash)
  values (me, p_card ->> 'source', p_card ->> 'kind', p_card ->> 'applies_to',
          array(select jsonb_array_elements_text(p_card -> 'summary_lines')), p_card -> 'payload',
          (p_card ->> 'expires_at')::timestamptz, v_hash)
  returning * into p;

  for t in select value from jsonb_array_elements(coalesce(nullif(p_card -> 'targets', 'null'::jsonb), '[]')) loop
    v_id := nullif(t ->> 'record_id', '')::uuid;
    mine := case t ->> 'record_kind'
      when 'exercises' then exists (select 1 from public.exercises x where x.id = v_id and x.user_id = me)
      when 'workouts' then exists (select 1 from public.workouts x where x.id = v_id and x.user_id = me)
      when 'campaigns' then exists (select 1 from public.campaigns x where x.id = v_id and x.user_id = me)
      when 'gyms' then exists (select 1 from public.gyms x where x.id = v_id and x.user_id = me)
      when 'coach_profiles' then v_id = me
      when 'sessions' then exists (select 1 from public.sessions x where x.id = v_id and x.user_id = me)
      when 'today_plans' then exists (select 1 from public.today_plans x where x.id = v_id and x.user_id = me)
      else false end;
    if not coalesce(mine, false) then
      raise exception 'A card can only name records of its own person.' using errcode = '22023';
    end if;
    insert into public.proposal_targets (user_id, proposal_id, record_kind, record_id, version_seen)
    values (me, p.id, t ->> 'record_kind', v_id, (t ->> 'version_seen')::integer);
  end loop;

  return jsonb_build_object('proposal_id', p.id, 'status', p.status, 'applies_to', p.applies_to,
                            'expires_at', p.expires_at, 'repeat', false);
end $$;

revoke all on function public.add_coach_proposal(jsonb) from public, anon;
grant execute on function public.add_coach_proposal(jsonb) to authenticated, service_role;

-- The lock (design Section 3, "What the connector may not do"): a coach's
-- pass no longer writes a card's rows directly. Its targets are written only
-- by the step above, and a card is added directly only by the person's own
-- sign-in, from the planner (a day sent to the phone, which has no targets).
drop policy if exists add_targets_to_pending on public.proposal_targets;
revoke insert, update, delete on public.proposal_targets from authenticated;

drop policy if exists add_pending_proposal on public.proposals;
drop policy if exists planner_cards_only_from_the_person on public.proposals;
drop policy if exists add_planner_card on public.proposals;
create policy add_planner_card on public.proposals for insert to authenticated
  with check (user_id = (select app.can_write_uid()) and source = 'planner'
              and status = 'pending' and decided_at is null and result is null);

-- ---------------------------------------------------------------------------
-- 2. Accept: a gym's equipment items are text, and there is no whole list
-- ---------------------------------------------------------------------------

-- As in 20261127000100_gym_equipment_add_remove.sql, with one change: an item
-- to add or remove that is not text (a number, a list, an empty value) refuses
-- the card.
create or replace function app.gym_equipment_after(cur text[], adds jsonb, removes jsonb) returns text[]
language plpgsql immutable security invoker set search_path = '' as $$
declare
  it text;
  t text;
  k text;
  seen text[] := '{}';
  outl text[] := '{}';
  drop_keys text[] := '{}';
  res text[];
begin
  if adds is not null and jsonb_typeof(adds) <> 'array' then
    raise exception 'The equipment to add on this card is not a list.' using errcode = 'CI001';
  end if;
  if removes is not null and jsonb_typeof(removes) <> 'array' then
    raise exception 'The equipment to remove on this card is not a list.' using errcode = 'CI001';
  end if;
  -- Every item is text: a number, a list or an empty value is refused, never stored.
  if exists (select 1 from jsonb_array_elements(coalesce(adds, '[]') || coalesce(removes, '[]')) e
             where jsonb_typeof(e) <> 'string') then
    raise exception 'An equipment item on this card is not text.' using errcode = 'CI001';
  end if;
  -- Items to remove, matched ignoring capitals and extra spaces.
  for it in select jsonb_array_elements_text(coalesce(removes, '[]')) loop
    drop_keys := drop_keys || lower(btrim(regexp_replace(it, '\s+', ' ', 'g')));
  end loop;
  -- The list as it is now (tidied, repeats dropped), then the added items; a removed item goes whichever list it is in.
  for it in select unnest(coalesce(cur, '{}')) loop
    t := btrim(regexp_replace(it, '\s+', ' ', 'g'));
    k := lower(t);
    if t = '' or k = any(seen) or k = any(drop_keys) then continue; end if;
    seen := seen || k;
    outl := outl || t;
  end loop;
  for it in select jsonb_array_elements_text(coalesce(adds, '[]')) loop
    t := btrim(regexp_replace(it, '\s+', ' ', 'g'));
    if t = '' then
      raise exception 'An equipment item on this card is empty.' using errcode = 'CI001';
    end if;
    if char_length(t) > 60 then
      raise exception '"%" is longer than 60 characters.', left(t, 30) || '...' using errcode = 'CI001';
    end if;
    k := lower(t);
    if k = any(seen) or k = any(drop_keys) then continue; end if;
    seen := seen || k;
    outl := outl || t;
  end loop;
  if coalesce(array_length(outl, 1), 0) > 500 then
    raise exception 'This card would make the gym hold more than 500 items.' using errcode = 'CI001';
  end if;
  select coalesce(array_agg(x order by lower(x) collate "C", x collate "C"), '{}') into res from unnest(outl) as x;
  return res;
end $$;

-- As in 20261127000200_gym_equipment_tidy.sql, with the whole "equipment"
-- list removed (pre-release, AGENTS.md): a gym's equipment changes only by
-- add_equipment and remove_equipment, applied to the list as it is at Accept.
-- A card with neither leaves the list exactly as it is.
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
      how_to_coach_me = case when f ? 'how_to_coach_me' then coalesce(f ->> 'how_to_coach_me', '') else c.how_to_coach_me end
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
-- 3. Accept: an exercise or workout archived since the card was made
-- ---------------------------------------------------------------------------

-- As in 20261126000100_accept_and_decline.sql, with one change: a row that
-- names an exercise archived since the card was made makes the card out of
-- date, and nothing is applied. (Every row of a workout card and every
-- campaign override passes through here.)
create or replace function app.proposal_exercise_ref(me uuid, it jsonb, refs jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v uuid;
  ex record;
begin
  if nullif(it ->> 'new_exercise', '') is not null then
    v := (refs ->> (it ->> 'new_exercise'))::uuid;
    if v is null then
      raise exception 'This card names a new exercise, %, that it does not bring.', it ->> 'new_exercise' using errcode = 'CI001';
    end if;
    return v;
  end if;
  v := nullif(it ->> 'exercise_id', '')::uuid;
  select e.name, e.archived_at into ex from public.exercises e where e.id = v and e.user_id = me;
  if v is null or not found then
    raise exception 'An exercise on this card is not in your library.' using errcode = 'CI001';
  end if;
  -- The coach can only name a live exercise, so one archived now was archived since the card was made.
  if ex.archived_at is not null then
    raise exception '% was archived after your coach sent this card.', ex.name using errcode = 'CI002';
  end if;
  return v;
end $$;

-- As in 20261126000100_accept_and_decline.sql, with one change: a day put
-- onto a library workout archived since the card was made makes the card out
-- of date, and nothing is applied.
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
                                                 weight_lb, weight_entered_value, weight_entered_unit, rest_seconds)
      values (me, v_day, v_w, v_item,
              case when nullif(o ->> 'exercise_id', '') is not null or nullif(o ->> 'new_exercise', '') is not null
                   then app.proposal_exercise_ref(me, o, refs) end,
              (o ->> 'sets')::integer, (o ->> 'reps')::integer, v_lb,
              case when v_lb is not null then coalesce(round((o ->> 'weight_entered_value')::numeric, 3), v_lb) end,
              case when v_lb is not null then coalesce(o ->> 'weight_entered_unit', 'lb') end,
              (o ->> 'rest_seconds')::integer)
      on conflict (campaign_day_id, workout_item_id) do update set
        exercise_id = excluded.exercise_id, sets = excluded.sets, reps = excluded.reps, weight_lb = excluded.weight_lb,
        weight_entered_value = excluded.weight_entered_value, weight_entered_unit = excluded.weight_entered_unit,
        rest_seconds = excluded.rest_seconds;
    end loop;
  end loop;

  select * into c from public.campaigns where id = v;
  return jsonb_build_object('campaign_id', v, 'created', made, 'name', c.name, 'status', c.status,
    'new_exercise_ids', coalesce((select jsonb_agg(value) from jsonb_each(refs)), '[]'),
    'new_workout_ids', coalesce((select jsonb_agg(value) from jsonb_each(wrefs)), '[]'));
end $$;

-- ---------------------------------------------------------------------------
-- 4. Who may call what
-- ---------------------------------------------------------------------------

-- Like every other Accept helper (stage 4D), only the database's own steps call these.
revoke all on function app.gym_equipment_after(text[], jsonb, jsonb), app.accept_profile(uuid, jsonb),
  app.proposal_exercise_ref(uuid, jsonb, jsonb), app.accept_campaign(uuid, jsonb, uuid)
  from public, anon, authenticated;

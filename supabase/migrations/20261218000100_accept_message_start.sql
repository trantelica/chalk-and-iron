-- Chalk and Iron: the message after accepting a new campaign says Start
-- (18 December 2026). Nate decided on 17 Dec that "activate" becomes "Start"
-- everywhere; #132 did that in the app, and this does it for the one message
-- built inside the database.
--
-- Plain-language summary for Nate:
--   * After you accept a coach's card for a new campaign, the message now
--     reads "Accepted. <name> is ready to start from Home or the planner's
--     Active screen. Your active campaign is unchanged." It used to say
--     "<name> is a draft campaign: activate it when you are ready."
--   * Nothing else changes: the accept step is copied unchanged from
--     20261126000100_accept_and_decline.sql apart from that one sentence.
--   * No table is changed and no data is touched. Safe to run more than once.


-- Returns, for every expected outcome, an answer rather than an error:
--   { "ok": true,  "status": "accepted", "kind", "result": {...}, "message" }
--   { "ok": true,  "status": "rejected", "message" }
--   { "ok": false, "status": <the card's status, or null>, "code", "message" }
-- where code is one of:
--   not_found        not this person's card (or no such card)
--   already_decided  decided before (status says how); nothing changes
--   out_of_date      something it would change was edited since it was made;
--                    it cannot be accepted, and can still be declined
--   expired          a card for today whose day ended at 3:00 am
--   reason_too_long  a decline reason over 300 characters; nothing changes
--   invalid          the card cannot be applied as it stands; it stays pending
--   try_again        the workout changed while Accept was worked out; the app
--                    reads it again and retries
-- A day sent from the planner is decided by decide_planner_proposal, as before.
-- Raises 'not_signed_in' for a coach's pass, a deactivated account, or no sign-in.
--
-- It runs as the database (security definer), because a person has no right
-- to change a proposal directly; whose it is comes from the caller's own
-- sign-in (app.can_write_uid()), and every row it reads or writes is theirs.
create or replace function public.decide_proposal(p_proposal uuid, p_accept boolean, p_reason text default null, p_today jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  p public.proposals;
  t record;
  cur integer;
  v_reason text;
  res jsonb;
  msg text;
  st text;
  code text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if p_proposal is null or p_accept is null then
    raise exception 'Say which card, and whether to accept it.' using errcode = '22023';
  end if;
  select * into p from public.proposals where id = p_proposal and user_id = me for update;
  if not found then
    return jsonb_build_object('ok', false, 'status', null, 'code', 'not_found', 'message', 'This card is not in your inbox.');
  end if;
  if p.source = 'planner' then
    return public.decide_planner_proposal(p_proposal, p_accept);
  end if;

  -- The optional reason: one line, up to 300 characters (spec Section 4).
  if not p_accept then
    v_reason := nullif(btrim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g')), '');
    if char_length(v_reason) > 300 then
      return jsonb_build_object('ok', false, 'status', p.status, 'code', 'reason_too_long',
        'message', 'Keep the reason to one line of up to 300 characters. Nothing was changed.');
    end if;
  end if;

  if p.status = 'out_of_date' then
    if p_accept then
      return jsonb_build_object('ok', false, 'status', p.status, 'code', 'out_of_date',
        'message', 'Something this card would change was edited since the coach sent it, so it cannot be accepted. Decline it and ask your coach again.');
    end if;
    update public.proposals set status = 'rejected', decided_at = now(), decline_reason = v_reason where id = p.id and user_id = me;
    return jsonb_build_object('ok', true, 'status', 'rejected', 'message', 'Declined. Nothing was changed.');
  end if;
  if p.status <> 'pending' then
    return jsonb_build_object('ok', false, 'status', p.status, 'code', 'already_decided',
      'message', case p.status when 'accepted' then 'This card was already accepted.'
                               when 'rejected' then 'This card was already declined.'
                               else 'This card''s day has already ended.' end);
  end if;
  -- A card for today expires at the 3:00 am rollover (spec Section 10, "Proposals").
  if p.expires_at is not null and p.expires_at <= now() then
    update public.proposals set status = 'expired' where id = p.id and user_id = me;
    return jsonb_build_object('ok', false, 'status', 'expired', 'code', 'expired',
      'message', 'This card''s day ended at 3:00 am, so it has expired. Nothing was changed.');
  end if;

  if not p_accept then
    -- Decline is the same as dismissing, and changes nothing else.
    update public.proposals set status = 'rejected', decided_at = now(), decline_reason = v_reason where id = p.id and user_id = me;
    return jsonb_build_object('ok', true, 'status', 'rejected',
      'message', case when v_reason is null then 'Declined. Nothing was changed.'
                      else 'Declined. Nothing was changed. Your coach can read your reason.' end);
  end if;

  -- Every record the card would change must be as it was when the card was
  -- made (design Section 5). Editing one marks the card out of date at once;
  -- this checks again, in the same step as applying it.
  for t in select record_kind, record_id, version_seen from public.proposal_targets where proposal_id = p.id and user_id = me loop
    cur := case t.record_kind
      when 'exercises' then (select x.version from public.exercises x where x.id = t.record_id and x.user_id = me)
      when 'workouts' then (select x.version from public.workouts x where x.id = t.record_id and x.user_id = me)
      when 'campaigns' then (select x.version from public.campaigns x where x.id = t.record_id and x.user_id = me)
      when 'gyms' then (select x.version from public.gyms x where x.id = t.record_id and x.user_id = me)
      when 'coach_profiles' then (select x.version from public.coach_profiles x where x.user_id = t.record_id and x.user_id = me)
      else -1 end;
    if cur is null or (cur <> -1 and t.version_seen is not null and cur <> t.version_seen) then
      update public.proposals set status = 'out_of_date' where id = p.id and user_id = me;
      return jsonb_build_object('ok', false, 'status', 'out_of_date', 'code', 'out_of_date',
        'message', 'Something this card would change was edited since the coach sent it, so nothing was applied. Decline it and ask your coach again.');
    end if;
  end loop;

  -- All of it or none of it: anything that fails undoes everything this card did.
  begin
    -- Marked first, so the edits below do not mark this card itself out of date.
    update public.proposals set status = 'accepted', decided_at = now() where id = p.id and user_id = me;
    res := case p.kind
      when 'exercise' then app.accept_exercise(me, p.payload)
      when 'workout' then app.accept_workout(me, p.payload)
      when 'campaign' then app.accept_campaign(me, p.payload, p.id)
      when 'profile_update' then app.accept_profile(me, p.payload)
      when 'today_change' then app.accept_today(me, p, p_today)
    end;
    -- The superset checks normally wait for the end of the step; here they run
    -- now, so a card that would leave a superset uneven is refused and undone.
    set constraints all immediate;
    update public.proposals set result = res where id = p.id and user_id = me;
  exception
    when sqlstate 'CI002' then
      get stacked diagnostics msg = message_text;
      st := 'out_of_date';
    when sqlstate 'CI003' then
      get stacked diagnostics msg = message_text;
      st := 'try_again';
    when sqlstate 'CI001' or integrity_constraint_violation or data_exception or raise_exception then
      get stacked diagnostics msg = message_text, code = returned_sqlstate;
      st := 'invalid';
      if code = '23505' then
        msg := 'This card would give two live exercises the same name.';
      elsif code <> 'CI001' and code not like 'P0%' then
        msg := 'This card could not be applied as it stands (' || left(msg, 200) || ').';
      end if;
  end;
  if st = 'out_of_date' then
    update public.proposals set status = 'out_of_date' where id = p.id and user_id = me;
    return jsonb_build_object('ok', false, 'status', 'out_of_date', 'code', 'out_of_date',
      'message', msg || ' Nothing was applied. Decline it and ask your coach again.');
  elsif st = 'try_again' then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'try_again', 'message', msg || ' Try again.');
  elsif st = 'invalid' then
    return jsonb_build_object('ok', false, 'status', 'pending', 'code', 'invalid',
      'message', msg || ' Nothing was applied. You can decline it.');
  end if;

  return jsonb_build_object('ok', true, 'status', 'accepted', 'kind', p.kind, 'result', res, 'message',
    case p.kind
      when 'exercise' then case when (res ->> 'created')::boolean
        then format('Accepted. %s is in your library.', res ->> 'name')
        else format('Accepted. %s is updated in your library. Workouts already done are unchanged.', res ->> 'name') end
      when 'workout' then case when (res ->> 'created')::boolean
        then format('Accepted. %s is in your library', res ->> 'name') else format('Accepted. %s is updated', res ->> 'name') end
        || case when jsonb_array_length(res -> 'new_exercise_ids') > 0
                then format(', with %s new exercise%s', jsonb_array_length(res -> 'new_exercise_ids'),
                            case when jsonb_array_length(res -> 'new_exercise_ids') = 1 then '' else 's' end) else '' end
        || '. Workouts already done are unchanged.'
        || case when (res ->> 'days_evened')::integer > 0
                then format(' On %s campaign day%s, a superset''s sets now follow the workout.', res ->> 'days_evened',
                            case when (res ->> 'days_evened')::integer = 1 then '' else 's' end) else '' end
      when 'campaign' then case when (res ->> 'created')::boolean
        then format('Accepted. %s is ready to start from Home or the planner''s Active screen. Your active campaign is unchanged.', res ->> 'name')
        else format('Accepted. %s is updated. Workouts already done are unchanged.', res ->> 'name') end
      when 'profile_update' then 'Accepted. ' || case when (res ->> 'profile')::boolean and res ->> 'gym_id' is not null then 'Your coach profile and gym are updated.'
                                                     when res ->> 'gym_id' is not null then 'Your gym is updated.'
                                                     else 'Your coach profile is updated.' end
      when 'today_change' then case when res ->> 'mode' = 'session'
        then 'Accepted. Your workout is changed; sets already logged are unchanged. Your library and campaign are unchanged.'
        else 'Accepted. Today''s workout is changed, for today only. Your library and campaign are unchanged.' end
    end);
end $$;

-- Who may call it: unchanged (as in 20261126000100_accept_and_decline.sql).
revoke all on function public.decide_proposal(uuid, boolean, text, jsonb) from public, anon;
grant execute on function public.decide_proposal(uuid, boolean, text, jsonb) to authenticated, service_role;

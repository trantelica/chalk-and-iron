-- Chalk and Iron, Phase 5, stage 5B follow-up: a campaign day may clear a
-- cardio row's distance or calorie target (Nate, 3 December 2026).
-- Follows docs/SPEC.md Section 2 ("Other", cardio rules) and
-- docs/TECHNICAL_DESIGN.md Section 2 ("Cardio").
--
-- Plain-language summary for Nate:
--   * Before, a campaign day's change to a cardio row could set or change its
--     distance and calories but never remove one the workout set. Now it can.
--   * A day's change to a cardio row is that day's whole cardio plan: its
--     minutes (always there), and its distance and calories, where empty
--     means "none that day". A day that changes nothing about the cardio
--     keeps the workout's own plan, as before.
--   * Existing day changes are brought in line in this same step
--     (pre-release rule): one that changed only part of a cardio row is
--     filled in from its workout row, so every day plans what it planned
--     before. Nothing is deleted. Safe to run more than once.

-- 1. Bring existing day changes in line: fill each cardio change's missing
--    minutes, distance and calories from its workout row.
update public.campaign_day_overrides o set
  minutes = coalesce(o.minutes, i.minutes),
  distance = case when o.distance is not null then o.distance else i.distance end,
  distance_unit = case when o.distance is not null then o.distance_unit else i.distance_unit end,
  calories = coalesce(o.calories, i.calories)
from public.workout_items i
where i.id = o.workout_item_id
  and i.minutes is not null
  and (o.minutes is not null or o.distance is not null or o.calories is not null)
  and (o.minutes is null or (o.distance is null and i.distance is not null) or (o.calories is null and i.calories is not null));

-- 2. A day's cardio change carries its minutes; distance and calories are
--    that day's own, empty for none.
alter table public.campaign_day_overrides drop constraint if exists campaign_day_overrides_cardio_check;
alter table public.campaign_day_overrides add constraint campaign_day_overrides_cardio_check check (
  (minutes between 1 and 240) is not false
  and (distance > 0) is not false and (distance_unit in ('mi', 'km', 'm')) is not false
  and (distance is null) = (distance_unit is null)
  and (calories between 1 and 10000) is not false
  -- A distance or calories for the day comes with that day's minutes.
  and (minutes is not null or (distance is null and calories is null))
  and ((minutes is null and distance is null and calories is null)
       or (sets is null and reps is null and weight_lb is null and rest_seconds is null)));

comment on column public.campaign_day_overrides.minutes is
  'A cardio row''s plan for the day (stage 5B; Nate, 3 Dec 2026): set, the day plans these minutes with this row''s distance and calories, empty meaning none that day. Empty: the workout''s own cardio plan.';

-- Chalk and Iron: "Selectorized Machine" becomes "Pin Machine" (12 December 2026).
-- Nate's feedback of 12 Dec: the long name was cut off on the phone.
--
-- Plain-language summary for Nate:
--   * In every account, the equipment value "selectorized machine" becomes
--     "pin machine", and every exercise named "Selectorized Machine …" becomes
--     "Pin Machine …". Workouts, plans and history keep pointing at the same
--     exercises, so nothing else moves.
--   * Swap choices and gym equipment lists that say "Selectorized …" are
--     renamed the same way.
--   * An exercise is left alone if the account already has a live exercise
--     with the new name.
--   * Safe to run more than once: a second run finds nothing to rename.

create or replace function pg_temp.pin(t text) returns text
language sql immutable as $$
  select replace(replace(replace(replace(replace(t,
    'Selectorized Machine', 'Pin Machine'),
    'Selectorized machine', 'Pin machine'),
    'selectorized machine', 'pin machine'),
    'Selectorized ', 'Pin machine '),
    'selectorized ', 'pin machine ')
$$;

-- 1. The equipment value (its exercises follow it, since they point at it).
update public.vocabulary_terms v
set name = 'pin machine'
where v.kind = 'equipment' and lower(v.name) = 'selectorized machine'
  and not exists (select 1 from public.vocabulary_terms o
                  where o.user_id = v.user_id and o.kind = 'equipment' and lower(o.name) = 'pin machine');

-- 2. Exercise names.
update public.exercises e
set name = pg_temp.pin(e.name)
where e.name ilike 'selectorized machine %'
  and not exists (select 1 from public.exercises o
                  where o.user_id = e.user_id and o.archived_at is null and o.id <> e.id
                    and lower(o.name) = lower(pg_temp.pin(e.name)));

-- 3. Swap choices, which keep the name they were given.
update public.exercise_alternates a
set name = pg_temp.pin(a.name)
where a.name ilike '%selectorized%';

-- 4. Gym equipment lists: each item renamed, order kept, no repeats.
update public.gyms g
set equipment = (
  select coalesce(array_agg(x.item order by x.first), '{}')
  from (select pg_temp.pin(i) as item, min(n) as first
        from unnest(g.equipment) with ordinality as u(i, n)
        group by pg_temp.pin(i)) x
)
where exists (select 1 from unnest(g.equipment) i where i ilike '%selectorized%');

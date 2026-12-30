-- Chalk and Iron: Ask for a demo (29 December 2026).
-- Follows docs/FORM_DEMOS.md Section 5 and docs/TECHNICAL_DESIGN.md Section 19
-- (Nate, 28 and 29 Dec).
--
-- Plain-language summary for Nate:
--   * A new table, demo_requests, holds each request for a form demo: who asked,
--     the exercise, its muscle group and equipment, and what you decided.
--   * A person asks through one guarded step, request_demo, for one of their
--     own exercises, once for each exercise. A coach's sign-in cannot.
--   * An admin reads the requests, with each person's name and email, through
--     admin_demo_requests, and decides through admin_decide_demo. Nobody else can.
--   * When someone asks, each admin's phone that allows notifications gets one.
--     Your own requests do not notify you.
--   * It only adds. No row that exists today changes, and the app that is live
--     when this runs works as before.
--   * Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. The requests
-- ---------------------------------------------------------------------------
-- The name, muscle group and equipment are kept as they were when the person
-- asked, so a later rename does not change what they asked for.
create table if not exists public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null,
  name text not null check (length(name) between 1 and 120),
  muscle text not null default '',
  equipment text not null default '',
  added_by text not null check (added_by in ('starter', 'planner', 'swap', 'proposal')),
  status text not null default 'waiting' check (status in ('waiting', 'making', 'declined')),
  reason text check (length(reason) between 1 and 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (user_id, exercise_id),
  foreign key (exercise_id, user_id) references public.exercises (id, user_id) on delete cascade
);

revoke all on public.demo_requests from public, anon, authenticated;
alter table public.demo_requests enable row level security;
drop policy if exists own_rows_read on public.demo_requests;
-- Each person reads their own (it is in their export). A coach pass reads nothing here.
create policy own_rows_read on public.demo_requests for select to authenticated
  using (user_id = (select app.can_write_uid()));
grant select on public.demo_requests to authenticated;
grant all on public.demo_requests to service_role;

-- ---------------------------------------------------------------------------
-- 2. A third kind of notification, for the admin
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('coach_card', 'reminder', 'demo_request'));

-- ---------------------------------------------------------------------------
-- 3. Asking
-- ---------------------------------------------------------------------------
-- Asking again for the same exercise changes nothing and answers with the
-- request already there. If the exercise has been renamed since, it is a new
-- request, because it may now be another lift.
create or replace function public.request_demo(p_exercise uuid) returns public.demo_requests
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.can_write_uid();
  ex public.exercises;
  r public.demo_requests;
begin
  if me is null then
    raise exception 'Only you can ask for a demo, signed in to the app.' using errcode = '42501';
  end if;
  select * into ex from public.exercises where id = p_exercise and user_id = me;
  if not found then
    raise exception 'This exercise is not in your account yet. Wait until it is saved, then ask again.' using errcode = 'P0002';
  end if;
  if ex.is_cardio then
    raise exception 'Cardio has no form demos.' using errcode = '22023';
  end if;

  delete from public.demo_requests d
  where d.user_id = me and d.exercise_id = ex.id and lower(btrim(d.name)) <> lower(btrim(ex.name));
  insert into public.demo_requests (user_id, exercise_id, name, muscle, equipment, added_by)
  values (me, ex.id, ex.name,
    coalesce((select v.name from public.vocabulary_terms v where v.id = ex.muscle_group_id and v.user_id = me), ''),
    coalesce((select v.name from public.vocabulary_terms v where v.id = ex.equipment_id and v.user_id = me), ''),
    ex.created_via)
  on conflict (user_id, exercise_id) do nothing
  returning * into r;
  if r.id is null then
    select * into r from public.demo_requests where user_id = me and exercise_id = ex.id;
    return r;
  end if;

  insert into public.notifications (user_id, kind, ref)
  select p.id, 'demo_request', r.id::text from public.profiles p
  where p.is_admin and p.id <> me and p.account_status = 'active' and p.delete_requested_at is null
    and exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
  on conflict (user_id, kind, ref) do nothing;
  return r;
end $$;

-- ---------------------------------------------------------------------------
-- 4. The admin's cards
-- ---------------------------------------------------------------------------
create or replace function public.admin_demo_requests()
returns table (id uuid, name text, muscle text, equipment text, added_by text, status text,
               created_at timestamptz, asked_by text, email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return query
    select d.id, d.name, d.muscle, d.equipment, d.added_by, d.status, d.created_at, p.display_name, p.email
    from public.demo_requests d join public.profiles p on p.id = d.user_id
    where d.status <> 'declined'
    order by d.created_at desc, d.id;
end $$;

-- Decides every request on one card at once. 'waiting' puts a card back.
create or replace function public.admin_decide_demo(p_requests uuid[], p_status text, p_reason text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
  why text := nullif(btrim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g')), '');
begin
  perform app.require_admin();
  if p_status is null or p_status not in ('waiting', 'making', 'declined') then
    raise exception 'A request is waiting, being made or declined.' using errcode = '22023';
  end if;
  if length(why) > 300 then
    raise exception 'Keep the reason to 300 characters or fewer.' using errcode = '22023';
  end if;
  update public.demo_requests set
    status = p_status,
    reason = case when p_status = 'declined' then why end,
    decided_at = case when p_status = 'waiting' then null else now() end
  where id = any (p_requests);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.request_demo(uuid), public.admin_demo_requests(), public.admin_decide_demo(uuid[], text, text) from public, anon;
grant execute on function public.request_demo(uuid), public.admin_demo_requests(), public.admin_decide_demo(uuid[], text, text) to authenticated, service_role;

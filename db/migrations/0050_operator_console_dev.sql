-- Patron's console, part two (5 December 2026). Not applied by the build. Test on the preview
-- database first.
--
-- 1. operator_platform_overview: the numbers for the console's home page (restaurants by plan and
--    status, money, guests, real visits, messages, automatic messages, things waiting).
-- 2. operator_restaurant_health: one row per restaurant with what the console needs to spot one
--    that is struggling (visits now and before, guests, campaigns, automatic messages, credit,
--    billing, the owner's last sign in). The flags themselves are worked out in the app
--    (src/lib/ops-health.ts) so they are easy to read and test.
-- 3. operator_restaurant_activity: what one restaurant has been doing (weekly visits, campaigns
--    with outcomes, automatic messages, the activity log, the owner's last sign in).
-- 4. Support access: Patron's team can work inside a restaurant's account for up to 4 hours, as a
--    manager of that restaurant, then goes back to being an operator. Every start and end is in
--    the restaurant's own activity log, so the owner can see it.
--
-- Visits always mean real visits: valid stamps with reason 'visit', never bonus stamps.
-- None of these return guest names or phone numbers.
--
-- SECURITY:
-- - Every function is security definer with a locked search path, revoked from public and granted
--   to app_user. The read functions and start_support call assert_operator (0036), remember the
--   caller's app.is_operator and put it back before returning.
-- - start_support only works for an operator, and only changes that operator's own row.
-- - end_support only ever puts back a row that a support session changed, so a real manager can
--   never use it to become an operator.

-- ------------------------------------------------------------------ support sessions
create table if not exists support_session (
  id               uuid primary key default gen_random_uuid(),
  operator_user_id text not null,
  restaurant_id    uuid not null references restaurant(id) on delete cascade,
  reason           text not null check (length(trim(reason)) between 3 and 300),
  started_at       timestamptz not null default now(),
  ends_at          timestamptz not null,
  ended_at         timestamptz
);
create unique index if not exists support_session_one_open
  on support_session (operator_user_id) where ended_at is null;
alter table support_session enable row level security;
alter table support_session force row level security;
drop policy if exists support_session_operator on support_session;
create policy support_session_operator on support_session for select using (app_is_operator());

create or replace function start_support(p_operator_id text, p_restaurant uuid, p_reason text)
returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  until timestamptz := now() + interval '4 hours';
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);
  if length(trim(coalesce(p_reason, ''))) not between 3 and 300 then
    raise exception 'bad_reason';
  end if;
  if not exists (select 1 from restaurant where id = p_restaurant) then
    raise exception 'restaurant_not_found';
  end if;
  insert into support_session (operator_user_id, restaurant_id, reason, ends_at)
  values (p_operator_id, p_restaurant, trim(p_reason), until);
  update app_user set role = 'manager', restaurant_id = p_restaurant, updated_at = now()
  where user_id = p_operator_id;
  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
  values ('operator', p_operator_id, p_restaurant, 'support_started', 'restaurant', p_restaurant::text,
    jsonb_build_object('reason', trim(p_reason), 'until', until));
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return until;
end;
$$;
revoke all on function start_support(text, uuid, text) from public;
grant execute on function start_support(text, uuid, text) to app_user;

-- Ends the open support session for this login, if there is one. Returns true when it ended one.
create or replace function end_support(p_user_id text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  open_session support_session%rowtype;
begin
  perform set_config('app.is_operator', 'true', true);
  select * into open_session from support_session
  where operator_user_id = p_user_id and ended_at is null
  for update;
  if not found then
    perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
    return false;
  end if;
  update support_session set ended_at = now() where id = open_session.id;
  update app_user set role = 'operator', restaurant_id = null, updated_at = now()
  where user_id = p_user_id and role = 'manager' and restaurant_id = open_session.restaurant_id;
  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
  values ('operator', p_user_id, open_session.restaurant_id, 'support_ended', 'restaurant',
    open_session.restaurant_id::text,
    jsonb_build_object('timed_out', now() >= open_session.ends_at));
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return true;
end;
$$;
revoke all on function end_support(text) from public;
grant execute on function end_support(text) to app_user;

-- The open support session for this login: restaurant name and end time, or no row.
create or replace function my_support_session(p_user_id text)
returns table (restaurant_id uuid, restaurant_name text, ends_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
begin
  perform set_config('app.is_operator', 'true', true);
  return query
    select s.restaurant_id, r.name, s.ends_at
    from support_session s join restaurant r on r.id = s.restaurant_id
    where s.operator_user_id = p_user_id and s.ended_at is null
    limit 1;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
end;
$$;
revoke all on function my_support_session(text) from public;
grant execute on function my_support_session(text) to app_user;

-- ------------------------------------------------------------------ platform overview
create or replace function operator_platform_overview(p_operator_id text, p_now timestamptz)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  result jsonb;
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);
  select jsonb_build_object(
    'restaurants_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (
        select status::text, count(*)::int as n from restaurant group by status) x),
    'active_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}'::jsonb) from (
        select plan::text, count(*)::int as n from restaurant where status = 'active' group by plan) x),
    'paying_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}'::jsonb) from (
        select r.plan::text, count(*)::int as n from restaurant r
        where r.status = 'active' and (
          r.plan in ('partner', 'custom')
          or exists (select 1 from subscription s where s.restaurant_id = r.id and s.state = 'active')
        )
        group by r.plan) x),
    'new_restaurants_30', (select count(*)::int from restaurant where created_at >= p_now - interval '30 days'),
    'received_30_cents', (select coalesce(sum(amount_cents), 0)::bigint from payment
        where status in ('paid', 'confirmed') and coalesce(confirmed_at, created_at) >= p_now - interval '30 days'),
    'received_prev_30_cents', (select coalesce(sum(amount_cents), 0)::bigint from payment
        where status in ('paid', 'confirmed')
          and coalesce(confirmed_at, created_at) >= p_now - interval '60 days'
          and coalesce(confirmed_at, created_at) < p_now - interval '30 days'),
    'past_due', (select count(*)::int from subscription where state = 'past_due'),
    'pending_topups', (select count(*)::int from payment where kind = 'topup' and status = 'pending'),
    'open_invoices', (select count(*)::int from invoice where status = 'open'),
    'open_invoices_cents', (select coalesce(sum(amount_cents), 0)::bigint from invoice where status = 'open'),
    'guests', (select count(*)::int from membership),
    'new_guests_30', (select count(*)::int from membership where joined_at >= p_now - interval '30 days'),
    'new_guests_prev_30', (select count(*)::int from membership
        where joined_at >= p_now - interval '60 days' and joined_at < p_now - interval '30 days'),
    'visits_30', (select count(*)::int from stamp_event
        where status = 'valid' and reason = 'visit' and created_at >= p_now - interval '30 days'),
    'visits_prev_30', (select count(*)::int from stamp_event
        where status = 'valid' and reason = 'visit'
          and created_at >= p_now - interval '60 days' and created_at < p_now - interval '30 days'),
    'rewards_redeemed_30', (select count(*)::int from reward
        where status = 'redeemed' and redeemed_at >= p_now - interval '30 days'),
    'campaigns_sent_30', (select count(*)::int from campaign
        where sent_at >= p_now - interval '30 days' and audience->>'auto_id' is null),
    'auto_running', (select count(*)::int from auto_message where enabled),
    'messages_30', (select coalesce(jsonb_object_agg(channel || ':' || status, n), '{}'::jsonb) from (
        select channel::text, status::text, count(*)::int as n from message
        where queued_at >= p_now - interval '30 days' group by 1, 2) x),
    'sms_parts_30', (select coalesce(sum(segments), 0)::int from message
        where channel = 'sms' and status in ('sent', 'delivered') and queued_at >= p_now - interval '30 days'),
    'sms_charged_30_cents', (select coalesce(sum(cost_cents), 0)::bigint from message
        where channel = 'sms' and status in ('sent', 'delivered') and queued_at >= p_now - interval '30 days'),
    'failed_7', (select count(*)::int from message where status = 'failed' and queued_at >= p_now - interval '7 days'),
    'attempted_7', (select count(*)::int from message
        where status in ('sent', 'delivered', 'failed') and queued_at >= p_now - interval '7 days'),
    'awaiting_approval', (select count(*)::int from campaign where status = 'pending_approval'),
    'open_support', (select count(*)::int from support_session where ended_at is null)
  ) into result;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return result;
end;
$$;
revoke all on function operator_platform_overview(text, timestamptz) from public;
grant execute on function operator_platform_overview(text, timestamptz) to app_user;

-- ------------------------------------------------------------------ health per restaurant
create or replace function operator_restaurant_health(p_operator_id text, p_now timestamptz)
returns table (
  id uuid, name text, slug text, status text, plan text, created_at timestamptz,
  guests integer, new_guests_30 integer, visits_30 integer, visits_prev_30 integer,
  last_visit_at timestamptz, campaigns_30 integer, auto_running integer, sms_automations integer,
  credit_cents bigint, subscription_state text, billing_paused boolean,
  owner_email text, owner_last_sign_in timestamptz, last_activity_at timestamptz
)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);
  return query
    select r.id, r.name, r.slug, r.status::text, r.plan::text, r.created_at,
      (select count(*)::int from membership m where m.restaurant_id = r.id),
      (select count(*)::int from membership m where m.restaurant_id = r.id and m.joined_at >= p_now - interval '30 days'),
      (select count(*)::int from stamp_event s where s.restaurant_id = r.id and s.status = 'valid'
         and s.reason = 'visit' and s.created_at >= p_now - interval '30 days'),
      (select count(*)::int from stamp_event s where s.restaurant_id = r.id and s.status = 'valid'
         and s.reason = 'visit' and s.created_at >= p_now - interval '60 days' and s.created_at < p_now - interval '30 days'),
      (select max(s.created_at) from stamp_event s where s.restaurant_id = r.id and s.status = 'valid' and s.reason = 'visit'),
      (select count(*)::int from campaign c where c.restaurant_id = r.id and c.sent_at >= p_now - interval '30 days'
         and c.audience->>'auto_id' is null),
      (select count(*)::int from auto_message a where a.restaurant_id = r.id and a.enabled),
      (select count(*)::int from auto_message a where a.restaurant_id = r.id and a.enabled and a.channel in ('sms', 'both')),
      coalesce((select sum(cl.amount_cents) from credit_ledger cl where cl.restaurant_id = r.id), 0)::bigint,
      (select sb.state::text from subscription sb where sb.restaurant_id = r.id),
      billing_paused(r.id),
      (select u.email from app_user u where u.restaurant_id = r.id and u.role = 'owner' order by u.created_at limit 1),
      (select max(se."createdAt") from session se
         join app_user u on u.user_id = se."userId"
         where u.restaurant_id = r.id and u.role in ('owner', 'manager')
           and not exists (select 1 from support_session ss where ss.operator_user_id = u.user_id and ss.ended_at is null)),
      (select max(a.created_at) from audit_event a where a.restaurant_id = r.id and a.actor_type in ('owner', 'staff')
         and not exists (select 1 from support_session ss where ss.operator_user_id = a.actor_id
           and ss.restaurant_id = r.id and a.created_at between ss.started_at and coalesce(ss.ended_at, ss.ends_at)))
    from restaurant r
    order by r.name, r.id;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
end;
$$;
revoke all on function operator_restaurant_health(text, timestamptz) from public;
grant execute on function operator_restaurant_health(text, timestamptz) to app_user;

-- ------------------------------------------------------------------ one restaurant's activity
create or replace function operator_restaurant_activity(p_operator_id text, p_restaurant uuid, p_now timestamptz)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  result jsonb;
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);
  if not exists (select 1 from restaurant where id = p_restaurant) then
    raise exception 'restaurant_not_found';
  end if;
  select jsonb_build_object(
    'weekly_visits', (select jsonb_agg(jsonb_build_object('week_start', to_char(w.week_start, 'YYYY-MM-DD'), 'visits', w.visits) order by w.week_start)
      from (
        select gs::date as week_start,
          (select count(*)::int from stamp_event s where s.restaurant_id = p_restaurant and s.status = 'valid'
             and s.reason = 'visit' and s.created_at >= gs and s.created_at < gs + interval '7 days') as visits
        from generate_series(p_now - interval '84 days', p_now - interval '7 days', interval '7 days') gs
      ) w),
    'campaigns', (select coalesce(jsonb_agg(c order by c.when_at desc), '[]'::jsonb) from (
        select ca.id, ca.name, ca.status::text as status, ca.channel::text as channel,
          coalesce(ca.sent_at, ca.scheduled_at, ca.created_at) as when_at,
          (ca.audience->>'auto_id') is not null as automatic,
          (select count(distinct m.membership_id)::int from message m where m.campaign_id = ca.id and m.status in ('sent', 'delivered')) as reached,
          (select count(distinct m.membership_id)::int from message m
             where m.campaign_id = ca.id and m.status in ('sent', 'delivered')
               and exists (select 1 from stamp_event st where st.membership_id = m.membership_id and st.status = 'valid'
                 and st.reason = 'visit' and st.created_at > coalesce(m.sent_at, ca.sent_at)
                 and st.created_at <= coalesce(m.sent_at, ca.sent_at) + interval '7 days')) as came_back,
          ca.actual_cost_cents
        from campaign ca where ca.restaurant_id = p_restaurant
        order by coalesce(ca.sent_at, ca.scheduled_at, ca.created_at) desc limit 15
      ) c),
    'auto_messages', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'kind', a.kind, 'enabled', a.enabled, 'channel', a.channel) order by a.created_at), '[]'::jsonb)
      from auto_message a where a.restaurant_id = p_restaurant),
    'specials_active', (select count(*)::int from special sp where sp.restaurant_id = p_restaurant and sp.active),
    'menu_items', (select count(*)::int from menu_item mi where mi.restaurant_id = p_restaurant),
    'staff', (select count(*)::int from staff_member st where st.restaurant_id = p_restaurant and st.active),
    'rewards_redeemed_30', (select count(*)::int from reward rw where rw.restaurant_id = p_restaurant
      and rw.status = 'redeemed' and rw.redeemed_at >= p_now - interval '30 days'),
    'sign_ins', (select coalesce(jsonb_agg(x order by x.last_sign_in desc nulls last), '[]'::jsonb) from (
        select u.email, u.role::text as role,
          (select max(se."createdAt") from session se where se."userId" = u.user_id) as last_sign_in
        from app_user u where u.restaurant_id = p_restaurant and u.role in ('owner', 'manager')
          and not exists (select 1 from support_session ss where ss.operator_user_id = u.user_id and ss.ended_at is null)
      ) x),
    'activity', (select coalesce(jsonb_agg(a order by a.created_at desc), '[]'::jsonb) from (
        select ae.action,
          case when ae.actor_type <> 'operator' and exists (
            select 1 from support_session ss
            where ss.operator_user_id = ae.actor_id and ss.restaurant_id = p_restaurant
              and ae.created_at between ss.started_at and coalesce(ss.ended_at, ss.ends_at)
          ) then 'support' else ae.actor_type end as actor_type,
          ae.created_at, ae.meta
        from audit_event ae where ae.restaurant_id = p_restaurant
        order by ae.created_at desc limit 60
      ) a)
  ) into result;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return result;
end;
$$;
revoke all on function operator_restaurant_activity(text, uuid, timestamptz) from public;
grant execute on function operator_restaurant_activity(text, uuid, timestamptz) to app_user;

-- ------------------------------------------------------------------ campaigns made during support
-- A campaign that Patron's team made while working in a restaurant's account waits for the owner's
-- OK (the app sets it to pending_approval). Patron cannot approve its own work from the console:
-- the console can only withdraw it. Rejecting a campaign now also gives back the credit it held.

create or replace function campaign_made_by_support(p_campaign uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from campaign c join support_session s
      on s.operator_user_id = c.created_by and s.restaurant_id = c.restaurant_id
    where c.id = p_campaign
      and c.created_at >= s.started_at
      and c.created_at <= coalesce(s.ended_at, s.ends_at)
  );
$$;
revoke all on function campaign_made_by_support(uuid) from public;
grant execute on function campaign_made_by_support(uuid) to app_user;

create or replace function operator_list_pending_campaigns(p_operator_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  result jsonb;
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);
  select coalesce(jsonb_agg(row_to_json(x) order by x.created_at desc), '[]'::jsonb) into result
  from (
    select c.id, c.restaurant_id, r.name as restaurant_name, c.name, c.message_body,
      c.code, c.est_recipients, c.est_cost_cents, c.created_at,
      campaign_made_by_support(c.id) as by_support
    from campaign c join restaurant r on r.id = c.restaurant_id
    where c.status = 'pending_approval'
  ) x;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return result;
end;
$$;
revoke all on function operator_list_pending_campaigns(text) from public;
grant execute on function operator_list_pending_campaigns(text) to app_user;

create or replace function operator_decide_campaign(
  p_operator_id text, p_campaign_id uuid, p_decision text, p_reason text
) returns campaign_status
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c            campaign%rowtype;
  clean_reason text := btrim(coalesce(p_reason, ''));
  new_status   campaign_status;
  held         integer;
  prior_operator text := current_setting('app.is_operator', true);
begin
  perform set_config('app.is_operator', 'true', true);
  perform assert_operator(p_operator_id);

  if p_decision not in ('approve', 'reject') then
    raise exception 'bad_decision';
  end if;
  if p_decision = 'reject' and (char_length(clean_reason) < 3 or char_length(clean_reason) > 200) then
    raise exception 'bad_reason';
  end if;

  select * into c from campaign where id = p_campaign_id for update;
  if not found then
    raise exception 'campaign_not_found';
  end if;
  if c.status <> 'pending_approval' then
    raise exception 'not_pending';
  end if;

  if p_decision = 'approve' then
    if campaign_made_by_support(p_campaign_id) then
      raise exception 'owner_must_approve';
    end if;
    new_status := 'scheduled';
    update campaign set status = new_status, approved_by = p_operator_id, approved_at = now()
      where id = p_campaign_id;
  else
    new_status := 'cancelled';
    update campaign set status = new_status where id = p_campaign_id;
    select coalesce(-sum(amount_cents), 0)::integer into held
    from credit_ledger where campaign_id = p_campaign_id and entry_type = 'reserve';
    if held > 0
       and not exists (select 1 from credit_ledger where reference = 'release:' || p_campaign_id::text) then
      insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
      values (c.restaurant_id, 'release', held, 'release:' || p_campaign_id::text, p_campaign_id,
        p_operator_id, 'Campaign rejected before sending');
    end if;
  end if;

  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
    values ('operator', p_operator_id, c.restaurant_id,
            case when p_decision = 'approve' then 'campaign_approved' else 'campaign_rejected' end,
            'campaign', p_campaign_id::text,
            jsonb_build_object('reason', nullif(clean_reason, '')));

  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return new_status;
end;
$$;
revoke all on function operator_decide_campaign(text, uuid, text, text) from public;
grant execute on function operator_decide_campaign(text, uuid, text, text) to app_user;

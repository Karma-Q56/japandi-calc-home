-- Automatic messages: "We miss you", birthdays and "almost at your reward". The website promises
-- them ("They send themselves"). Not applied by the build. Test on the preview database first.
--
-- How it works:
-- - The owner switches each one on once and picks push, SMS or both, and the wording. Saved in
--   auto_message through save_auto_message (owner or manager of that restaurant only).
-- - Every morning the nightly job (08:00 SAST) calls run_auto_messages. For each switched-on message
--   it makes one campaign for that day (code like MY261204), scheduled for 10:00 SAST, with the
--   credit held like any campaign. The normal sender queues, sends and settles it, so consent,
--   message choices, quiet hours, the weekly cap and the credit ledger all apply unchanged.
-- - Who gets it (campaign_audience_ids, three new types):
--   auto_miss_you: last visit at least N days ago (14 to 90), at most once per 60 days.
--   auto_birthday: birthday today (Johannesburg), at most once a year.
--   auto_almost_reward: 1 to 3 stamps from the reward, at most once between two visits.
-- - Only on Growth and Done for you (any plan but starter). Starter can save the wording, not switch on.
-- - No guests, no campaign. Not enough credit for the texts: "Both" goes out as push only, and
--   "SMS" is skipped for that day with a note in the activity log.
--
-- SECURITY:
-- - auto_message has forced row security: a restaurant reads only its own rows, an operator all.
--   The app role can only read it; writes go through save_auto_message.
-- - save_auto_message and run_auto_messages are security definer with a locked search path,
--   revoked from public and granted to app_user. run_auto_messages refuses non-operators.

create table if not exists auto_message (
  restaurant_id uuid not null references restaurant(id) on delete cascade,
  kind          text not null check (kind in ('miss_you', 'birthday', 'almost_reward')),
  enabled       boolean not null default false,
  channel       text not null default 'push' check (channel in ('sms', 'push', 'both')),
  body          text not null check (length(body) between 1 and 600),
  days          integer not null default 30 check (days between 14 and 90),
  remaining     integer not null default 1 check (remaining between 1 and 3),
  est_segments  integer not null default 1 check (est_segments between 1 and 10),
  updated_at    timestamptz not null default now(),
  updated_by    text,
  primary key (restaurant_id, kind)
);

alter table auto_message enable row level security;
alter table auto_message force row level security;
drop policy if exists auto_message_read on auto_message;
create policy auto_message_read on auto_message for select
  using (restaurant_id = app_restaurant() or app_is_operator());
grant select on auto_message to app_user;

create or replace function save_auto_message(
  p_restaurant uuid,
  p_user text,
  p_kind text,
  p_enabled boolean,
  p_channel text,
  p_body text,
  p_days integer,
  p_remaining integer,
  p_est_segments integer
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  caller_role text;
  caller_restaurant uuid;
begin
  select role, restaurant_id into caller_role, caller_restaurant
  from app_user where user_id = p_user;
  if caller_role not in ('owner', 'manager') or caller_restaurant is distinct from p_restaurant then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_kind not in ('miss_you', 'birthday', 'almost_reward') or p_channel not in ('sms', 'push', 'both') then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  if length(coalesce(trim(p_body), '')) not between 1 and 600 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if p_days not between 14 and 90 or p_remaining not between 1 and 3 or p_est_segments not between 1 and 10 then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  -- Automatic messages come with Growth and Done for you. Saving the wording while off is fine.
  if p_enabled and (select plan from restaurant where id = p_restaurant) = 'starter' then
    raise exception 'plan_required' using errcode = 'P0001';
  end if;
  insert into auto_message (restaurant_id, kind, enabled, channel, body, days, remaining, est_segments, updated_at, updated_by)
  values (p_restaurant, p_kind, p_enabled, p_channel, trim(p_body), p_days, p_remaining, p_est_segments, now(), p_user)
  on conflict (restaurant_id, kind) do update
    set enabled = excluded.enabled, channel = excluded.channel, body = excluded.body, days = excluded.days,
        remaining = excluded.remaining, est_segments = excluded.est_segments,
        updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
  values ('owner', p_user, p_restaurant, 'auto_message_saved', 'auto_message', p_kind,
    jsonb_build_object('enabled', p_enabled, 'channel', p_channel));
end;
$$;

revoke all on function save_auto_message(uuid, text, text, boolean, text, text, integer, integer, integer) from public;
grant execute on function save_auto_message(uuid, text, text, boolean, text, text, integer, integer, integer) to app_user;

-- campaign_audience_ids: copied from 0043_message_choices_dev.sql, with the three automatic types added.
create or replace function campaign_audience_ids(
  p_restaurant uuid, p_audience jsonb, p_now timestamptz, p_channel text
) returns table (membership_id uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.id
  from membership m
  join restaurant r on r.id = m.restaurant_id
  join customer c on c.id = m.customer_id
  where m.restaurant_id = p_restaurant
    and c.erased_at is null
    and (
      case p_channel
        when 'push' then m.marketing_push = 'opted_in'
          and exists (
            select 1 from push_subscription s
            where s.customer_id = m.customer_id and s.disabled_at is null
          )
        else m.marketing_sms = 'opted_in'
      end
    )
    and message_allowed(m.id, p_audience->>'topic', case p_channel when 'push' then 'push' else 'sms' end)
    and (
      case p_audience->>'type'
        when 'everyone' then true
        when 'new' then m.joined_at >= p_now - make_interval(days => coalesce((p_audience->>'days')::int, 7))
        when 'lapsed30' then coalesce(m.last_visit_at, m.joined_at) <= p_now - make_interval(days => coalesce((p_audience->>'days')::int, 30))
        when 'close_to_reward' then r.stamps_required - m.stamps_current <= coalesce((p_audience->>'remaining')::int, 1)
          and m.stamps_current < r.stamps_required
        when 'weekday' then exists (
          select 1 from stamp_event se
          where se.membership_id = m.id
            and se.status = 'valid'
            and extract(dow from se.created_at at time zone 'Africa/Johannesburg') = (p_audience->>'weekday')::int
        )
        when 'birthday_month' then c.birthday is not null
          and extract(month from c.birthday) = coalesce((p_audience->>'month')::int, extract(month from (p_now at time zone 'Africa/Johannesburg'))::int)
        when 'saved_list' then exists (
          select 1 from saved_list sl
          where sl.id = (p_audience->>'listId')::uuid
            and sl.restaurant_id = p_restaurant
            and sl.membership_ids ? m.id::text
        )
        -- Automatic messages (0046). Each guest gets each one at most once per window, counting
        -- only messages from other days, so a campaign never blocks its own push or SMS.
        when 'auto_miss_you' then m.last_visit_at is not null
          and m.last_visit_at <= p_now - make_interval(days => coalesce((p_audience->>'days')::int, 30))
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'type' = 'auto_miss_you'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= p_now - interval '60 days'
          )
        when 'auto_birthday' then c.birthday is not null
          and to_char(c.birthday, 'MM-DD') = to_char(p_now at time zone 'Africa/Johannesburg', 'MM-DD')
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'type' = 'auto_birthday'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= p_now - interval '300 days'
          )
        when 'auto_almost_reward' then m.stamps_current > 0
          and m.stamps_current < r.stamps_required
          and r.stamps_required - m.stamps_current <= coalesce((p_audience->>'remaining')::int, 1)
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'type' = 'auto_almost_reward'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= coalesce(m.last_visit_at, m.joined_at)
          )
        else false
      end
    )
    and (
      select count(*) from message x
      where x.membership_id = m.id
        and x.channel = (case p_channel when 'push' then 'push' else 'sms' end)::message_channel
        and x.status in ('sent', 'delivered')
        and coalesce(x.last_attempt_at, x.queued_at) >= p_now - interval '7 days'
    ) < r.member_weekly_cap
$$;

revoke all on function campaign_audience_ids(uuid, jsonb, timestamptz, text) from public;

create or replace function run_auto_messages(p_now timestamptz)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  today date := (p_now at time zone 'Africa/Johannesburg')::date;
  send_at timestamptz := ((p_now at time zone 'Africa/Johannesburg')::date + time '10:00') at time zone 'Africa/Johannesburg';
  a record;
  audience jsonb;
  channel text;
  sms_n integer;
  push_n integer;
  recipients integer;
  cost integer;
  balance integer;
  prefix text;
  title text;
  new_id uuid;
  made integer := 0;
begin
  if not app_is_operator() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('run_auto_messages'));
  -- After 20:00 the day's messages are not made any more; the next run makes the next day's.
  if extract(hour from (p_now at time zone 'Africa/Johannesburg')) >= 20 then
    return 0;
  end if;
  if send_at < p_now then
    send_at := p_now;
  end if;

  for a in
    select am.*, r.name as restaurant_name
    from auto_message am
    join restaurant r on r.id = am.restaurant_id
    where am.enabled and r.status = 'active' and not billing_paused(r.id) and r.plan <> 'starter'
    order by am.restaurant_id, am.kind
  loop
    prefix := case a.kind when 'miss_you' then 'MY' when 'birthday' then 'BD' else 'AR' end;
    title := case a.kind when 'miss_you' then 'We miss you' when 'birthday' then 'Happy birthday'
             else 'Almost at your reward' end;
    audience := jsonb_build_object(
      'type', 'auto_' || a.kind,
      'day', to_char(today, 'YYYY-MM-DD'),
      'days', a.days,
      'remaining', a.remaining,
      'topic', case a.kind when 'miss_you' then 'promotions' else 'rewards' end
    );
    if exists (select 1 from campaign where restaurant_id = a.restaurant_id and code = prefix || to_char(today, 'YYMMDD')) then
      continue;
    end if;

    perform 1 from restaurant where id = a.restaurant_id for update;
    channel := a.channel;
    select count(*)::integer into sms_n from campaign_audience_ids(a.restaurant_id, audience, p_now, 'sms');
    select count(*)::integer into push_n from campaign_audience_ids(a.restaurant_id, audience, p_now, 'push');
    select coalesce(sum(amount_cents), 0)::integer into balance from credit_ledger where restaurant_id = a.restaurant_id;
    cost := case when channel = 'push' then 0 else sms_n * a.est_segments * 45 end;

    if cost > balance then
      if channel = 'both' then
        channel := 'push';
        cost := 0;
      else
        insert into audit_event (actor_type, restaurant_id, action, object_type, object_id, meta)
        values ('system', a.restaurant_id, 'auto_message_skipped', 'auto_message', a.kind,
          jsonb_build_object('reason', 'not_enough_credit', 'day', to_char(today, 'YYYY-MM-DD'), 'guests', sms_n));
        continue;
      end if;
    end if;

    if channel = 'sms' then
      recipients := sms_n;
    elsif channel = 'push' then
      recipients := push_n;
    else
      select count(*)::integer into recipients from (
        select x.membership_id from campaign_audience_ids(a.restaurant_id, audience, p_now, 'sms') x
        union
        select y.membership_id from campaign_audience_ids(a.restaurant_id, audience, p_now, 'push') y
      ) u;
    end if;
    if recipients = 0 then
      continue;
    end if;

    new_id := gen_random_uuid();
    insert into campaign (id, restaurant_id, name, message_body, channel, audience, code,
      status, scheduled_at, est_recipients, est_segments, est_cost_cents, created_by)
    values (new_id, a.restaurant_id, title || ' (automatic)', a.body, channel::campaign_channel, audience,
      prefix || to_char(today, 'YYMMDD'), 'scheduled', send_at, recipients, a.est_segments, cost, 'system');
    if cost > 0 then
      insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
      values (a.restaurant_id, 'reserve', -cost, 'reserve:' || new_id, new_id, 'system',
        'Credit held for an automatic message');
    end if;
    made := made + 1;
  end loop;
  return made;
end;
$$;

revoke all on function run_auto_messages(timestamptz) from public;
grant execute on function run_auto_messages(timestamptz) to app_user;

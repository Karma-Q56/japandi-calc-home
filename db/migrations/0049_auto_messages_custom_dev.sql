-- Automatic messages, part two (5 December 2026). Not applied by the build. Test on the preview
-- database first. Builds on 0046.
--
-- - Each restaurant keeps a list of its own automatic messages instead of one per kind: its own name
--   and wording, several of the same kind (say We miss you at 21 days and again at 60), or one written
--   from scratch with any trigger.
-- - Two new triggers: welcome (some days after joining, once) and reward_waiting (a reward not used
--   for some days, once per reward).
-- - Each guest's waiting period is counted per automatic message (audience 'auto_id'), not per kind.
-- - How many can run at once depends on the plan (plan_limit.max_auto_messages): Starter 0,
--   Growth 3, Done for you 10, custom 10. Checked when switching one on, and again every morning,
--   so after a move down only the oldest ones that fit keep running.
--
-- SECURITY:
-- - save_auto_message (new arguments) and delete_auto_message check the caller is the owner or a
--   manager of that restaurant. All functions are security definer with a locked search path and
--   revoked from public; campaign_audience_ids stays callable only from other functions.

alter table plan_limit add column if not exists max_auto_messages integer not null default 0
  check (max_auto_messages between 0 and 50);
update plan_limit set max_auto_messages = case plan::text
  when 'starter' then 0 when 'managed' then 3 else 10 end;

alter table auto_message add column if not exists id uuid not null default gen_random_uuid();
alter table auto_message add column if not exists name text;
alter table auto_message add column if not exists created_at timestamptz not null default now();
update auto_message set name = case kind
  when 'miss_you' then 'We miss you' when 'birthday' then 'Happy birthday' else 'Almost at your reward' end
where name is null;
alter table auto_message alter column name set not null;
alter table auto_message drop constraint if exists auto_message_name_check;
alter table auto_message add constraint auto_message_name_check check (length(trim(name)) between 1 and 60);
alter table auto_message drop constraint if exists auto_message_pkey;
alter table auto_message add constraint auto_message_pkey primary key (id);
create index if not exists auto_message_restaurant_idx on auto_message (restaurant_id, created_at);
alter table auto_message drop constraint if exists auto_message_kind_check;
alter table auto_message add constraint auto_message_kind_check
  check (kind in ('miss_you', 'birthday', 'almost_reward', 'welcome', 'reward_waiting'));
alter table auto_message drop constraint if exists auto_message_days_check;
alter table auto_message add constraint auto_message_days_check check (days between 1 and 90);

drop function if exists save_auto_message(uuid, text, text, boolean, text, text, integer, integer, integer);

create or replace function save_auto_message(
  p_restaurant uuid,
  p_user text,
  p_id uuid,
  p_name text,
  p_kind text,
  p_enabled boolean,
  p_channel text,
  p_body text,
  p_days integer,
  p_remaining integer,
  p_est_segments integer
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  caller_role text;
  caller_restaurant uuid;
  allowed integer;
  running integer;
  saved_id uuid;
begin
  select role, restaurant_id into caller_role, caller_restaurant from app_user where user_id = p_user;
  if caller_role not in ('owner', 'manager') or caller_restaurant is distinct from p_restaurant then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_kind not in ('miss_you', 'birthday', 'almost_reward', 'welcome', 'reward_waiting')
     or p_channel not in ('sms', 'push', 'both') then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  if length(coalesce(trim(p_body), '')) not between 1 and 600 or length(coalesce(trim(p_name), '')) not between 1 and 60 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if p_remaining not between 1 and 3 or p_est_segments not between 1 and 10
     or (p_kind = 'miss_you' and p_days not between 14 and 90)
     or (p_kind = 'welcome' and p_days not between 1 and 30)
     or (p_kind = 'reward_waiting' and p_days not between 1 and 60) then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;

  perform 1 from restaurant where id = p_restaurant for update;
  if p_id is not null and not exists (select 1 from auto_message where id = p_id and restaurant_id = p_restaurant) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_enabled then
    select coalesce(pl.max_auto_messages, 0) into allowed
    from restaurant r left join plan_limit pl on pl.plan = r.plan where r.id = p_restaurant;
    select count(*)::integer into running from auto_message
    where restaurant_id = p_restaurant and enabled and id is distinct from p_id;
    if coalesce(allowed, 0) = 0 then
      raise exception 'plan_required' using errcode = 'P0001';
    end if;
    if running >= allowed then
      raise exception 'auto_limit' using errcode = 'P0001';
    end if;
  end if;

  if p_id is null then
    insert into auto_message (restaurant_id, name, kind, enabled, channel, body, days, remaining, est_segments, updated_at, updated_by)
    values (p_restaurant, trim(p_name), p_kind, p_enabled, p_channel, trim(p_body), p_days, p_remaining, p_est_segments, now(), p_user)
    returning id into saved_id;
  else
    update auto_message
      set name = trim(p_name), kind = p_kind, enabled = p_enabled, channel = p_channel, body = trim(p_body),
          days = p_days, remaining = p_remaining, est_segments = p_est_segments, updated_at = now(), updated_by = p_user
    where id = p_id and restaurant_id = p_restaurant
    returning id into saved_id;
  end if;
  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
  values ('owner', p_user, p_restaurant, 'auto_message_saved', 'auto_message', saved_id::text,
    jsonb_build_object('kind', p_kind, 'enabled', p_enabled, 'channel', p_channel));
  return saved_id;
end;
$$;

revoke all on function save_auto_message(uuid, text, uuid, text, text, boolean, text, text, integer, integer, integer) from public;
grant execute on function save_auto_message(uuid, text, uuid, text, text, boolean, text, text, integer, integer, integer) to app_user;

create or replace function delete_auto_message(p_restaurant uuid, p_user text, p_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  caller_role text;
  caller_restaurant uuid;
begin
  select role, restaurant_id into caller_role, caller_restaurant from app_user where user_id = p_user;
  if caller_role not in ('owner', 'manager') or caller_restaurant is distinct from p_restaurant then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from auto_message where id = p_id and restaurant_id = p_restaurant;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
  values ('owner', p_user, p_restaurant, 'auto_message_deleted', 'auto_message', p_id::text, '{}'::jsonb);
end;
$$;

revoke all on function delete_auto_message(uuid, text, uuid) from public;
grant execute on function delete_auto_message(uuid, text, uuid) to app_user;

-- campaign_audience_ids: copied from 0046, waiting periods per automatic message, two new types.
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
            where x.membership_id = m.id and xc.audience->>'auto_id' = p_audience->>'auto_id'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= p_now - interval '60 days'
          )
        when 'auto_birthday' then c.birthday is not null
          and to_char(c.birthday, 'MM-DD') = to_char(p_now at time zone 'Africa/Johannesburg', 'MM-DD')
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'auto_id' = p_audience->>'auto_id'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= p_now - interval '300 days'
          )
        when 'auto_almost_reward' then m.stamps_current > 0
          and m.stamps_current < r.stamps_required
          and r.stamps_required - m.stamps_current <= coalesce((p_audience->>'remaining')::int, 1)
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'auto_id' = p_audience->>'auto_id'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
              and x.queued_at >= coalesce(m.last_visit_at, m.joined_at)
          )
        when 'auto_welcome' then m.joined_at <= p_now - make_interval(days => coalesce((p_audience->>'days')::int, 3))
          and m.joined_at > p_now - make_interval(days => coalesce((p_audience->>'days')::int, 3) + 14)
          and not exists (
            select 1 from message x join campaign xc on xc.id = x.campaign_id
            where x.membership_id = m.id and xc.audience->>'auto_id' = p_audience->>'auto_id'
              and xc.audience->>'day' is distinct from p_audience->>'day'
              and x.status not in ('failed', 'skipped')
          )
        when 'auto_reward_waiting' then exists (
            select 1 from reward w
            where w.membership_id = m.id and w.status = 'available'
              and (w.expires_at is null or w.expires_at > p_now)
              and w.earned_at <= p_now - make_interval(days => coalesce((p_audience->>'days')::int, 7))
              and not exists (
                select 1 from message x join campaign xc on xc.id = x.campaign_id
                where x.membership_id = m.id and xc.audience->>'auto_id' = p_audience->>'auto_id'
                  and xc.audience->>'day' is distinct from p_audience->>'day'
                  and x.status not in ('failed', 'skipped')
                  and x.queued_at >= w.earned_at
              )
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

-- run_auto_messages: copied from 0046, one campaign per automatic message within the plan limit.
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
    select * from (
      select am.*, r.name as restaurant_name,
             row_number() over (partition by am.restaurant_id order by am.created_at, am.id) as rank_in_restaurant,
             coalesce(pl.max_auto_messages, 0) as allowed
      from auto_message am
      join restaurant r on r.id = am.restaurant_id
      left join plan_limit pl on pl.plan = r.plan
      where am.enabled and r.status = 'active' and not billing_paused(r.id)
    ) ranked
    where rank_in_restaurant <= allowed
    order by restaurant_id, created_at
  loop
    -- A code per automatic message per day: A, five characters of its id, then the date.
    prefix := 'A' || upper(substr(replace(a.id::text, '-', ''), 1, 5));
    title := a.name;
    audience := jsonb_build_object(
      'type', 'auto_' || a.kind,
      'auto_id', a.id,
      'day', to_char(today, 'YYYY-MM-DD'),
      'days', a.days,
      'remaining', a.remaining,
      'topic', case a.kind when 'miss_you' then 'promotions' when 'welcome' then 'promotions' else 'rewards' end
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
        values ('system', a.restaurant_id, 'auto_message_skipped', 'auto_message', a.id::text,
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

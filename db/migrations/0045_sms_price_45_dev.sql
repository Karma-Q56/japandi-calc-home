-- The price of one text part is 45 cents (R0.45), the price on the website. It was 35 cents in the
-- database. Not applied by the build. Test on the preview database first.
--
-- Changes only the number in three functions, copied from their latest versions:
-- - create_campaign (0038): the credit held when a campaign is created.
-- - finish_message_send (0033): the cost of a sent text when BulkSMS does not report one.
-- - settle_campaign (0033): the cost used when a text has no recorded cost.
-- Everything else in these functions is unchanged, including security definer, the locked
-- search path, and the grants (repeated below).

-- create_campaign: copied from 0038_subscriptions_dev.sql, 35 changed to 45.
create or replace function create_campaign(
  p_restaurant uuid,
  p_user text,
  p_name text,
  p_body text,
  p_audience jsonb,
  p_code text,
  p_scheduled_at timestamptz,
  p_est_segments integer,
  p_channel text default 'sms'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  caller_role text;
  caller_restaurant uuid;
  balance integer;
  recipients integer;
  sms_recipients integer;
  cost integer;
  local_time timestamp;
  new_id uuid := gen_random_uuid();
begin
  select role, restaurant_id into caller_role, caller_restaurant
  from app_user where user_id = p_user;
  if caller_role not in ('owner', 'manager') or caller_restaurant is distinct from p_restaurant then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if billing_paused(p_restaurant) then
    raise exception 'billing_paused' using errcode = 'P0001';
  end if;
  if p_channel not in ('sms', 'push', 'both') then
    raise exception 'invalid_channel' using errcode = '22023';
  end if;
  if length(coalesce(p_name, '')) = 0 or length(p_body) not between 1 and 600 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;
  if p_code !~ '^[A-Z0-9]{3,12}$' then
    raise exception 'invalid_code' using errcode = '22023';
  end if;
  if p_scheduled_at is not null and p_scheduled_at < now() - interval '1 minute' then
    raise exception 'time_in_past' using errcode = '22023';
  end if;
  if p_est_segments not between 1 and 10 then
    raise exception 'invalid_segments' using errcode = '22023';
  end if;

  -- Quiet hours (20:00 to 08:00 SAST): move the send to the next 08:00 SAST.
  if p_scheduled_at is not null then
    local_time := p_scheduled_at at time zone 'Africa/Johannesburg';
    if extract(hour from local_time) >= 20 or extract(hour from local_time) < 8 then
      if extract(hour from local_time) >= 20 then
        local_time := date_trunc('day', local_time) + interval '1 day' + interval '8 hours';
      else
        local_time := date_trunc('day', local_time) + interval '8 hours';
      end if;
      p_scheduled_at := local_time at time zone 'Africa/Johannesburg';
    end if;
  end if;

  -- Lock the restaurant row so two creates cannot both spend the same credit.
  perform 1 from restaurant where id = p_restaurant for update;
  -- The server counts recipients and prices the campaign. The browser never sets the cost.
  select count(*)::integer into sms_recipients
  from campaign_audience_ids(p_restaurant, p_audience, now(), 'sms');
  if p_channel = 'sms' then
    recipients := sms_recipients;
    cost := sms_recipients * p_est_segments * 45;
  elsif p_channel = 'push' then
    select count(*)::integer into recipients
    from campaign_audience_ids(p_restaurant, p_audience, now(), 'push');
    cost := 0;
  else
    select count(*)::integer into recipients from (
      select a.membership_id from campaign_audience_ids(p_restaurant, p_audience, now(), 'sms') a
      union
      select b.membership_id from campaign_audience_ids(p_restaurant, p_audience, now(), 'push') b
    ) u;
    cost := sms_recipients * p_est_segments * 45;
  end if;
  select coalesce(sum(amount_cents), 0)::integer into balance
  from credit_ledger where restaurant_id = p_restaurant;
  if balance < cost then
    raise exception 'not_enough_credit' using errcode = 'P0001';
  end if;

  insert into campaign (id, restaurant_id, name, message_body, channel, audience, code,
    status, scheduled_at, est_recipients, est_segments, est_cost_cents, created_by)
  values (new_id, p_restaurant, p_name, p_body, p_channel::campaign_channel, p_audience, p_code,
    'scheduled', p_scheduled_at, recipients, p_est_segments, cost, p_user);

  if cost > 0 then
    insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
    values (p_restaurant, 'reserve', -cost, 'reserve:' || new_id, new_id, p_user,
      'Credit held for a campaign');
  end if;
  return new_id;
end;
$$;

revoke all on function create_campaign(uuid, text, text, text, jsonb, text, timestamptz, integer, text) from public;
grant execute on function create_campaign(uuid, text, text, text, jsonb, text, timestamptz, integer, text) to app_user;

-- finish_message_send: copied from 0033_sending_finish_dev.sql, 35 changed to 45.
create or replace function finish_message_send(
  p_id uuid, p_provider_message_id text, p_cost_cents integer, p_segments integer
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  held record;
begin
  if not app_is_operator() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('bulksms:' || p_provider_message_id));
  update message set
    provider = 'bulksms',
    provider_message_id = p_provider_message_id,
    segments = coalesce(p_segments, segments, 1),
    cost_cents = coalesce(p_cost_cents, coalesce(p_segments, segments, 1) * 45),
    sent_at = coalesce(sent_at, now()),
    status = case when status in ('queued', 'sending') then 'sent'::message_status else status end
  where id = p_id;
  -- Apply any report that got here first, oldest first.
  for held in
    select * from pending_receipt
    where provider = 'bulksms' and provider_message_id = p_provider_message_id
    order by received_at, id
  loop
    perform record_delivery(held.provider, held.provider_message_id, held.status, held.error_code, null, null);
  end loop;
  delete from pending_receipt where provider = 'bulksms' and provider_message_id = p_provider_message_id;
end;
$$;

revoke all on function finish_message_send(uuid, text, integer, integer) from public;
grant execute on function finish_message_send(uuid, text, integer, integer) to app_user;

-- settle_campaign: copied from 0033_sending_finish_dev.sql, 35 changed to 45.
create or replace function settle_campaign(p_campaign uuid)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  camp campaign%rowtype;
  reserved integer;
  actual integer;
  delivered integer;
  charge integer;
begin
  if not app_is_operator() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into camp from campaign where id = p_campaign for update;
  if not found then
    return 'missing';
  end if;
  if camp.status <> 'sending' then
    return camp.status::text;
  end if;
  if exists (select 1 from message where campaign_id = p_campaign and status in ('queued', 'sending')) then
    return 'pending';
  end if;
  select coalesce(-sum(amount_cents), 0)::integer into reserved
  from credit_ledger where campaign_id = p_campaign and entry_type = 'reserve';
  select coalesce(sum(case when channel = 'push' then 0 else coalesce(cost_cents, coalesce(segments, 1) * 45) end)
                    filter (where status in ('sent', 'delivered')), 0)::integer,
         (count(*) filter (where status in ('sent', 'delivered')))::integer
    into actual, delivered
  from message where campaign_id = p_campaign;
  charge := least(actual, reserved);
  if charge > 0 then
    insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
    values (camp.restaurant_id, 'charge', -charge, 'charge:' || p_campaign, p_campaign, 'system',
      'SMS cost for a campaign')
    on conflict (reference) do nothing;
  end if;
  if reserved > 0 then
    insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
    values (camp.restaurant_id, 'release', reserved, 'release:' || p_campaign, p_campaign, 'system',
      'Credit held for a campaign given back')
    on conflict (reference) do nothing;
  end if;
  update campaign set
    actual_cost_cents = charge,
    status = case when delivered > 0 then 'sent'::campaign_status else 'failed'::campaign_status end,
    sent_at = coalesce(sent_at, now())
  where id = p_campaign;
  return case when delivered > 0 then 'sent' else 'failed' end;
end;
$$;

revoke all on function settle_campaign(uuid) from public;
grant execute on function settle_campaign(uuid) to app_user;

-- Guests choose, for each restaurant they joined, which kinds of messages they get on which channel.
-- Example: specials by email but not by SMS, challenges by push and SMS but not by email.
-- Not applied by the build. Test on the preview database first.
--
-- How it works:
-- - Everything is allowed until the guest unticks it, so only the "no" answers are stored here.
-- - This sits on top of the channel consent on membership (marketing_sms, marketing_push). A guest who
--   withdrew SMS consent, or replied STOP, gets no SMS of any kind, whatever this table says.
-- - Each campaign says what kind of message it is in audience.topic (specials, promotions, challenges,
--   rewards, news). Old campaigns without a topic count as promotions.
-- - Email is stored for later. Patron does not send email campaigns yet.
--
-- SECURITY:
-- - Row security is forced. A guest reads and writes only rows for their own memberships. Operators can
--   read and write for support. Restaurants cannot read a guest's choices; their recipient counts go
--   through the existing security definer functions, which apply the choices.
-- - message_allowed is a helper for other functions only. It is not granted to app_user.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'message_topic') then
    create type message_topic as enum ('specials', 'promotions', 'challenges', 'rewards', 'news');
  end if;
end;
$$;

create table if not exists message_choice (
  membership_id uuid not null references membership(id) on delete cascade,
  topic         message_topic not null,
  channel       text not null check (channel in ('sms', 'push', 'email')),
  allowed       boolean not null,
  updated_at    timestamptz not null default now(),
  primary key (membership_id, topic, channel)
);

alter table message_choice enable row level security;
alter table message_choice force row level security;

drop policy if exists message_choice_guest_own on message_choice;
create policy message_choice_guest_own on message_choice
  using (
    app_is_operator()
    or exists (
      select 1 from membership m
      where m.id = message_choice.membership_id and m.customer_id = app_customer()
    )
  )
  with check (
    app_is_operator()
    or exists (
      select 1 from membership m
      where m.id = message_choice.membership_id and m.customer_id = app_customer()
    )
  );

grant select, insert, update, delete on message_choice to app_user;

-- A campaign's topic, when it has one, must be one of the five kinds.
alter table campaign drop constraint if exists campaign_topic_valid;
alter table campaign add constraint campaign_topic_valid check (
  (audience->>'topic') is null
  or (audience->>'topic') in ('specials', 'promotions', 'challenges', 'rewards', 'news')
);

-- Helper: may this guest get this kind of message on this channel? Yes unless they said no.
create or replace function message_allowed(p_membership uuid, p_topic text, p_channel text)
returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
    select mc.allowed
    from message_choice mc
    where mc.membership_id = p_membership
      and mc.topic::text = coalesce(nullif(p_topic, ''), 'promotions')
      and mc.channel = p_channel
  ), true)
$$;

revoke all on function message_allowed(uuid, text, text) from public;

-- Who a campaign reaches on one channel (from 0033), now also skipping guests who said no to this
-- kind of message on this channel. Everything else is unchanged.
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

-- Text a guest instead when a "Both" push failed for good (from 0033), now only when the guest still
-- allows this kind of message by SMS.
create or replace function queue_sms_fallback(p_message uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  msg message%rowtype;
  camp campaign%rowtype;
begin
  select * into msg from message where id = p_message;
  if not found or msg.channel <> 'push' then
    return;
  end if;
  select * into camp from campaign where id = msg.campaign_id;
  if camp.channel <> 'both' or camp.status <> 'sending' then
    return;
  end if;
  insert into message (campaign_id, restaurant_id, membership_id, channel, status, segments, queued_at)
  select camp.id, camp.restaurant_id, m.id, 'sms', 'queued', coalesce(camp.est_segments, 1), now()
  from membership m
  join restaurant r on r.id = m.restaurant_id
  join customer c on c.id = m.customer_id
  where m.id = msg.membership_id
    and m.marketing_sms = 'opted_in'
    and c.erased_at is null
    and message_allowed(m.id, camp.audience->>'topic', 'sms')
    and (
      select count(*) from message x
      where x.membership_id = m.id
        and x.channel = 'sms'
        and x.status in ('queued', 'sending', 'sent', 'delivered')
        and coalesce(x.last_attempt_at, x.queued_at) >= now() - interval '7 days'
    ) < r.member_weekly_cap
  on conflict (campaign_id, membership_id, channel) do nothing;
end;
$$;

revoke all on function queue_sms_fallback(uuid) from public;

-- A guest turns SMS or push on or off for one place they joined, from their own screen.
-- Only the guest's own membership (app_customer()), and every change is kept in consent_event with the
-- exact words the guest saw. Turning push on here only records the yes; the device still has to allow
-- notifications (push_subscription).
create or replace function set_my_marketing(
  p_membership uuid,
  p_purpose text,
  p_on boolean,
  p_wording_version text,
  p_wording_text text
) returns marketing_status
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  owner_customer uuid;
  next_status marketing_status;
begin
  if p_purpose not in ('marketing_sms', 'marketing_push') then
    raise exception 'invalid_purpose' using errcode = '22023';
  end if;
  if coalesce(length(p_wording_text), 0) = 0 or length(p_wording_text) > 1000
     or coalesce(length(p_wording_version), 0) = 0 or length(p_wording_version) > 40 then
    raise exception 'invalid_wording' using errcode = '22023';
  end if;
  select m.customer_id into owner_customer from membership m where m.id = p_membership;
  if owner_customer is null or app_customer() is distinct from owner_customer then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  next_status := case when p_on then 'opted_in' else 'opted_out' end;
  if p_purpose = 'marketing_sms' then
    update membership set marketing_sms = next_status where id = p_membership;
  else
    update membership set marketing_push = next_status where id = p_membership;
  end if;
  insert into consent_event (membership_id, purpose, action, wording_version, wording_text, source)
  values (
    p_membership,
    p_purpose::consent_purpose,
    (case when p_on then 'granted' else 'withdrawn' end)::consent_action,
    p_wording_version,
    p_wording_text,
    'card_settings'
  );
  return next_status;
end;
$$;

revoke all on function set_my_marketing(uuid, text, boolean, text, text) from public;
grant execute on function set_my_marketing(uuid, text, boolean, text, text) to app_user;

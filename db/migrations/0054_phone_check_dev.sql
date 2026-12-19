-- Guests confirm their mobile number with a code by SMS, and the welcome treat waits for it
-- (19 December 2026). Not applied by the build. Test on the preview database first.
--
-- Why: guests can type a fake number to get a treat, and then the restaurant has nobody to
-- message. The welcome treat (a free drink or starter the owner names) is the reason to give a
-- real number: it only lands on the card once the number is confirmed.
--
-- reTable pays for the code text on every plan (Karma's decision, 19 Dec). It never comes out of
-- the restaurant's SMS credit. Every code sent is written to phone_check_send so the cost can be
-- counted.
--
-- 1. customer.phone_checked_at: when the guest confirmed their number. Once per login, for every
--    restaurant they join.
-- 2. restaurant.welcome_treat: the treat a new guest gets once their number is confirmed (empty
--    means none). The owner sets it on the Loyalty page.
-- 3. phone_check_code: the one open code per guest, stored as a hash made by the server. Ten
--    minutes to use it, three tries, then a new code is needed.
-- 4. phone_check_send: every code sent (who, when), for reTable's own cost count.
-- 5. welcome_treat_given: one treat per number per restaurant, kept by a hash of the number, so
--    deleting a login and joining again does not give a second treat.
-- 6. reward source 'welcome'.
--
-- Limits on sending: one code a minute, five a day per guest.
--
-- SECURITY:
-- - start_phone_check and confirm_phone_check are security definer with a locked search path,
--   revoked from public, granted to app_user. The caller must be that guest:
--   app_customer() must match p_customer.
-- - give_welcome_treat is security definer, revoked from public, granted to app_user. The caller
--   must be the guest who owns the card, or the operator context the join runs in. It only gives
--   a treat when the number is confirmed, the restaurant has a treat, and that number has not had
--   one there before, so calling it again does nothing.
-- - The new tables are under row security with no policies for app_user: only the functions
--   above touch them. Operators can read the send log.

alter table customer add column if not exists phone_checked_at timestamptz;

alter table restaurant add column if not exists welcome_treat text;
alter table restaurant drop constraint if exists restaurant_welcome_treat_check;
alter table restaurant add constraint restaurant_welcome_treat_check
  check (welcome_treat is null or length(btrim(welcome_treat)) between 2 and 60);

alter table reward drop constraint if exists reward_source_check;
alter table reward add constraint reward_source_check check (
  source in ('stamp_card', 'challenge', 'referral', 'spin', 'birthday', 'tier', 'mystery', 'special', 'welcome')
);

create table if not exists phone_check_code (
  customer_id uuid primary key references customer(id) on delete cascade,
  code_hash   text not null check (length(code_hash) between 32 and 128),
  phone_e164  text not null,
  sent_at     timestamptz not null default now(),
  expires_at  timestamptz not null,
  tries       smallint not null default 0 check (tries between 0 and 3)
);
alter table phone_check_code enable row level security;

create table if not exists phone_check_send (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid references customer(id) on delete set null,
  sent_at     timestamptz not null default now()
);
create index if not exists phone_check_send_customer on phone_check_send (customer_id, sent_at);
alter table phone_check_send enable row level security;
drop policy if exists phone_check_send_operator on phone_check_send;
create policy phone_check_send_operator on phone_check_send for select using (app_is_operator());
grant select on phone_check_send to app_user;

create table if not exists welcome_treat_given (
  restaurant_id uuid not null references restaurant(id) on delete cascade,
  phone_key     text not null,
  given_at      timestamptz not null default now(),
  primary key (restaurant_id, phone_key)
);
alter table welcome_treat_given enable row level security;

-- ---------------------------------------------------------------- give_welcome_treat
create or replace function give_welcome_treat(p_membership uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m record;
  key text;
begin
  select ms.id, ms.restaurant_id, ms.customer_id, c.phone_e164, c.phone_checked_at, c.erased_at,
         r.welcome_treat
    into m
    from membership ms
    join customer c on c.id = ms.customer_id
    join restaurant r on r.id = ms.restaurant_id
   where ms.id = p_membership;
  if not found then
    return false;
  end if;
  if not app_is_operator() and app_customer() is distinct from m.customer_id then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if m.phone_checked_at is null or m.erased_at is not null
     or m.welcome_treat is null or length(btrim(m.welcome_treat)) < 2 then
    return false;
  end if;
  key := md5('welcome:' || m.phone_e164);
  insert into welcome_treat_given (restaurant_id, phone_key) values (m.restaurant_id, key)
    on conflict do nothing;
  if not found then
    return false;
  end if;
  perform grant_reward(m.restaurant_id, m.id, 'free_item', btrim(m.welcome_treat), null, null,
                       'welcome', null, 30::smallint);
  return true;
end;
$$;

revoke all on function give_welcome_treat(uuid) from public;
grant execute on function give_welcome_treat(uuid) to app_user;

-- ---------------------------------------------------------------- start_phone_check
-- Returns 'send' with the number to text, or why not: 'already', 'wait', 'too_many'.
create or replace function start_phone_check(p_customer uuid, p_code_hash text)
returns table (out_result text, out_phone text)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c record;
  open_code record;
  sent_today integer;
begin
  if app_customer() is distinct from p_customer then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_code_hash is null or length(p_code_hash) < 32 then
    raise exception 'invalid_code' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('phone-check:' || p_customer::text));
  select id, phone_e164, phone_checked_at into c
    from customer where id = p_customer and erased_at is null;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if c.phone_checked_at is not null then
    return query select 'already'::text, null::text;
    return;
  end if;
  select sent_at into open_code from phone_check_code where customer_id = p_customer;
  if found and open_code.sent_at > now() - interval '1 minute' then
    return query select 'wait'::text, null::text;
    return;
  end if;
  select count(*)::int into sent_today from phone_check_send
   where customer_id = p_customer and sent_at > now() - interval '1 day';
  if sent_today >= 5 then
    return query select 'too_many'::text, null::text;
    return;
  end if;
  insert into phone_check_code (customer_id, code_hash, phone_e164, sent_at, expires_at, tries)
    values (p_customer, p_code_hash, c.phone_e164, now(), now() + interval '10 minutes', 0)
    on conflict (customer_id) do update
      set code_hash = excluded.code_hash, phone_e164 = excluded.phone_e164,
          sent_at = excluded.sent_at, expires_at = excluded.expires_at, tries = 0;
  insert into phone_check_send (customer_id) values (p_customer);
  return query select 'send'::text, c.phone_e164;
end;
$$;

revoke all on function start_phone_check(uuid, text) from public;
grant execute on function start_phone_check(uuid, text) to app_user;

-- ---------------------------------------------------------------- confirm_phone_check
-- Returns 'ok', 'already', 'none' (no code sent), 'expired', 'wrong' or 'locked' (three wrong
-- tries: a new code is needed). On 'ok' the number is confirmed and every card the guest already
-- has gets its welcome treat.
create or replace function confirm_phone_check(p_customer uuid, p_code_hash text)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c record;
  open_code record;
  ms record;
begin
  if app_customer() is distinct from p_customer then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('phone-check:' || p_customer::text));
  select id, phone_e164, phone_checked_at into c
    from customer where id = p_customer and erased_at is null;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if c.phone_checked_at is not null then
    return 'already';
  end if;
  select code_hash, phone_e164, expires_at, tries into open_code
    from phone_check_code where customer_id = p_customer for update;
  if not found then
    return 'none';
  end if;
  if open_code.tries >= 3 then
    return 'locked';
  end if;
  if open_code.expires_at <= now() or open_code.phone_e164 is distinct from c.phone_e164 then
    return 'expired';
  end if;
  if open_code.code_hash is distinct from p_code_hash then
    update phone_check_code set tries = tries + 1 where customer_id = p_customer;
    return case when open_code.tries + 1 >= 3 then 'locked' else 'wrong' end;
  end if;
  delete from phone_check_code where customer_id = p_customer;
  update customer set phone_checked_at = now() where id = p_customer;
  insert into audit_event (actor_type, actor_id, action, object_type, object_id, meta)
  values ('customer', p_customer::text, 'phone_checked', 'customer', p_customer::text, '{}'::jsonb);
  for ms in select id from membership where customer_id = p_customer loop
    perform give_welcome_treat(ms.id);
  end loop;
  return 'ok';
end;
$$;

revoke all on function confirm_phone_check(uuid, text) from public;
grant execute on function confirm_phone_check(uuid, text) to app_user;

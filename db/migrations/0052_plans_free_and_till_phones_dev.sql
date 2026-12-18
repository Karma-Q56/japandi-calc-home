-- Plans that make sense from Free up (18 December 2026). Not applied by the build. Test on the
-- preview database first, after 0051.
--
-- Plans (the database keeps its tier names: managed is Growth, partner is Done for you):
--   free     1 branch, 1 till phone,  no automatic messages, no texts
--   starter  1 branch, 2 till phones, no automatic messages, no texts
--   managed  3 branches, 5 till phones, 3 automatic messages, texts from reTable's number
--   partner  5 branches, 10 till phones, 10 automatic messages, texts (own number on request)
--   custom   5 branches, 10 till phones, 10 automatic messages, texts
-- What else each plan includes (guests, card design, specials, offers) lives in
-- src/config/plan-rules.ts and is checked by the server on save.
--
-- 1. plan_limit gets max_till_devices and sms_allowed, and a row for free.
-- 2. A restaurant an owner signs up starts on Free (there is no free trial).
-- 3. till_device: every paired till phone is a row. Pairing goes through pair_till, which refuses
--    when the plan's limit is reached, before the pairing code is used up. Owners remove a phone
--    by setting removed_at; a removed phone stops working on its next action.
-- 4. Moving down a plan: Growth features switch off when moving to Starter or Free (as in 0047),
--    specials switch off on Free, scheduled text campaigns are cancelled with their credit given
--    back when the new plan has no texts, and till phones above the new limit are removed (the
--    ones used longest ago first).
--
-- SECURITY:
-- - pair_till is security definer with a locked search path, revoked from public. It has no
--   restaurant context to check: the pairing code (hashed with the server's pepper) is the proof,
--   it is looked up by its hash, must be unused and unexpired, and is used once.
-- - till_device is under row security like every restaurant table. app_user can read it and set
--   removed_at and last_seen_at, never insert (only pair_till does) or delete.
-- - create_restaurant_for_owner keeps every check from 0013; only the starting plan changes.

alter table plan_limit add column if not exists max_till_devices integer;
alter table plan_limit add column if not exists sms_allowed boolean not null default true;

insert into plan_limit (plan, max_locations) values ('free', 1)
on conflict (plan) do nothing;

update plan_limit set max_locations = 1, max_auto_messages = 0, max_till_devices = 1, sms_allowed = false where plan = 'free';
update plan_limit set max_locations = 1, max_auto_messages = 0, max_till_devices = 2, sms_allowed = false where plan = 'starter';
update plan_limit set max_locations = 3, max_auto_messages = 3, max_till_devices = 5, sms_allowed = true where plan = 'managed';
update plan_limit set max_locations = 5, max_auto_messages = 10, max_till_devices = 10, sms_allowed = true where plan = 'partner';
update plan_limit set max_auto_messages = 10, max_till_devices = 10, sms_allowed = true where plan = 'custom';

alter table restaurant alter column plan set default 'free';

-- ------------------------------------------------------------------ owners start on Free
create or replace function create_restaurant_for_owner(
  p_user_id text, p_name text, p_slug text, p_suburb text, p_city text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  u           app_user%rowtype;
  new_id      uuid;
  clean_name  text := btrim(coalesce(p_name, ''));
  clean_slug  text := lower(btrim(coalesce(p_slug, '')));
  clean_sub   text := nullif(btrim(coalesce(p_suburb, '')), '');
  clean_city  text := coalesce(nullif(btrim(coalesce(p_city, '')), ''), 'Johannesburg');
  prior_operator text := current_setting('app.is_operator', true);
begin
  -- app_user and restaurant are forced under row level security, so the function needs
  -- operator context. It switches it on here and puts the caller's value back before it
  -- returns, so nothing else in the caller's transaction gains operator access. A refusal
  -- aborts the transaction or savepoint, which restores the value as well.
  perform set_config('app.is_operator', 'true', true);

  -- Lock this user's link row first, so one user cannot create two restaurants at once.
  select * into u from app_user where user_id = p_user_id for update;
  if not found then
    raise exception 'user_not_found';
  end if;
  if u.restaurant_id is not null then
    raise exception 'already_has_restaurant';
  end if;
  if u.role <> 'guest' then
    raise exception 'not_a_guest';
  end if;

  if char_length(clean_name) < 2 or char_length(clean_name) > 80 then
    raise exception 'bad_name';
  end if;
  if char_length(clean_slug) < 3 or char_length(clean_slug) > 40
     or clean_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'bad_slug';
  end if;
  if restaurant_slug_reserved(clean_slug) then
    raise exception 'slug_reserved';
  end if;
  if char_length(coalesce(clean_sub, '')) > 80 or char_length(clean_city) > 80 then
    raise exception 'bad_location';
  end if;
  if exists (select 1 from restaurant where slug = clean_slug) then
    raise exception 'slug_taken';
  end if;

  begin
    insert into restaurant (slug, name, status, plan, suburb, city, public_listed)
      values (clean_slug, clean_name, 'draft', 'free', clean_sub, clean_city, false)
      returning id into new_id;
  exception when unique_violation then
    raise exception 'slug_taken';
  end;

  update app_user
     set role = 'owner', restaurant_id = new_id, updated_at = now()
   where user_id = p_user_id;

  insert into audit_event (actor_type, actor_id, restaurant_id, action, object_type, object_id, meta)
    values ('owner', p_user_id, new_id, 'restaurant_created', 'restaurant', new_id::text,
            jsonb_build_object('slug', clean_slug));

  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return new_id;
end;
$$;

revoke all on function create_restaurant_for_owner(text, text, text, text, text) from public;
grant execute on function create_restaurant_for_owner(text, text, text, text, text) to app_user;

-- ------------------------------------------------------------------ till phones
create table if not exists till_device (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurant(id) on delete cascade,
  location_id   uuid references location(id) on delete set null,
  label         text not null default 'Till phone' check (char_length(label) between 1 and 60),
  paired_at     timestamptz not null default now(),
  last_seen_at  timestamptz,
  removed_at    timestamptz
);
create index if not exists till_device_restaurant_open on till_device (restaurant_id) where removed_at is null;
alter table till_device enable row level security;
alter table till_device force row level security;
drop policy if exists tenant_all on till_device;
create policy tenant_all on till_device
  using (restaurant_id = app_restaurant() or app_is_operator())
  with check (restaurant_id = app_restaurant() or app_is_operator());
revoke all on till_device from public;
grant select on till_device to app_user;
grant update (removed_at, last_seen_at) on till_device to app_user;

create or replace function pair_till(p_code_hash text, p_label text)
returns table (restaurant_id uuid, location_id uuid, device_id uuid)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  code one_time_code%rowtype;
  r_plan plan_tier;
  cap integer;
  open_count integer;
  new_device uuid;
  clean_label text := coalesce(nullif(left(btrim(coalesce(p_label, '')), 60), ''), 'Till phone');
begin
  perform set_config('app.is_operator', 'true', true);
  select * into code from one_time_code o
  where o.kind = 'till_pair' and o.code_hash = p_code_hash
  for update;
  if not found or code.used_at is not null or code.expires_at <= now() or code.restaurant_id is null then
    perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
    return;
  end if;
  -- One pairing at a time per restaurant, so two phones cannot both take the last place.
  select r.plan into r_plan from restaurant r where r.id = code.restaurant_id for update;
  select max_till_devices into cap from plan_limit where plan = r_plan;
  select count(*)::int into open_count from till_device d
  where d.restaurant_id = code.restaurant_id and d.removed_at is null;
  if cap is not null and open_count >= cap then
    perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
    raise exception 'till_limit';
  end if;
  update one_time_code set used_at = now() where id = code.id;
  insert into till_device (restaurant_id, location_id, label, last_seen_at)
  values (code.restaurant_id, code.location_id, clean_label, now())
  returning id into new_device;
  insert into audit_event (actor_type, restaurant_id, action, object_type, object_id, meta)
  values ('system', code.restaurant_id, 'till_paired', 'till_device', new_device::text,
    jsonb_build_object('label', clean_label));
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
  return query select code.restaurant_id, code.location_id, new_device;
end;
$$;
revoke all on function pair_till(text, text) from public;
grant execute on function pair_till(text, text) to app_user;

-- ------------------------------------------------------------------ moving down a plan
create or replace function plan_downgrade_switch_off()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cap integer;
  texts_allowed boolean;
  held record;
begin
  if new.plan is not distinct from old.plan then
    return new;
  end if;
  select max_till_devices, sms_allowed into cap, texts_allowed from plan_limit where plan = new.plan;

  if new.plan in ('free', 'starter') and old.plan not in ('free', 'starter') then
    new.double_stamp_enabled := false;
    new.streak_enabled := false;
    new.mystery_reward_enabled := false;
    new.referral_enabled := false;
    update auto_message set enabled = false where restaurant_id = new.id and enabled;
    update spin_config set enabled = false where restaurant_id = new.id and enabled;
    update challenge set active = false where restaurant_id = new.id and active;
    insert into audit_event (actor_type, restaurant_id, action, object_type, object_id, meta)
    values ('system', new.id, 'growth_features_off', 'restaurant', new.id::text,
      jsonb_build_object('from', old.plan, 'to', new.plan));
  end if;

  if new.plan = 'free' then
    update special set active = false where restaurant_id = new.id and active;
  end if;

  if texts_allowed is false then
    for held in
      select c.id, coalesce(-sum(l.amount_cents), 0)::integer as cents
      from campaign c
      left join credit_ledger l on l.campaign_id = c.id and l.entry_type = 'reserve'
      where c.restaurant_id = new.id and c.channel in ('sms', 'both')
        and c.status in ('scheduled', 'pending_approval')
      group by c.id
    loop
      update campaign set status = 'cancelled' where id = held.id;
      if held.cents > 0 and not exists (select 1 from credit_ledger where reference = 'release:' || held.id::text) then
        insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, campaign_id, created_by, note)
        values (new.id, 'release', held.cents, 'release:' || held.id::text, held.id, 'system',
          'Text campaign cancelled: the new plan has no texts');
      end if;
    end loop;
  end if;

  if cap is not null then
    update till_device set removed_at = now()
    where restaurant_id = new.id and removed_at is null
      and id not in (
        select d.id from till_device d
        where d.restaurant_id = new.id and d.removed_at is null
        order by d.last_seen_at desc nulls last, d.paired_at desc
        limit cap
      );
  end if;
  return new;
end;
$$;
revoke all on function plan_downgrade_switch_off() from public;

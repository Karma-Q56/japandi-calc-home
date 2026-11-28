-- 0042: only a visit starts the wait between stamps.
-- A bonus stamp (bring a friend, challenge, birthday, spin) used to count as "stamped a moment ago",
-- so the till refused the guest's real visit. Same function as 0016 apart from that one line.
create or replace function record_stamp(
  p_restaurant uuid, p_membership uuid, p_staff uuid, p_key text
) returns table (out_result text, out_stamp_id uuid, out_stamps integer, out_reward_id uuid)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m          membership%rowtype;
  r          restaurant%rowtype;
  prior      stamp_event%rowtype;
  last_valid timestamptz;
  new_id     uuid;
  new_reward uuid := null;
begin
  select * into m from membership where id = p_membership and restaurant_id = p_restaurant for update;
  if not found then
    return query select 'not_a_member'::text, null::uuid, null::integer, null::uuid;
    return;
  end if;

  select * into prior from stamp_event where restaurant_id = p_restaurant and idempotency_key = p_key;
  if found then
    return query select 'duplicate_retry'::text, prior.id, m.stamps_current, null::uuid;
    return;
  end if;

  select * into r from restaurant where id = p_restaurant;

  select max(created_at) into last_valid
    from stamp_event where membership_id = m.id and status = 'valid' and reason = 'visit';
  if last_valid is not null and last_valid > now() - make_interval(mins => r.visit_window_minutes) then
    return query select 'too_soon'::text, null::uuid, m.stamps_current, null::uuid;
    return;
  end if;

  insert into stamp_event (restaurant_id, membership_id, staff_id, idempotency_key)
    values (p_restaurant, m.id, p_staff, p_key)
    returning id into new_id;

  update membership
     set stamps_current = stamps_current + 1,
         stamps_total   = stamps_total + 1,
         last_visit_at  = now()
   where id = m.id
   returning * into m;

  if m.stamps_current >= r.stamps_required then
    new_reward := grant_reward(
      p_restaurant, m.id, r.reward_kind, r.reward_description,
      r.reward_percent_off, r.reward_amount_off_cents,
      'stamp_card', null, r.reward_valid_days);
    update membership
       set stamps_current = stamps_current - r.stamps_required,
           rewards_earned = rewards_earned + 1
     where id = m.id
     returning * into m;
  end if;

  return query select 'stamped'::text, new_id, m.stamps_current, new_reward;
end;
$$;

revoke all on function record_stamp(uuid, uuid, uuid, text) from public;
grant execute on function record_stamp(uuid, uuid, uuid, text) to app_user;

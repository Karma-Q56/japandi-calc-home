-- Plans match the website (4 December 2026): Starter R399, Growth R749, Done for you R2,999.
-- Not applied by the build. Test on the preview database first.
--
-- The database keeps its tier names: starter is Starter, managed is Growth, partner is Done for you.
--
-- 1. Done for you allows up to 5 branches (the website), not 10.
-- 2. Moving a restaurant down to Starter switches off what only Growth and Done for you include:
--    automatic messages, the spin wheel, challenges, bring a friend, double stamp days, streaks and
--    mystery rewards. The owner cannot switch them back on while on Starter (checked on save).
--    Their settings are kept, so moving back up only needs them switched on again.
-- 3. Free SMS each month: 200 on Growth and 600 on Done for you, added as credit (45 cents a text)
--    once per Johannesburg month by the nightly job. Growth only after a paid monthly payment in the
--    last 40 days, so a trial gets none. Done for you is invoiced by Patron and always gets them.
--    Unused free SMS carry over.
--
-- SECURITY:
-- - Both functions are security definer with a locked search path and revoked from public.
-- - grant_monthly_free_sms refuses non-operators. The trigger function is never called directly.

update plan_limit set max_locations = 5 where plan = 'partner';

create or replace function plan_downgrade_switch_off()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.plan = 'starter' and old.plan is distinct from 'starter' then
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
  return new;
end;
$$;

revoke all on function plan_downgrade_switch_off() from public;

drop trigger if exists restaurant_plan_downgrade on restaurant;
create trigger restaurant_plan_downgrade
  before update of plan on restaurant
  for each row execute function plan_downgrade_switch_off();

create or replace function grant_monthly_free_sms(p_now timestamptz)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  month_key text := to_char(p_now at time zone 'Africa/Johannesburg', 'YYYY-MM');
  month_name text := trim(to_char(p_now at time zone 'Africa/Johannesburg', 'FMMonth YYYY'));
  n integer;
begin
  if not app_is_operator() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into credit_ledger (restaurant_id, entry_type, amount_cents, reference, created_by, note)
  select r.id, 'adjustment',
         (case r.plan when 'managed' then 200 else 600 end) * 45,
         'free-sms:' || r.id || ':' || month_key, 'system',
         (case r.plan when 'managed' then 200 else 600 end) || ' free SMS for ' || month_name
  from restaurant r
  where r.status = 'active'
    and (
      r.plan = 'partner'
      or (
        r.plan = 'managed'
        and exists (
          select 1 from payment p
          where p.restaurant_id = r.id and p.kind = 'subscription' and p.status in ('paid', 'confirmed')
            and coalesce(p.confirmed_at, p.created_at) >= p_now - interval '40 days'
        )
      )
    )
  on conflict (reference) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function grant_monthly_free_sms(timestamptz) from public;
grant execute on function grant_monthly_free_sms(timestamptz) to app_user;

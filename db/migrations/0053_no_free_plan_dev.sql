-- No free plan (19 December 2026). Not applied by the build. Test on the preview database first.
--
-- Karma decided reTable has no free plan: it is a specialist tool and owners start on Starter.
-- 1. A restaurant an owner signs up starts on Starter again (0052 had made it Free).
-- 2. Restaurants on Free move to Starter. Moving up switches nothing off, so the downgrade trigger
--    (0052) changes nothing for them.
-- The 'free' value stays in plan_tier and plan_limit, because Postgres cannot drop an enum value
-- that rows may have used. Nothing offers it any more.
--
-- SECURITY: create_restaurant_for_owner keeps every check from 0013 and 0052; only the starting plan
-- changes. Security definer, locked search path, revoked from public, granted to app_user.

alter table restaurant alter column plan set default 'starter';

update restaurant set plan = 'starter', updated_at = now() where plan = 'free';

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
      values (clean_slug, clean_name, 'draft', 'starter', clean_sub, clean_city, false)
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

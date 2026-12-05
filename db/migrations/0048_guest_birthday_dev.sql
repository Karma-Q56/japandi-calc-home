-- A guest adds their birthday (day and month) to their own login. Not applied by the build.
-- Test on the preview database first.
--
-- Until now no live screen saved a birthday, so birthday treats, birthday-month campaigns and the
-- automatic birthday message (0046) found nobody on real accounts.
--
-- - Only the day and month matter; the year is stored as 2000 (a leap year, so 29 February works).
-- - Set once. A guest cannot change it afterwards, so it cannot be moved around to collect more
--   birthday treats. Changing it is done by Patron's team.
--
-- SECURITY:
-- - Security definer with a locked search path, revoked from public, granted to app_user.
-- - The caller must be that guest: app_customer() must match p_customer.

create or replace function set_my_birthday(p_customer uuid, p_month integer, p_day integer)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  wanted date;
  current_birthday date;
begin
  if app_customer() is distinct from p_customer then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  begin
    wanted := make_date(2000, p_month, p_day);
  exception when others then
    raise exception 'invalid_birthday' using errcode = '22023';
  end;
  select birthday into current_birthday from customer where id = p_customer and erased_at is null for update;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if current_birthday is not null then
    return case when extract(month from current_birthday) = p_month and extract(day from current_birthday) = p_day
      then 'unchanged' else 'already_set' end;
  end if;
  update customer set birthday = wanted where id = p_customer;
  insert into audit_event (actor_type, actor_id, action, object_type, object_id, meta)
  values ('customer', p_customer::text, 'birthday_added', 'customer', p_customer::text, '{}'::jsonb);
  return 'saved';
end;
$$;

revoke all on function set_my_birthday(uuid, integer, integer) from public;
grant execute on function set_my_birthday(uuid, integer, integer) to app_user;

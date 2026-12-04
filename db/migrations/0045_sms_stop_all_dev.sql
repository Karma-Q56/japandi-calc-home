-- STOP ALL: a guest who replies STOP ALL stops marketing texts from every restaurant at once.
-- Not applied by the build. Test on the preview database first.
--
-- Why: every restaurant's texts come from the same Patron number, so one conversation on the
-- guest's phone can hold several restaurants. STOP (0027) stops the restaurant that texted last;
-- STOP ALL stops them all.
--
-- SECURITY:
-- - Security definer, called only by the SMS webhook in operator context (app_is_operator()).
-- - Only memberships of the customer with that exact phone number change, and only from opted_in
--   to opted_out. Each change writes a consent_event, like STOP.

create or replace function record_sms_stop_all(p_phone text, p_sender text, p_wording text)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  count_done integer := 0;
  row_rec record;
begin
  if not app_is_operator() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  for row_rec in
    select m.id as membership_id
    from membership m
    join customer c on c.id = m.customer_id
    where c.phone_e164 = p_phone
      and c.erased_at is null
      and m.marketing_sms = 'opted_in'
  loop
    update membership set marketing_sms = 'opted_out' where id = row_rec.membership_id;
    insert into consent_event (membership_id, purpose, action, wording_version, wording_text, source)
    values (row_rec.membership_id, 'marketing_sms', 'withdrawn', 'sms-stop-all-1', p_wording, 'sms_stop');
    count_done := count_done + 1;
  end loop;
  return count_done;
end;
$$;

revoke all on function record_sms_stop_all(text, text, text) from public;
grant execute on function record_sms_stop_all(text, text, text) to app_user;

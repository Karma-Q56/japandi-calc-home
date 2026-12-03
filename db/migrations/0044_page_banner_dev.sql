-- A banner picture for a restaurant's public page, chosen on Your page.
-- Not applied by the build. Test on the preview database first.
--
-- How it works:
-- - The owner's browser shrinks the photo to at most 1600 pixels and saves it as WebP or JPEG.
-- - The picture is kept in its own table, like the logo (0023). The public page reads it from
--   /r/<slug>/banner?v=<version>, so a new picture shows straight away.
-- - sync_owner_banner points theme.coverPhoto at that link, or clears it. save_owner_design (0034)
--   already keeps coverPhoto when the card design is saved.
--
-- SECURITY:
-- - Row security is forced. Anyone may read the banner of an active restaurant (it is on the public
--   page). Only that restaurant's own owner or manager, or an operator, may write or remove it.
-- - Only WebP or JPEG, at most 1 MB. The server also checks the file signature.

create table if not exists restaurant_banner (
  restaurant_id uuid primary key references restaurant(id) on delete cascade,
  image         bytea not null check (octet_length(image) between 1 and 1048576),
  mime          text not null check (mime in ('image/webp', 'image/jpeg')),
  version       integer not null default 1 check (version >= 1),
  updated_at    timestamptz not null default now()
);

alter table restaurant_banner enable row level security;
alter table restaurant_banner force row level security;

drop policy if exists restaurant_banner_read on restaurant_banner;
create policy restaurant_banner_read on restaurant_banner for select using (
  restaurant_id = app_restaurant()
  or app_is_operator()
  or exists (
    select 1 from restaurant r
    where r.id = restaurant_banner.restaurant_id and r.status = 'active'
  )
);

drop policy if exists restaurant_banner_write on restaurant_banner;
create policy restaurant_banner_write on restaurant_banner for all
  using (restaurant_id = app_restaurant() or app_is_operator())
  with check (restaurant_id = app_restaurant() or app_is_operator());

grant select, insert, update, delete on restaurant_banner to app_user;

-- After a banner is saved or removed: point the public page at it, or clear it.
create or replace function sync_owner_banner(p_user_id text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  prior_operator text := current_setting('app.is_operator', true);
  rid uuid;
  banner_version integer;
  rest_slug text;
begin
  rid := owner_restaurant_for_user(p_user_id);
  perform set_config('app.is_operator', 'true', true);
  select slug into rest_slug from restaurant where id = rid;
  select version into banner_version from restaurant_banner where restaurant_id = rid;
  update restaurant set theme = case
    when banner_version is null then coalesce(theme, '{}'::jsonb) - 'coverPhoto'
    else coalesce(theme, '{}'::jsonb)
      || jsonb_build_object('coverPhoto', '/r/' || rest_slug || '/banner?v=' || banner_version)
  end where id = rid;
  perform set_config('app.is_operator', coalesce(prior_operator, ''), true);
end;
$$;

revoke all on function sync_owner_banner(text) from public;
grant execute on function sync_owner_banner(text) to app_user;

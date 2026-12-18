-- The Free plan (18 December 2026). Not applied by the build. Test on the preview database first.
--
-- Its own file because Postgres cannot use a new enum value in the same transaction that adds it.
-- 0052 sets up everything that uses it.

alter type plan_tier add value if not exists 'free' before 'starter';

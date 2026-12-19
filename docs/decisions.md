# Patron decisions log

Authoritative record of the design decisions for this release. Written for
busy restaurant owners and diners with no technical background: short
sentences, plain English, no jargon.

---

## 1. Demo mode is the default - live only on the operator's box

`.dev.vars` sets `DATA_MODE=demo` until the owner flips it to `live`.
The app refuses any write that is not scoped to the restaurant the guest
joined, and it never touches production.

---

## 2. Birthdays: day and month only

- The join flow asks for day and month, both optional. No year is ever
  stored.
- The reason for asking is one line: "so we can spoil you on your
  birthday."
- Guests can edit it in `/me/settings`.
- The owner's guest profile shows it, and there is a "Birthdays this
  month" view plus a birthday segment for campaigns and a birthday reward
  trigger (bonus stamp or free item, owner's choice, with a preview).
- Only the restaurant the guest joined can see it.

---

## 3. Visit patterns run in the restaurant's own time

All stamp timestamps are in Africa/Johannesburg (SAST, UTC+2, no DST).
A guest's "usual days" and "usual time of day" are computed only from
their own stamps. The slipping flag compares the gap since their last
visit with their own average gap, so one long absence does not make a
good regular look bad.

---

## 4. Orders at the till: stamp first, ask after

- After a successful PIN stamp, the till may (optionally) ask
  "What did they have?" This step never blocks or delays the stamp. The
  stamp is saved, and the order is attached afterwards.
- It shows the restaurant's most ordered menu items as large buttons plus
  a search over the whole menu, quantity taps, and a Skip button. It
  takes at most 3 taps.
- An optional bill amount in rand. The owner can switch "Track what
  guests order" on or off and choose item mode or simple category mode
  (breakfast, coffee, lunch, dinner, drinks, dessert).
- Orders are stored in an `orders` structure with a `source` field:
  `till` now; `import` and `pos` later. This deliberately postpones POS
  integration - adding it later does not change the data model.

---

## 5. "Know your guest" is one plain sentence

On the owner's guest profile, one sentence generated from real data, for
example: "Thandi comes in on Tuesdays around 8am and usually has a flat
white. She has 5 stamps and her birthday is in March." It also shows the
favourite items (top 3), the visit pattern, the rewards history, the
birthday, and the last message together with whether it went through.

---

## 6. Insights: every block can message

The Insights page shows busiest days and times, top items, quiet days,
regulars who are slipping, birthdays coming up, and new guests this week.
Every block has a one-tap "Message them" button that opens the campaign
composer with that group already chosen.

---

## 7. Smart message suggestions, no AI

The campaign composer suggests ready-to-edit wording based on the chosen
group and the real data. No external AI service. Supported fill-ins:

- `{name}`
- `{favourite_item}`
- `{usual_day}`
- `{reward}`

Examples: a win-back message for a slipping regular, a birthday message,
a quiet-day offer. The suggestions are always editable, with SMS and push
preview, character count and cost. If a fill-in has no data, it falls
back to safe wording. Consent and STOP are respected - no message is sent
to a guest who has withdrawn consent or sent STOP.

---

## 8. Bring a friend

- Each guest gets a personal share link or code.
- A friend who joins through it and gets their first stamp triggers a
  reward for both guests.
- The owner chooses the reward and can switch it off.
- Rewards are issued as single-use personal offers only after the friend's
  first stamped visit.
- Limits: per guest per month. Abuse checks: same phone, self referral.
- The owner sees a cost estimate and a preview of what both guests see,
  then steps through Draft, Preview, Publish.

---

## 9. Privacy

- The privacy page and the terms of service mention birthdays, visit
  patterns and orders.
- Only the restaurant the guest joined can see them.
- Guests can download and delete their data. The data download and the
  delete action include birthdays and orders.

---

## 10. Seed and tests

- The demo seed gives the 60 demo guests realistic birthdays, visit
  times and orders.
- Tests are added for every item above, including the till order step
  not blocking a stamp.

---

## 11. What was deliberately postponed

- **POS integration**: the order model uses a `source` field so a point
  of sale or a sales import can be added later without changing the code.
  See `src/domain/orders.ts` and `docs/decisions.md` for the record.
- **Real authentication**: the demo session is sufficient for the
  bakery's own testing. Real sign-in can be added later.

---

## 12. Loyalty tools researched from other programs

Two new owner tools ship with this release: a double stamp day and a
visit streak. Both were chosen after checking what long running coffee
and restaurant loyalty programs actually do, so the ideas below link to
where they come from. Every tool can be switched off, and together they
share one monthly bonus stamp budget so the free give-away stays under
control.

### Stamp card with a visible gap to the reward (the base tool)

The card itself leans on the goal gradient effect: people visit faster
the closer they get to the reward. Kivetz, Urminsky and Zheng tested
this with a real cafe punch card and found the pace of visits speeds up
as the card fills (Columbia Business School, 2006:
https://www.columbia.edu/~rk566/Session4/Goal-Gradient_Illusionary_Goal_Progress.pdf).
Patron cards always show the stamps earned and the stamps still needed.

### Double stamp day (quiet weekday bonus)

Starbucks Rewards runs "Double Star Days", limited-time days when stars
earn at twice the normal rate, about six a year (Starbucks Rewards FAQ:
https://about.starbucks.com/starbucks-rewards-faq/).
Loyalty platforms describe the same rule as bonus points on specific
dates or times (Preferred Patron feature list:
https://www.preferredpatron.com/mid-market-business-loyalty-programs).
Patron's version is pinned to the restaurant's own quietest weekday and
repeats every week, so the busy Saturday crowd is never paid extra and
the quiet day gets the nudge. A visit that day earns one extra stamp,
on top of the normal stamp, and two bonus visits in a row earn two
bonus stamps.

### Visit streak (reward the habit, not one visit)

Streak rewards are a proven habit builder: a longitudinal study of
reward-driven habit formation found rewards work through repeated
behaviour, which then carries on on its own (Judah et al, 2018,
PeerJ / PMC: https://pmc.ncbi.nlm.nih.gov/articles/PMC6302524). Apps
that use streaks keep customers returning because they protect the run
they already have (a streak gamification case study:
https://trophy.so/blog/streaks-gamification-case-study).
Patron's streak works in weeks: the owner picks a target such as 2
visits a week, and after the run reaches the chosen number of weeks the
guest earns bonus stamps. A week that misses the target does not reset
the earned run, it only pauses it, so one missed week in a busy month
does not destroy a regular's progress.

### Monthly bonus stamp budget (the guardrail)

Reward costs need a ceiling. Patron already capped the bring a friend
reward per guest per month (decision 8); the new tools get the same
treatment as one number: every bonus stamp the double day and the
streak pay out, all guests combined, must together stay under the
restaurant's monthly budget. When the budget is used up for the month,
no further bonus stamps are granted until it resets on the first of the
month (Johannesburg time). This is Patron's own rule, written to keep
the tools affordable for a small cafe.

### Birthday reward (already shipped, sources for the choice)

Birthday rewards are the highest converting promotion in the
restaurant industry (RaftLabs guide:
https://www.raftlabs.com/blog/loyalty-program-for-restaurants), and
Experian's email study found birthday messages drive a 481% higher
transaction rate than ordinary promotions (summarised here:
https://business.stampix.com/blog/birthday-rewards-when-why-and-how-they-work-or-dont).
Starbucks, as reference, gives members a birthday reward and 30 days to
redeem it (Starbucks Rewards FAQ, link above). Patron's version is
decision 2: day and month only, owner chooses a bonus stamp or a free
item.

### Bring a friend referral (already shipped, source for the choice)

Referral rewards are standard across restaurant programs. The Raising
Cane's "Spread the Love" campaign gives both guests a free item when a
friend joins through the share link (summary of US programs:
https://blog.simpleloyalty.com/best-restaurant-loyalty-program-usa).
Patron's version is decision 8, with the monthly cap and the checks
against self referral and repeated phones.

---

## Before launch

These values and features are placeholders. Replace them before a real
launch, in the order below.

### Contact details

All public contact details live in `src/config/site-details.ts`. Every value
there is a placeholder and must be replaced:

- `supportEmail` is `hello@patron.example`, a demo address.
- `whatsappNumber` is `27000000000`, a demo number that cannot receive
  messages.
- `phone` is a demo switchboard number.
- `supportHours` and `location` are drafts for the real team.
- `privacyEmail` is `privacy@patron.example`, a demo address.

The help bubble, the footer WhatsApp links and the owner support card read
from that one file. Update it once and every link changes.

### Other launch blockers

- A lawyer must review the privacy policy and terms of service.
- The live operator sign-in must exist before the enquiry inbox or the
  campaign approval screens read a production database. Until then the
  admin area runs on the demo store only.
- The notification email in Settings is a placeholder. No email is sent in
  demo or live until the mail provider is connected.
- The real WhatsApp business number and a monitored support inbox must be
  in place before the public help bubble is shown.
- `db/migrations/0005_ideas_dev.sql` backs the guest ask for a place page
  (`/suggest`). It is dev branch only: run it on a dev database and test
  `/suggest` against it before anyone touches production. The ask page
  deliberately stores no phone number or email.
- The blog notes in `src/data/blog.ts` are launch copy written for the
  first sites. Re-read and refresh them, and keep the list in
  `docs/blog-plan.md` to one note every two weeks after launch. The RSS
  feed is served at `/blog/rss`.

---

## 13. Previous versions are restored as a draft (page and menu)

- The public page and the menu each keep the last **10** published versions per
  restaurant. The cap is per venue: one restaurant's history never appears in
  another's list and is never trimmed by the other venue's publishes.
- "Restore" never writes to the live page or menu. It loads the old words,
  hours or menu into the editor as a draft, and the owner still goes through
  Preview and Publish. Tests pin that the live copy does not change on restore.
- A version stores who pressed publish and one plain line about what changed
  (for example "Changed the tagline and Tuesday hours"), so the list is
  readable without opening each version.

## 14. Feedback is separate from the guest Ideas board

- **Ideas** (`/suggest`, `/app/ideas`, `/ops/ideas`) asks guests which place
  should join Patron. It stores no contact details.
- **Feedback** (`/app/feedback`, `/feedback`, `/ops/feedback`) is a bug report
  or feature request. It has three sources: owner, diner and public page. A
  note is 10 to 1000 characters, one optional picture (PNG, JPG or WebP, under
  300 KB), and an optional "You may contact me about this" tick box.
- Status is one of New, Seen, Planned, Done, Not now. The sender sees the
  status of their own notes; only a Patron operator can change it or add a
  private note. Screenshots are visible only to the operator and the sender.
- Notes are kept for twelve months. Public submissions are rate limited to
  five an hour per place, with a honeypot that silently drops bots.
- `db/migrations/0006_feedback_dev.sql` is dev branch only. It keeps row level
  security: owners read their own restaurant, operators read all, and the
  public may only insert an unassigned note.

## 15. Blog posts stay marked as drafts until reviewed

- Each post shows "Placeholder draft, not final" until the owner sets
  `reviewed: true` in `src/data/blog.ts`.
- Invented statistics, quotes and customer stories were removed. Posts keep
  only claims that link to a real source, or plain reasoning with no number.
- `docs/blog-plan.md` holds 15 one-line topics.

---

## 16. Phase D1 auth research (2 November 2026)

Checked against the current Neon Auth documentation before writing code.

### Confirmed

- Email and password, Google and Apple sign-in are supported. Apple needs a
  paid Apple developer account, so it stays later as the founder said.
- The session cookie is HttpOnly and Secure and is managed by the SDK. The
  client reads it with `getSession()`. A JWT is also available for database
  row level security.
- Auth is enabled per Neon branch, not per project. Each branch gets its own
  users, sessions and `neon_auth` schema.
- Enabling can be done from the Neon console, the Neon CLI, or the API. The
  client and server keys are returned only when auth is enabled, so they must
  be captured once and stored as secrets.
- Email and password and Google are included in all Neon plans, billed by
  monthly active users. The free plan allows up to 60,000.
- There is no documented way to add custom user fields. `updateUser()` covers
  the display name, not a preferred name or phone. Our own `customer` table
  keyed by the auth user id is the workable place for those fields.
- MFA is not supported yet.

### Not documented, therefore not assumed

- Cloudflare Workers runtime support for the Neon Auth SDK.
- A server-side session read outside the Next.js server SDK. The Next.js
  `getSession()` helper is Next-specific and cannot be used in TanStack Start.
- Numeric rate limits for the auth service. Only the shared email sender is
  described as rate limited.
- Whether a newly created branch inherits auth settings.

The missing Workers server session is the blocker. D1 requires real server
guards on `/me`, `/app`, `/ops` and `/stamp`, HttpOnly cookies and rate limits
stored in Postgres. A client-only session check would not meet that and would
leave the owner and operator areas protected by browser code alone.

### Options put to the founder

1. Self-host Better Auth on the Neon database. Users, sessions and accounts
   live in our schema, so server functions on Workers can read the session,
   custom fields are ordinary columns, and rate limits are ours. This keeps
   the Neon database choice and replaces only the managed auth service.
2. Use Supabase Auth, which is already connected and has Workers-friendly JWT
   checks, while keeping data in Neon. This adds a second platform.
3. Continue with Neon Auth as planned and accept client-only guards, or add a
   separate Node auth proxy. Neither is recommended for the owner area.
4. Pause D1 until Neon documents Workers support.

No auth package was installed and no Neon Auth branch was enabled while this
decision is open.

Sources read: https://neon.com/docs/auth/about,
https://neon.com/docs/auth/quick-start/tanstack-router,
https://neon.com/docs/auth/authentication-flow,
https://neon.com/docs/auth/reference/nextjs-server,
https://neon.com/docs/auth/guides/manage-auth-api,
https://neon.com/docs/auth/production-checklist,
https://neon.com/docs/auth/roadmap

---

## 17. Auth implementation: Better Auth self-hosted on Neon

After the Neon Auth review in section 16, the founder chose self-hosted Better
Auth on the Neon dev branch. Neon Auth is not enabled and no Neon Auth package
is installed.

- Users, sessions, accounts, verification tokens and rate limits live in the
  Neon dev branch (`0007_auth_dev.sql`). Sessions are read in TanStack Start
  server functions from the HttpOnly cookie, so `/me`, `/app` and `/ops` have
  real server guards on Workers.
- `app_user` maps an auth user to one role: guest, owner, manager or operator.
  Owners, managers and operators are linked by hand; a new sign-up is always a
  guest. Guests get a `customer` row keyed by the auth user id.
- Google is configured only when both Google secrets exist. Apple waits for a
  paid Apple developer account.
- Password reset uses an email webhook owned by the founder. No email provider
  secret lives in this repository.
- Rate limits are database-backed (Better Auth `rateLimit` table), not process
  memory. Sign-in, sign-up and password reset have their own limits.
- Audit events are written for sign-in, failed sign-in and password change.
- Demo mode remains the default. The demo role switcher is hidden and
  `/dev/roles` redirects to `/login` when `DATA_MODE=live`.

Not verified: the migration has not been run against the dev branch, Google and
the reset email have not been configured, and no live auth test has run against
Postgres. Until Phase D2, live-mode screens still read demo content even though
the guards are real.

Sources for the Better Auth setup: https://better-auth.com/docs/integrations/tanstack,
https://better-auth.com/docs/adapters/drizzle, https://better-auth.com/docs/installation,
https://better-auth.com/docs/concepts/rate-limit, https://better-auth.com/docs/concepts/hooks,
https://better-auth.com/docs/authentication/email-password

---

## 18. Phase D2: the first live screens

The owner overview and the guest's cards now read Postgres through the signed-in
viewer. No route sends a customer id or restaurant id from the browser for
these reads.

- `loadOwnerOverview` takes the restaurant from `app_user` and runs inside that
  restaurant's row level security context. It counts stamps today, returning
  guests, ready rewards, the credit ledger balance and campaign sends, and
  builds the same overview shape as demo mode.
- `loadMyCards` takes the customer from `app_user` and returns only that
  customer's memberships, with restaurant name and reward count.
- The pure `buildLiveOverview` helper owns the date maths and is covered by
  four Vitest cases.
- In live mode, owner child tools show a clear "comes next" panel instead of
  demo data. Guest restaurant and settings pages redirect to `/me` until their
  live versions exist in D3. This is deliberate: no demo rows appear behind a
  real login.

Not verified: no migration or session test has run against the Neon dev branch.
The SQL was typechecked and the route tests use demo mode, so the live branch
still needs a real sign-in and a development database.

Next in D3: owner customers, campaigns, loyalty, menu, page and settings, then
the guest restaurant and consent screens. The till and operator screens follow
after that.

---

## 19. Phase D3: live guest and campaign lists

The owner's guest list and campaign history now read Postgres through the
signed-in viewer. Both queries use the restaurant from `app_user`, never one
from the browser.

- `/app/customers` shows live memberships with name, masked phone, stamps,
  rewards waiting, last visit and SMS consent. Filtering, search and sorting run
  on the returned rows through the pure `filterLiveCustomers` helper.
- `/app/campaigns` shows live campaigns with status, recipient count and cost.
- Both screens are read only in this phase. Customer profiles, manual stamps,
  phone reveal, CSV export, the campaign composer and campaign results still
  open the "comes next" panel in live mode.
- The live query returns at most 1,000 guests for one restaurant. Server-side
  paging arrives when profiles and exports do.

Not verified: neither query has run against the Neon dev branch. Type checking,
route tests and the production build passed in demo mode.

Next in D4: customer profiles and consent actions, campaign results, then the
loyalty, menu and page builders.

---

## 20. Phase D4: live customer profile and campaign results

Both detail screens behind the D3 lists now read live rows through the signed-in
owner's restaurant. They are read only.

- A customer profile shows the card states, recent stamps, rewards and consent
  history. Phone numbers stay masked. Manual stamps, consent edits, phone reveal
  and CSV export still wait for D5.
- Campaign results show the message, status, recipient rows, delivery and failed
  counts, segments and cost. Approving, sending, settling and cancelling still
  wait for D5.
- The live campaign status counts come from the pure `campaignTotals` helper and
  are covered by Vitest.
- Both routes still scope by `app_user.restaurant_id` and run inside RLS. A
  campaign or customer id from another restaurant returns null.

Not verified: neither live query has run against the Neon dev branch.

Next in D5: customer actions and consent, campaign actions, then the loyalty,
menu and page builders.

---

## 21. Phase D5: live consent and campaign actions

The live customer profile and campaign results now have a small, audited set of
write actions. Each one takes the restaurant from the signed-in viewer and runs
inside that restaurant's RLS context.

- SMS consent could be turned on or off at the time of D5. Prompt E replaced
  this with a withdrawal-only owner action; see section 24.
- Revealing a phone number returns it once and writes a `phone_reveal` audit
  event. The number is never stored in the audit row.
- An owner can approve a draft or pending campaign. Approval records the user
  and time but does not send anything.
- A scheduled campaign can be cancelled. Queued messages become skipped, the
  estimated reservation is released through the credit ledger once, and the
  change is audited. Sending, settling and editing campaign wording remain off.
- Manual stamps, consent history export and customer deletion remain off until
  the stamp policy and deletion workflow are connected.

Not verified: none of these mutations has run against the Neon dev branch.

Next in D6: the loyalty, menu and page builders, and the remaining operator
surfaces.

---

## 22. Phase D6: live loyalty rules

The loyalty page now has a live branch for the signed-in owner. It reads and
writes the core restaurant rules that already exist in Postgres.

- Live owners can change stamps needed, the reward wording, the minutes between
  visits, the welcome stamp and both weekly message caps.
- Saving validates every range on the server, updates the restaurant row and
  writes a `loyalty_settings_updated` audit event.
- Changes apply immediately because this schema has no loyalty draft table. The
  existing Draft, Preview, Publish flow stays in demo mode only. Adding a live
  draft and version history needs its own migration and is part of D7.
- The menu and page builders also stay in demo mode. They need draft storage for
  sections, items, page words and versions before live editing is safe.
- The operator console remains on demo data.

Not verified: none of the live loyalty reads or writes has run against the Neon
dev branch.

Next in D7: loyalty draft versions, menu builder storage, page builder storage
and the operator surfaces.

---

## 23. Phase D7: live menu builder

The menu page now has a live branch for sections and items that already have
Postgres tables. The demo editor is unchanged.

- Live owners can add sections, add priced items to a section, and show or hide
  an item. Every change is scoped to the signed-in restaurant and writes an
  audit event.
- Prices are entered in rand and stored as integer cents. Names, descriptions
  and prices are validated on the server as well as the form.
- Changes apply immediately. Draft, preview, publish and version history still
  need their own tables, so they remain in demo mode.
- The page builder and operator console stay on demo data. Both need storage
  and cross-tenant views before live editing is safe.

Not verified: none of the live menu reads or writes has run against the Neon dev
branch.

Next in D8: menu drafts and versions, the page builder, then the operator
surfaces.

---

## 24. Prompt E: consent, migration and feedback safety

SMS consent is now withdrawal only. The owner action no longer accepts an
enabled value, the server only writes `opted_out`, and an owner repeating the
action does not add a second consent event when the guest is already out. The
customer screen shows "Withdraw SMS consent" only while consent is on. When it
is off, the screen says so and explains that only the guest can opt back in.

`0008_app_role_grants_dev.sql` gives the app role the tables added after
`0002_app_user.sql`. `0009_feedback_privacy_dev.sql` revokes table-level
`SELECT` and `UPDATE` on feedback, drops `feedback_owner_update`, and grants
only the safe columns. Owners can read their own message, contact and status,
but `note` is not readable or writable and status cannot be changed by the app
role. Inserts still work for the feedback form, and operators keep their own
policy.

The guarded live suite runs only when `DATABASE_URL_DEV` is set in the process.
It refuses to connect when the host equals `PROD_DB_HOST`, then uses app-role
fixtures to cover every current live read, every current live write, cross
restaurant reads and changes, consent withdrawal, and feedback column privacy.

Verified against the configured non-production Neon branch: all migrations
through `0009` are recorded; the live suite passed 5 tests; typecheck passed with 0
errors; lint passed with 0 errors and 12 existing warnings; the full Vitest run
passed 467 tests with 6 skipped across 74 files; the production build passed.
The older `.dev.vars` URLs were rejected by the server, so the run used the
configured migration branch and the app role password from the local env file.
No production database was contacted.

## 25. Phase D12d: the live spin wheel (14 November 2026)
The wheel has one kind per restaurant: a welcome spin (one when a guest joins, always gives something), earned spins
(one every N visits, may land on a try again) or the reward decider (when a guest earns their card reward, the wheel
picks which reward they get, and never one worth less than the smallest value the owner set). Up to 8 prizes, each with
a chance weight. Prizes are a free item, percent off, rand off, 1 to 5 bonus stamps, or a try again.

The server draws every result in SQL (`spin_wheel` in `0019_spin_wheel_dev.sql`) with the database's own random numbers.
The browser only animates the prize it is given. One spin uses up one earned spin in the same transaction as the prize,
and the table refuses `used > earned`. A spin id made by the browser pays once, so a retry returns the same result.
A guest can only spin their own card, and the app role cannot write the wheel tables or `spin_result` directly.

Choices made without asking:
- Earned spins count visits from the day the wheel is switched on, never earlier visits. Bonus stamps do not count.
- A stamp that is later undone does not take back a spin the guest already earned.
- The reward decider only draws real rewards whose "worth" is at least the smallest value. If none qualifies, the guest
  keeps the reward they earned. Each earned reward is decided once.
- The welcome spin is open to any member who has not used it, not only new members.
- Guests see equal slices and no weights. Owners see the odds in plain words and can test the wheel (a test uses nobody's
  spin and creates no reward).
- Weekly prize limit (migration 0035, 15 Nov): each prize can have a limit on how many times it is won in any 7 days. It counts wins, never money, because owners do not spend money on the wheel. A prize at its limit leaves the wheel. When every real prize is at its limit the wheel stops: the guest sees "The wheel is resting", keeps the spins they earned, and the welcome spin is not used up. A try again slot has no limit and never keeps the wheel going on its own. Wins are counted by the prize's position on the wheel, so editing a prize does not reset its count. Spins on one wheel run one at a time, so two guests cannot both take the last win. Karma's answer on 14 Nov: when the limit runs out, stop the spin. A money budget was left out on purpose (Freebuff's unmerged branch had one).
- Spins, wheel saves and tests are rate limited per person per hour.
- Bonus stamps can take a card past its goal. The reward is then given at the next recorded visit, the same as for
  challenge bonus stamps.

## Pricing placeholders
Starter, Growth and Pro, with placeholder monthly bands and a once-off setup band,
live only in `src/lib/patron.ts` so names and prices change in one place.
The feature table and planner read the same arrays; everything stays marked proposed.

## Help from Patron
Help mode is a time boxed session, not a role change. The demo keeps drafts and requests in browser storage; `0011_help_mode_dev.sql` adds the live tables and blocks operator writes once the window closes. Drafts carry a fixed label, and operators never see full guest numbers. The privacy wording for this feature needs a lawyer before it goes live.

## "Try this dish" challenge (D12f)

An owner can set a challenge that asks a guest to order one dish, or any dish in one section, a set number of times in a set number of days. Only orders made after the challenge starts count, and only the chosen dish or section counts. The owner picks from dishes that are on the menu now. A dish or section must belong to the same restaurant as the challenge; the database refuses anything else. The guest card shows "1 of 2 ordered". The reward is the same as the other challenges: bonus stamps, a free item, or a discount. Each guest can claim it once.

## D21: Plans, billing and payments (migration 0032, applied to the dev database only)

Plan limits and prices are data in `src/config/plans.ts` (`planBilling`). The pricing page and the owner billing screen read the same data. Money is always whole cents in rand. The server builds every amount; the browser never sends a plan or an amount that is trusted.

- **Location limit.** A new location past the plan limit is refused by a trigger (`plan_limit_locations`). Limits live in the `plan_limit` table: starter 1, managed 3, partner 10, custom 50.
- **D20 is not in this base.** D20 (branches) is not merged, so there is no `location_limit` table. The trigger and its function are created in 0032 instead. 0031 stays reserved for D20.
- **Card payments (PayFast).** Hosted checkout only, no card data on our side. Monthly plans are subscriptions; top ups are one-off payments. The ITN webhook at `/api/webhooks/payments` checks the signature, the merchant id, the amount against the stored payment, then validates with PayFast before settling. Repeats are safe.
- **One credit, one time.** A paid top up writes one `topup` ledger entry with reference `payment:<id>` in the same transaction that marks it paid. Failed and cancelled payments change nothing. Top ups are bounded R100 to R100 000.
- **Refunds** are an operator action that writes a `refund` entry with a note. They are not built into the owner screen.
- **Invoices.** The operator creates an invoice. The owner sees it with bank details. The operator marks it paid with a payment reference, once. Each step writes an audit row. Bank details come from the env variable `PATRON_BANK_DETAILS`, never from code.
- **Pro plan** has no online price; it is invoiced only.
- **Payment status** gained `paid`, `failed` and `cancelled` (the existing values stay).
- **Ops invoice buttons are not wired.** The `ops.credit` and `ops.restaurants` screens are demo-only today. Live invoice actions exist on the server (`createLiveInvoice`), but no button was added there.

Environment variables (set in the host, never in code): `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE`, `PAYFAST_MODE` (`sandbox` or `live`), `PATRON_BANK_DETAILS`. When the PayFast values are missing, checkout refuses with a clear message.

Claude's review fixes (14 Nov):

- **Only the webhook settles a payment.** `settle_card_payment` refuses any call made with a restaurant or guest context, so a signed-in owner or guest cannot settle a payment even if server code around it is wrong. It also refuses outcomes it does not know.
- **No double billing.** A monthly payment names its plan (`payment.plan`). The first paid notice switches the restaurant to that plan. A second monthly payment is refused (`subscription_exists`) while one is paid, so changing or stopping a running monthly payment is something Patron does by hand (cancel it in the PayFast dashboard, then change the plan). A plan with fewer locations than the restaurant has open is refused.
- **Invoices are read only for the app role.** Writes go through the operator functions only.
- **PayFast details.** Signatures encode characters the way PHP does (brackets, apostrophes, `~`), compare in constant time, and a `PENDING` notice changes nothing. The validation call sends the notice without its signature, with an 8 second timeout. The checkout address (return, cancel and notify links) is read from the request on the server, never from the browser. Starting a payment is limited to 20 a hour per person.
- **The screen only promises what exists.** Monthly SMS credit is not granted by anything, so the screen does not mention it (`includedSmsCredit` stays in the data for later).

Still not built (tell Karma before real money): recurring monthly notices after the first one are ignored (already paid), so a failed renewal does nothing, and the 7 day grace and campaign pause described on the screen are not enforced yet; the operator invoice buttons; refunds; the PayFast sandbox test. The validation call format follows PayFast's published example and has not been run against the sandbox.

Not in this phase: a real payment (tested later in PayFast sandbox), SARS tax invoices (D22).

## 15. Branches: one loyalty card, one main branch, a plan limit

- A restaurant can have several branches (locations). One branch is always the main one. The main branch cannot be turned off until another branch is made main.
- A guest keeps one card for the whole restaurant. Stamps from every branch count on the same card.
- The plan sets how many branches can be on at once: Starter 1, Managed 3, Partner 10, Custom 50 (demo restaurant is on Custom).
- A till paired for a branch stamps at that branch. Staff can work at one branch, or at all branches when the owner ticks "All branches".
- A staff member who works at another branch is refused at a till with: "This team member works at another branch." The message does not say which branch.
- Branches are turned off, never deleted. Turning off keeps the history.
- Demo mode stores branches in the demo state with seed branches Parkhurst (main) and Sandton.
- Still to do: staff branch picker on the Team screen, branch filter on Insights, and branch names on the public page.
D23 operator live part 1 (restaurants, credit, top ups, invoices, refunds):

- **Refunds are negative adjustments.** A top up refund writes a negative `adjustment` ledger row with reference `refund:<id>`, not a `refund` row, because `credit_ledger` requires refund amounts to be positive. This departs from the spec wording.
- **Monthly payment refunds only record.** A refund on a monthly payment is written to the `refund` table and does not change the plan or credit.
- **Rejecting a top up sets the payment to rejected.** `payment` has no reject reason column, so the reason lives in the audit row only.
- **Operator refusal codes are separate.** `src/server/live-ops-restaurants.ts` has its own `opsRefusalCode`; the existing `refusalCode` in `live-ops.ts` is unchanged.
- **Write limit.** Operators get 60 writes per hour, bucket `ops-write`, counted in `rate_limit_hit`.
- **Invoice creation has its own guarded path.** `createInvoiceLive` is new; `createLiveInvoice` is unchanged.
- **Refund table is locked down.** Row level security is enabled and forced, with no direct grants to `app_user`.
- **Money features are live only.** EFT confirm, invoices and refunds have no demo version; demo mode is unchanged.
- **Flagged, not changed.** `scoped()` in `src/domain/locations.ts` admits managers; `requireScope` in `src/domain/audit.ts` admits only owner and staff.

D24 operator live part 2 (campaign approvals, enquiries, feedback, ideas, SMS outbox):

- **Campaign approvals reuse the existing decision.** Approve and reject call the exported `decideCampaign` in `live-ops.ts` after the write limit; its SQL is not copied.
- **Own inbox refusal codes.** `src/server/live-ops-inbox.ts` has its own `inboxRefusalCode`, walking the cause chain five levels with exact matches. New codes: `lead_not_found`, `feedback_not_found`, `idea_not_found`, `invalid_value`.
- **Write limit.** Every D24 write is rate limited like `withinPaymentLimit`: 60 per operator per hour, bucket `ops-write`.
- **Outbox phones are masked twice.** The database returns the country code plus the last three digits, and the browser helper `maskPhone` masks again.
- **Feedback contact only when allowed.** The contact is returned only when `contact_ok` is true.
- **Feedback screenshots load on demand.** The live list omits the picture; a "Show picture" button fetches it via `feedbackScreenshotFn`, and the picture is never in the list read.
- **Feedback has a reference.** A `reference` column (`FB-YYYY-NNN`) with a unique index is backfilled from a sequence.
- **Lead status gap.** The inbox handles all seven statuses (`new`, `replied`, `closed`, `contacted`, `demo_booked`, `won`, `lost`); the D24 prompt lists only five. `demo_booked` is added to `lead_status` in the migration.
- **Operator functions are locked down.** All ten new functions are revoked from public and granted only to `app_user`.
- **Live routes keep demo.** Each route checks `getDataModeFn`; the demo component stays as the other branch, wrapped in `withChildren` so the Outlet marker survives.
- **Helper copies, not imports.** `requireOperator`, `runAsOperator` and `rowsOf` are copied into the D24 server file; `live-ops.ts` is not edited.
- **Monthly payment lookup by token.** A monthly notice is matched by `m_payment_id` first, then by the PayFast `token` field when the id is missing or unknown. The lookup runs before settle, not as a retry, because a failed statement aborts the Postgres transaction.
- **Unknown notices get a 200.** A notice that can never match returns HTTP 200 with body `unknown_notice`, so PayFast stops retrying it.
- **One-off payments unchanged.** `settle_card_payment` keeps the 0032 rules for one-off payments; renewal and failure logic applies only to `kind = 'subscription'`.
- **Seven day grace, then pause.** A failed monthly payment gets 7 days. After that, campaigns pause through `billing_paused`, checked in `create_campaign` and `claim_due_campaigns`. A cancelled plan pauses past its due date, and an invoice pauses campaigns when more than 7 days overdue.
- **Till and loyalty keep working.** Pausing only stops campaign sending and creation; the till and loyalty card are never blocked.
- **Plain date wording.** Owner dates use `plainDate` (en-ZA, Africa/Johannesburg), for example "19 November".
- **Demo billing uses fixed examples.** `DemoBilling.tsx` shows fixed values from `planBilling`; demo plan `managed` maps to Growth, `partner` to Pro, and anything else to Starter.
- **Operator buttons need a reason.** "Mark monthly payment missed" and "Mark monthly payment received" both need a reason of at least 3 characters, and both go through `operator_set_subscription_state`.
- **Monthly notice format is unverified.** Whether a monthly notice reuses the same `m_payment_id`, and what the `token` looks like, must be checked in the PayFast sandbox before launch.

## Public website redesign (29 November 2026)
- **Asked for by the founder.** A new look for the main public pages only. Admin, owner, staff and guest dashboards keep the old look.
- **Own style sheet.** Website styles live in `src/marketing.css`. Every rule uses `.mk` (set by `MarketingShell`) or an `mk-` class name. Dashboard styles are not changed.
- **Very simple words.** Page copy, plan descriptions and help answers were rewritten. Prices, consent wording and legal pages are unchanged.
- **Examples are labelled.** Sample names, cards and numbers on the website say they are examples.
- **Repeated sections removed.** The business page lost its menu and screens block, and the home page links to Find a place instead of showing a demo venue list.
- **Ask for a place.** On the live site `/suggest` goes to the contact form, because only the demo can save that page.

## Looking at the site on Vercel (29 November 2026)
- **Why it showed nothing.** The app is built for Cloudflare. Vercel built it without errors but had no page to serve.
- **View-only copy.** When `VERCEL` is set at build time, the app is built with Nitro (`nitro` 3.0.261103-rc, a release candidate). Cloudflare builds are unchanged.
- **Sample data only.** On Vercel the app always runs in demo mode and removes the database address, because the address Vercel holds belongs to the database owner and would skip row security. Forms there save nothing.
- **Not a live host.** To use Vercel as the live host later, this lock and the database login must be changed on purpose first.

## Website prices and comparison post (29 November 2026)
- **New prices on the website.** Starter R399, Growth R749, Done for you R2,999 a month, setup R300 once, SMS R0.45, new card design R250. First three restaurants: R150 setup, then R299, R559 and R2,249 for three months.
- **30 day free trial.** Starter and Growth only. Setup is still charged and free SMS start with the first paid month.
- **One price list.** Website wording and numbers live in `src/data/pricing.ts`. `src/config/plans.ts` keeps only the app's billing amounts, which are unchanged.
- **Ahead of the app.** The founder chose to describe features that are not built yet, because nothing is published. They are listed in `docs/later.md`.
- **Comparison post.** Facts about other companies come from their own websites, read on 29 November 2026. It keeps the draft banner until the founder approves it.
- **Phone price table.** All three plans fit side by side on a phone, so nothing has to be swiped.


## Website version 4: calm and easy to read (29 November 2026)
- **Own branch.** `claude/website-v4`, built on top of `claude/fix-regressions`. Only the public website changed. Admin, guest, staff and owner screens look as before.
- **Easy to read.** One typeface made for reading (Atkinson Hyperlegible Next), large text on every public page, one accent colour and thin lines.
- **Calm.** Nothing moves on its own. The scrolling word band and scroll effects of version 2 are not used. The spin wheel only turns when pressed.
- **Everything is listed.** The restaurant page groups every feature and labels the plan it starts on. The list lives in `src/data/pricing.ts` next to the plans.

## Website version 4, second pass: warm and friendly (29 November 2026)

- **Why.** The founder found the first version 4 too clean, dull and made for companies. He wants clean, but warm, welcoming and appealing to guests, not only to owners. This replaces the one colour and thin lines choice above. The first pass is commit 07f8f6f.
- **Guests first.** The home page speaks to guests and gives owners their own button and section.
- **One thing to remember.** A stamp card on the first screen that visitors can tap. Its stamps are food drawings.
- **Own artwork.** The food drawings are made in code (`src/components/patron/site/art.tsx`). No outside pictures or new packages.
- **Look.** Sunny yellow, tomato red, plum, with soft pink, green and lilac. Bricolage Grotesque for headlines, Atkinson Hyperlegible Next for reading. Round buttons, ticket shapes and a shop awning edge.
- **Still calm.** Nothing moves on its own. A stamp lands only when someone presses the button. Reduced motion turns movement off.
- **Find.** `/find?type=cafe` (also bakery, restaurant, takeaway) opens Find with that kind already picked.
- **Examples are labelled.** The treat tickets and the play card say they are examples.

## Website version 4, third pass: partner feedback (29 November 2026)

- **Phones look real.** The phone pictures now have a metal edge, side buttons, a camera cutout, a status bar and screens laid out like real apps (camera scanning the sign, the guest app, a text message, the till, the offer screen).
- **Richer drawings.** The food drawings have shading, shine and thin soft outlines instead of thick flat outlines, so they look less like clip art. Still our own drawings in code.
- **List icons.** Icons sit on small glossy tiles in the site colours. Plain ticks sit on white tiles.
- **Footer and form from version 2.** The big "patron." word, rounded footer, and the Talk to us form as a white card on a coloured panel came back from version 2, in version 4 colours.
- **Login is narrow.** Log in, sign up and password pages use one card at most 540px wide.
- **Dashboard test.** Only the owner home screen (`/app`) uses the new look (`src/owner-home.css`, class `ox-fresh`). Every other owner screen is unchanged until the founders decide.

## One theme for the whole program (30 November 2026)

- **Why.** Karma asked that everything an owner or guest can see looks like part of the same program as the website, live and demo.
- **How.** `src/theme.css` is loaded last and sets the website's colours, fonts and shadows for every app screen: owner dashboard, guest card pages, the staff till and Patron's own console. Every owner screen now uses the plum side menu and white cards from `src/owner-home.css` (class `ox-fresh`).
- **Restaurants keep their own colours.** A place's card and public page colours from the theme editor are not changed.
- **Notice pages.** Page not found, error, offline, maintenance and expired link or session pages share one friendly card (`src/components/patron/NoticePage.tsx`). Their words are unchanged.
- **Branches screen.** The list and the add form now sit in cards. Words unchanged, except the empty state now says the form is below.
- **Top menu.** The website's top menu is the floating rounded bar from versions 2 and 3, in version 4 colours, at Karma's request.

## Spin wheel look (30 November 2026)

- **Why.** Karma's partner picked a wheel style: bright slices, a white rim with small studs, a white centre and a black pin pointer.
- **How.** The shared wheel drawing (`src/components/patron/SpinWheelSvg.tsx`) has tomato, lilac and sunny yellow slices that never repeat side by side, a white rim with grey studs at each slice edge, a grey outer edge, a white centre and a black pin pointer at the top. Colours are in `src/lib/wheel.ts`.
- **One wheel everywhere.** The website's play wheel now uses the same drawing as the guest card and the owner's test wheel, so they always match. On the website the prize list under the wheel is hidden; the result line says what was won.

## Guests choose their messages per place, kind and channel (30 November 2026)

- **Why.** Karma asked that guests do not have to switch off all SMS or all push. A guest can say no to specials by SMS but yes by email, or yes to challenges by push.
- **How.** Each restaurant a guest joined has a "Your messages" box on its page in the guest area (`/me/restaurants/<place>#messages`). SMS and push can be switched on or off for that place. Under that, each kind of message (Specials, Offers, Challenges, Rewards, News) has a tick for SMS, push and email. Everything is ticked until the guest unticks it.
- **Stored.** Only the "no" answers are kept (`message_choice`, migration 0043). Owners pick the kind when they write a campaign. Old campaigns count as Offers.
- **Sending.** Who a campaign reaches (`campaign_audience_ids`) and the text sent when a push fails (`queue_sms_fallback`) now skip guests who said no to that kind on that channel. A STOP or a withdrawn SMS yes still stops every SMS.
- **Settings page.** The guest settings page now lists each place with a link to its messages box.

## Your page and card design are split (30 November 2026)

- **Your page** has everything guests see on the public page: the banner picture, the line under the name, the story, the area, the address and the opening hours. Live owners save a banner picture straight away (migration 0044, `restaurant_banner`, served at `/r/<place>/banner`). In the demo it is part of the draft and goes live on Publish.
- **Card design** has only the card: colours, stamps, the logo, the logo as stamps and fonts. Patron's own console still has everything in one place.
- **Banner size.** The browser shrinks the photo to at most 1600 pixels and saves WebP (or JPEG where WebP is not available), at most 1 MB. The server checks the file type by its first bytes.

## QR sign words (30 November 2026)

- Owners can change the big line, the small line and the bottom note on their QR signs. Empty boxes use our words. The words are kept on that device (not in the database yet) and go on the preview, the print and the PDF.
- Live owners now get the same printable signs as the demo, under the join link.

## Public page menu on phones (30 November 2026)

- Each part of the menu (for example Coffee, From the oven) sits in its own white box. On a phone, guests pick one part at a time from a row of buttons that stays at the top while they scroll, so the page does not become one long list. On a computer every part shows.

## Owner forms (30 November 2026)

- Opening hours: one tidy row per day with an Open switch and the two times side by side. The "Closed that day" button is gone; switch it off instead.
- Loyalty fold-outs have a clear arrow. Labels, hints and on/off switches use larger text. Yes-or-no questions sit in a soft box.
- Picture uploads are large dashed boxes with an icon, so they look like something to press. Drop-down lists use the program's own look everywhere.
- The guest pop-up on the Guests list is a proper card with the guest's numbers, how to reach them and a button to open the full profile.
- Demo editors (Your page, Card design, Loyalty) now start from the saved demo data. Before, after a page reload they started from the sample data, so publishing could undo earlier changes.

## One form layout system and faster page changes (30 November 2026)

- **Why.** Karma's screenshots showed boxes of different sizes side by side, labels that pushed boxes out of line, switches mixed in with boxes, plain browser drop-down lists and a pause of about 2 seconds when changing pages.
- **Form rules** (in `src/theme.css`, "Form layout system"): a label sits above its box and a hint below it; boxes in one row start on the same line even when a label runs onto two lines; numbers and dates get short boxes, sentences wide boxes, paragraphs the whole row; on/off switches always stack in their own list; notes take the whole row. Main buttons are as wide as their words, on the left, and full width on phones. Small row buttons are 44 pixels tall.
- **Drop-down lists** open as a white rounded list in the program's colours in Chrome and Edge (the browser's own customisable select). Safari and Firefox still show their own list; the closed box looks the same everywhere.
- **Your page words**: one line for the line under the name, the story across the whole row, then neighbourhood, kind of place and address in one row.
- **Prizes on the wheel** have one header row and one card per prize. **Menu items** show the price on its own and icon buttons. **Saved lists**, **team**, **guest profile** and **billing** rows use the same readable sizes.
- **Page changes.** Every page used to ask the server "demo or live?" two or three times before showing anything. The browser now asks once and remembers. A thin bar at the top shows while a page loads, so a click is answered straight away.

## Onboarding for owners and guests (1 December 2026)

- **What the research says** (Nielsen Norman Group on onboarding and tutorials, ProductLed on SaaS onboarding): slideshows and tours shown at first launch are skipped and forgotten; help works better in the screen where it is needed; keep it short, easy to hide and easy to find again; build a checklist around the first real result and start it with one step already done; ask only for what is needed to start.
- **Owners.** The home screen shows "Get your first guest stamped": seven steps that tick themselves from real data (restaurant made, menu, team, page, publish, QR sign up, first stamp). One next step is shown big with one button, a bar shows progress, and "Hide for now" shrinks it to one line that can be opened again. When everything is done it says "You are all set" once. Brand new owners see "Welcome to Patron." instead of "Welcome back". The restaurant setup form asks four things on one screen. The publish box no longer repeats the steps while the list is showing.
- **Guests (light).** The first time a guest opens a card, a short box under the card says how it works in three lines (show the card at the till, how many stamps for which reward, choose your messages) and "Got it". After that only a small "How your card works" link stays.
- No pop-ups, no tours, no database change. The hide choices are kept on the device.

## SMS setup from Patron's console, and a fix that made real texts work (4 December 2026)

- The SMS outbox page in the console now starts with an SMS setup panel: whether BulkSMS is connected, the credit left, whether delivery reports and STOP replies are on, and the sender name.
- "Connect SMS reports and replies" registers both report addresses with BulkSMS from the server, using the webhook secret the deploy keeps in Cloudflare. Nobody has to copy the secret. Running it again changes nothing; an old address of ours is updated, and other webhooks on the account are left alone.
- "Send me a test SMS" sends one text to a South African cellphone. Operators only, live app only, 5 an hour.
- Fix: the BulkSMS code called Workers' fetch as a method of the provider, which Cloudflare refuses ("Illegal invocation"). Every real text, campaign texts included, would have failed. Found by running the console against a stand-in BulkSMS. A test now uses a strict fetch so it cannot come back.

## Texts name the restaurant, R0.45 a text part, and a low credit warning (4 December 2026)

- South African networks do not allow sender names, so every restaurant's texts come from the same BulkSMS number and land in one conversation on the guest's phone. Every text now starts with the restaurant's name ("Mama's Kitchen: ..."), in plain characters and at most 20 of them, so it never makes a text cost more than the estimate. If the owner already starts with the name it is not repeated.
- The campaign estimate counts the longest possible name, so the credit held is never too small. The real charge is still the parts BulkSMS reports.
- One text part costs R0.45 (Karma, 4 Dec), the price on the website. Migration 0045 changes the three database functions that used 35 cents; the app constant and owner wording say R0.45.
- No STOP ALL (Karma: "stop is fine, stop all is a no no"). Texts and replies only mention STOP, which stops the restaurant that texted last. Guests can turn any restaurant off in their settings. The help answers, terms and privacy page no longer mention STOPALL.
- The console's SMS panel warns when BulkSMS credit is under 200, because every restaurant's texts stop when Patron's BulkSMS credit runs out. It also refreshes after a test text.

## Automatic messages (4 December 2026)

- The website promises "We miss you, birthdays and almost at your reward. They send themselves." The owner now switches each one on once on the Campaigns page, picks push (free), text or push first then text, and the wording. Defaults are off and push.
- Every morning the nightly job (08:00 SAST) makes one campaign per switched-on message for that day (code like MY261204, sent at 10:00), only when at least one guest fits. The normal sender does the rest, so consent, message choices, quiet hours, the weekly cap, the restaurant name at the start of texts and the credit ledger all apply unchanged.
- Who gets them: We miss you, last visit at least 14 to 90 days ago (owner picks), once per 60 days. Happy birthday, birthday today, once a year. Almost at your reward, 1 to 3 stamps away (owner picks) and not an empty card, once between two visits. Only messages from other days count, so a campaign never blocks its own push or text.
- Not enough credit: "Both" goes out as push only; text-only is skipped that day with a note in the activity log.
- Migration 0046 (auto_message table, save_auto_message, run_auto_messages, campaign_audience_ids with three new types). The app role can only read auto_message, and still cannot call campaign_audience_ids directly.
- Only on Growth and Done for you, as the website says. On Starter the owner can write the wording but not switch it on (`plan_required`), and the morning job skips Starter restaurants, so a restaurant moved down to Starter stops sending.

## Plans match the website (4 December 2026)

- Names and prices: Starter R399, Growth R749, Done for you R2,999 (invoiced, "Talk to us"). "Pro" is gone from the app. The database keeps its tier names (starter, managed, partner). A test checks the app's prices, free SMS and branches against the website's plan cards.
- Branches: 1, 3 and 5. Done for you was allowed 10 (migration 0047).
- Free SMS: 200 a month on Growth and 600 on Done for you, added as credit (45 cents a text) by the nightly job once per Johannesburg month. Growth only after a paid monthly payment in the last 40 days, so a trial gets none; Done for you always. Unused free SMS carry over (my choice: simpler and fair; easy to change).
- Locked on Starter, checked on the server when switching on: automatic messages, the spin wheel, challenges, bring a friend, double stamp days and streaks, guest levels, own guest lists, and campaign audiences other than everyone and guests you miss. The owner sees a plain sentence pointing to the Billing page.
- Moving a restaurant down to Starter switches those off in the database (trigger), keeping their settings for when it moves back up, with a note in the activity log (my choice).
- Not yet: the campaign editor still offers the Growth audiences on Starter and refuses on save; marking them in the editor is a small follow up.

## Real guests give their birthday, and see their level (5 December 2026)

- No live screen saved a birthday before, so birthday treats, birthday-month campaigns and the automatic birthday message found nobody on real accounts. Guests can now add it (day and month, never the year) on the join form, or on their card if it is missing. It is saved to their login, so every restaurant they join can use it.
- Set once (migration 0048, `set_my_birthday`): it cannot be changed afterwards, so it cannot be moved around to collect more birthday treats. Changing it goes through Patron's team. My choice; easy to relax.
- "Not now" on the card hides the question on that phone. The join form only asks when the birthday is missing.
- The real card shows the guest's level (New face, Regular, VIP) and visits to the next one, from valid visit stamps in the last 90 days, the same rule as the demo. Only on Growth and Done for you, since levels are a Growth feature.

## Restaurants write their own automatic messages, within a limit per plan (5 December 2026)

- Each restaurant keeps a list of automatic messages (migration 0049). Start from a ready-made one (We miss you, Happy birthday, Almost at your reward, Welcome, Your reward is waiting) or from scratch, and change the name and every word. Several of the same kind are fine, for example We miss you at 21 days and again at 60.
- Two new triggers: Welcome (1 to 14 days after joining, once; guests who joined long before it was switched on are left alone) and Your reward is waiting (an unused, unexpired reward 3 to 30 days old, once per reward).
- Each guest's waiting period is counted per message, not per kind.
- Running at once: Starter 0, Growth 3, Done for you 10 (`plan_limit.max_auto_messages`; my numbers, easy to change). Checked when switching one on, and again every morning, so after a move down only the oldest that fit keep running. Off ones can always be saved.
- Each day's campaign has its own code: A, five characters of the message's id, then the date.
- The campaign editor on Starter marks the Growth groups "(Growth)" and does not let them be picked; a link that asks for one falls back to Everyone. The server still checks.

## Real numbers measure what their labels say, and which offers brought guests back (5 December 2026)

Karma asked that every insight and report be connected to something that really measures that thing. An audit of the live owner screens found:

- **Visits counted bonus stamps.** Insights (visits, guests who visited, came back, the CSV), the overview (today, weekly chart, returning guests) and the guest profile counted every stamp, so a double stamp day showed one visit as two, and referral or challenge stamps showed as visits. They now count only real visits (`stamp_event.reason = 'visit'`, valid). The overview card is now "Visits today".
- **Campaign list kept the estimate after sending.** It now shows the guests the campaign actually reached once sent.
- **"Delivered" meant sent.** Push messages never get a delivery report, so the overview's last campaign and the results page now say "got it" (sent or delivered), with texts confirmed delivered by the network shown separately.
- Left as they were, because they already measure what they say: rewards earned and waiting, special uses, spin results, SMS credit, the operator's SMS outbox counts.

Which offers brought guests back (Insights, Offers tab, and each campaign's results page):
- Per sent campaign, and per automatic message across its days: guests who got it, guests who came back for a real visit within 7 days of their own message, codes used at the till (not reversed), cost, and cost per guest who came back. "Still counting" until 7 days after the last send.
- Specials used at the till in the range, with how many guests.
- The screens say plainly that coming back within 7 days shows timing, not proof that the message caused the visit.

## Patron's console: overview, restaurant health and working in an account (5 December 2026)

- The live console opens on a new Overview page: what is waiting (overdue payments, low BulkSMS credit, many failed messages, top ups to check, campaigns waiting, unpaid invoices), the restaurants that may need help, and platform numbers for the last 30 days against the 30 before (restaurants by status and plan, plan income, money received, guests, real visits, rewards, campaigns, texts, app notifications, failures, BulkSMS credit). The demo console still opens on the restaurants list.
- The menu is grouped (Restaurants, Inbox, Messages) with counts beside Restaurants (may need help), Approvals and Credit (top ups to check). The counts may be a minute old.
- "May need help" flags are worked out in src/lib/ops-health.ts so they are easy to read and change: not live after 7 days, no visits in 14 days, visits down 30% or more (with at least 10 before), under 20 guests after a month, Growth or Done for you with no offers in 30 days, payment overdue, credit low while text automatic messages are on, owner not signed in for 3 weeks. Closed restaurants are never flagged. Visits always mean real visits, never bonus stamps.
- Each restaurant's page shows its health, 12 weeks of visits, what it has set up, its offers with how many got them and came back within 7 days, sign ins, and a plain words timeline of its activity log.
- Patron's team can work inside a restaurant's account for up to 4 hours, as its manager, with a reason. Start and end are in the restaurant's activity log with the reason. A bar on every owner screen says so, with a way back. When time is up the next request turns the login back into an operator. While inside, guests' numbers stay hidden.
- A campaign made while working inside an account waits for the owner. Only the owner can approve it, never Patron (not inside the account, not from the console). Approving a waiting campaign now schedules it (before, approval only recorded who approved). The owner can also cancel a waiting campaign, and rejecting one from the console now gives back the credit it held.
- Plan income uses today's prices from the site's plan cards (Done for you at its "from" price). Custom plans are not counted.

## The name is reTable (13 December 2026)

- Karma and his partner chose reTable. Every word guests, owners and staff see now says reTable (APP_NAME in src/config/app.ts, brand in src/lib/patron.ts). The wordmark is written "reTable." with a small r.
- Code names, file names, cookie names and the database stay as they were (patron_*), so nobody is signed out and no data moves.
- The web address is not bought yet. Placeholder contact details now say retable.example, and the marketing screenshot shows retable.co.za. Change both when the address is real.

## Plans from Free up, and till phone limits (18 December 2026)

- No free trial. Instead a small Free plan: the standard reTable card, up to 50 guests, page and menu, the till, the guest list, email offers, 1 till phone and 1 branch, and "Powered by reTable" on the card. No setup fee. Owners who sign themselves up start on Free.
- Past 50 guests on Free nothing stops at the till. The owner sees a note on every screen asking them to move up.
- Starter (R399) adds the owner's own card design and logo, no guest limit, specials, phone alert offers, 2 till phones. No SMS on Starter.
- Growth (R749) adds SMS from reTable's shared number (200 free a month), every guest group, up to 3 automatic messages, the spin wheel, challenges, bring a friend, levels, bonus stamps, offer results, 5 till phones, 3 branches.
- Done for you (R2,999) adds the done for you work, 600 free SMS, up to 10 automatic messages, 10 till phones, 5 branches, and its own SMS number on request at cost.
- Email offers are on every plan (Karma, 18 Dec). They are not built yet: they wait on the domain and Resend.
- What each plan includes lives in src/config/plan-rules.ts. The database keeps its own copy of the numbers it enforces (plan_limit: branches, till phones, automatic messages, texts). A test checks the website, the rules and the database agree.
- Till phones: every paired phone is a row (till_device). Pairing goes through pair_till, which refuses at the plan's limit before using the code. Owners see and remove phones on the Team page; a removed phone stops on its next action. Phones paired before this change have to pair again once.
- Moving down a plan switches off what the new plan lacks: Growth tools (as before), specials on Free, waiting text campaigns (credit given back), and till phones over the limit (the ones used longest ago go first).
- Lekka was looked at again for what comes with each plan, not its prices. Taken from it: a free plan capped by guests, the guest list and visit history even on free. Not taken: charging per staff login (we limit till phones instead).
- Not populating the site with restaurants from other sites. reTable stays focused on restaurants' own systems before any guest-facing marketplace.

## Website menu, Find hidden, shorter plan cards (18 December 2026)

- The top menu is For diners, For businesses (a menu with Overview, How it works, Pricing, Case studies, FAQ), Log in and Talk to us. Pricing moved into the For businesses menu. On phones the business pages are grouped under a "For businesses" label.
- The Find a restaurant page is hidden: /find sends visitors to the home page, and nothing links to it. The page stays in the code for later. Links that pointed to it now go to How it works, Ask for a place or the home page. The food tiles on the home page are no longer links.
- Plan cards: Free is the first of four cards, and every card shows only its main lines. The compare table has everything, in groups, with equal plan columns. On a computer the plan names stay at the top while you scroll the table; on a phone the table scrolls sideways with the row names fixed on the left and the plan names repeated under each group.

## No founding offer (18 December 2026)

- Karma asked for the "our first 3 restaurants" founding offer to go. It is gone from the pricing page, the business page, the FAQ and the case studies page, and the founding prices are gone from the pricing data. Every restaurant pays the normal prices.
- The last free trial lines (FAQ and the help bubble) now describe the Free plan instead.

## Timed jobs that let the database sleep (19 December 2026)

- Neon's free plan has 100 compute hours a month and the database only sleeps after 5 minutes without a query. The sending job ran every minute, so the database never slept and used the whole month's hours by 19 December.
- Sending now runs every 15 minutes, only from 08:00 to 19:45 South African time (quiet hours hold messages until 08:00 anyway), and settling runs in the same job. The morning job at 08:00 is unchanged. Each run keeps sending batches while there is work (up to 10 batches or about 20 seconds), so big campaigns still finish quickly.
- "Send now" campaigns start straight away: creating one runs one sending pass at once. A scheduled time goes out within 15 minutes of it.
- At night the database now sleeps. Expected use: about 1 compute hour a day for the timed jobs, plus real use.

## Timed jobs paused until 1 January 2027 (19 December 2026)

- Karma chose to let the database pause rather than pay for more Neon hours this month. To make the last free hours last for testing, the timed jobs (sending every 15 minutes, settling, the 08:00 morning job) do nothing until 1 January 2027 00:00 UTC, when Neon's allowance resets. They start again on their own, with no deploy (TIMED_JOBS_PAUSED_UNTIL in src/lib/cron-schedule.ts).
- While paused: "Send now" campaigns still go out at once. Scheduled campaigns, monthly free SMS and automatic messages wait until the jobs start again.

## Guests confirm their number, and the welcome treat waits for it (19 December 2026)

- Guests could type a fake number to get a treat. Now an owner can name a welcome treat (Loyalty, Rewards tab, "Welcome treat", for example a free soft drink). It only lands on a guest's card once they confirm their mobile number with a 6 digit code we text them.
- reTable pays for the code text on every plan (Karma's decision). It never comes out of the restaurant's SMS credit. Every code sent is logged in phone_check_send so the cost can be counted (about R0.45 each).
- The number is confirmed once per login, for every card. A guest who has already confirmed gets the treat as soon as they join a new place.
- One treat per number per restaurant, kept by a hash of the number, so deleting a login and joining again gives nothing.
- Limits: the code works for 10 minutes and 3 tries; one code a minute and 5 a day per guest.
- The treat is a normal reward (source "welcome", valid 30 days), so the till shows it like any other reward.
- Migration 0054. The live app must not be deployed before 0054 is on the database: joining calls give_welcome_treat.

## No free plan, and free resources for owners instead (19 December 2026)

- Karma does not want a free service: reTable is a tool made for restaurants, and the owners we want are the ones willing to pay. So there is no Free plan. The plans are Starter (R399), Growth (R749) and Done for you (R2,999), each with the R300 setup once, month to month.
- New owners start on Starter. Migration 0053 changes the database default to Starter, moves any restaurant left on Free to Starter, and the sign-up function now makes Starter restaurants. The Free rules stay in the code only as the safe answer for an unknown plan.
- Starter still has no SMS. Email offers and phone alerts are on every plan.
- In place of a free service there are free guides and tools at /resources (in the For businesses menu): what a returning guest is worth, ideas for the quietest day, how to bring regulars back, a five minute team guide for the till, and a printable counter sign with a space for the QR code.

## Deploying the live app from GitHub (3 December 2026)

- Claude has no access to Cloudflare, and secrets must never pass through chat. So the live app is deployed by a GitHub button, "Deploy live app" (`.github/workflows/deploy.yml`), the same way the database is updated.
- It runs from main only, builds with the production settings (`CLOUDFLARE_ENV=production`) and deploys the Worker `patron-production`.
- The first run makes the secrets nobody needs to see (login secret, PIN pepper, scan secret, cron and webhook secrets) and gives the restricted `app_user` a new random database password. They live only in Cloudflare. Later runs keep them, because changing the PIN pepper would break every staff PIN.
- Keys from outside services (push, PayFast, BulkSMS, email, Google) are copied from GitHub secrets on every run, when they are set.
- Until there is a domain the app runs on the free workers.dev address. Running the button with the new address in the box switches it over.
- The plain settings `DATA_MODE=live` and `APP_ENV=production` are in `wrangler.jsonc`.

## Owners sign themselves up, and nothing floats over content (3 December 2026)

- The sign-up page has two choices: "I collect stamps" (guests, with a mobile number) and "I own a restaurant" (`/signup?as=owner`: name, email and password only, then "Set up your restaurant" and Getting started). The Starter and Growth buttons on the pricing page and "Start free" on the business page lead there. Done for you still starts with Talk to us.
- Buttons always have space before and after the text, fields and lists around them. A check that measures every screen (demo, guest, owner, till, console, website, phone and computer) found the spots that touched; they are fixed. Tabs that sit side by side on purpose are left as they are.
- The Help button no longer floats over forms and text on the website: it sits at the end of each page (the footer also has a Help column). The WhatsApp button on the business page is a normal button under the form.

## Push keys are made by the deploy, and the app reads them at run time (3 December 2026)

- The "Deploy live app" workflow makes the push key pair the first time it runs, if GitHub does not already hold one and Cloudflare has none. It never replaces keys that exist, because new keys would switch off notifications on every phone that already turned them on.
- The contact address sent with each push is the app's own address.
- The browser gets the public key from the server when the build has none (`getPushPublicKeyFn`), so the keys never have to be added to GitHub by hand. A key baked into the build still wins.
- When a phone refuses to turn on notifications, the guest sees plain words instead of the browser's own error.

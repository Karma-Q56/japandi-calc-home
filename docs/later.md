# Things to do later

Started 29 November 2026. What the founder wants, and what the website already says but the app
cannot do yet.

## Build before the website goes live

The public website describes these, so they must work before anyone can read it.

- [x] Automatic messages: we miss you, birthdays and almost at your reward, on Growth and Done for you (4 Dec). Own wording, from scratch, welcome and reward waiting, 3 or 10 running by plan (5 Dec).
- [x] New plan names and prices in app billing (4 Dec).
- [x] SMS at R0.45 in the app (4 Dec).
- [x] Free SMS each month: 200 on Growth, 600 on Done for you (4 Dec).
- [ ] Email offers.
- [x] Lock features by plan, and 5 branches on Done for you (4 Dec). Growth groups marked in the campaign editor on Starter (5 Dec).
- [x] Show which offers brought guests back on real accounts (5 Dec).
- [x] A way for Patron to work inside a restaurant's account (custom card design and Done for you) (5 Dec).
- [x] Collect birthdays when a real guest joins, or later on their card (5 Dec).
- [x] Show the guest's level on the real card, on Growth and Done for you (5 Dec).
- [ ] Try a real SMS (done 4 Dec), a real phone alert and a real card payment.
- [ ] Comparison blog post: lawyer check, check the other companies' prices again, then mark it reviewed.
- [ ] Each restaurant texts from its own number or sender name, not one shared number. Karma will move provider if needed (5 Dec).
- [ ] Card payments switched on with the chosen gateway (PayFast or Paystack), then one real payment.
- [x] Free trial taken off everywhere; a small Free plan instead (18 Dec). Free plan taken off too; owners start on Starter (19 Dec).
- [x] Free resources page for owners: worth of a returning guest, quiet day ideas, regulars, team and till, printable counter sign (19 Dec).
- [ ] Check that guest phone numbers and emails are real (see "Real guest numbers and emails" below). Needs a decision on who pays for the check text.
- [ ] Email working (password reset first, then email offers). Waits on the name and a sending service.
- [ ] Terms and privacy pages: replace the draft wording ("needs lawyer review") and get the consent wording checked.
- [ ] The final name and a real web address instead of patron-production.patron-app.workers.dev.
- [ ] Full test run with Karma's partner, start to finish, on the live site.

## Wanted, build later

- [ ] Suggested messages a restaurant can send. The demo suggests one on a new offer; real accounts get one starting line.
- [ ] Ask guests for a Google review.
- [ ] Links to the restaurant's social media on its page.
- [ ] Yearly plan with a discount. Needs a yearly choice at checkout and a database change for yearly renewal.
- [ ] Much more card customising.
- [ ] NFC tap tags that open the restaurant's page. Stamps still need a staff PIN. Maybe.

## Discovery: "Fresha, but for restaurants" (Karma's idea, 4 Dec)

The goal: one place where people find restaurants across the country. Guests use it for free, and the restaurants that pay get the loyalty tools. Build this after launch, apart from step 1.

1. [ ] **Labels (Karma, 5 Dec).** The restaurant picks its cuisines itself, several at once, by typing and choosing from suggestions that add as tags (like adding skills on LinkedIn); it can add one that is not in the list. Vibe labels (date night, live music, family friendly, outdoor seating, cheap eats and so on) are not chosen by the restaurant: guests add them after a visit, and a vibe shows on the restaurant once enough guests agree.
2. [ ] **"Where should we eat?" spinner.** Spin across everything near you, or pick a cuisine or vibe and spin inside it. Filters for area, price and open now, so it never lands on a closed place or one an hour away. When it lands on a Patron restaurant, show "you earn stamps here". Reuse the prize wheel we already have.
3. [ ] **Discovery sections.** Search by area like today, plus quick sections such as Date night and For the music heads, built from the vibe labels.
4. [ ] **Listings for restaurants that have not joined.** Shown as info only, with no plan. Each page has "Is this your restaurant? Claim it" and a way to ask for removal, and guests can report a place that has closed. This also helps sell: "47 people looked at your page last month."
5. [ ] **Where the listings come from (decide before building).** Do not copy from Google Maps: it breaks Google's terms, and the paid Google Places service limits what we may store. OpenStreetMap is free to reuse with credit, but its South African restaurant coverage is patchy. Start with OpenStreetMap plus places Karma and his partner add, then owner claims. No copied photos. Get the data and privacy rules checked by someone qualified before doing this at scale.

6. [ ] **Booking a table (Karma, 4 Dec).** Guests book a table on the restaurant's Patron page or from discovery (it fits Date night well). The owner sees today's bookings, and can accept, decline or mark a no-show. The guest gets a reminder by SMS or push. Decide with Karma: a deposit for busy nights, whether a booking that is honoured earns a stamp, and whether booking is for paying restaurants only.

Order: labels at sign-up, then spinner and discovery with members only, then listings for restaurants that have not joined. Note: Yoco launched Yoco Loyalty in 2026 for independent businesses, so discovery is one way Patron can stand apart.

## Known problems

- [ ] In the demo, the link that signs you in and opens the till sometimes lands on the log in page, so one browser test fails now and then. It happens on the version before website version 4 too.

## Decide before building

- What happens when a free trial ends without payment. Suggested: offers stop, full cards can be claimed for 30 days, and the guest list and stamps are kept for 90 days.

## Skipped for now

- AI advice.
- Afrikaans.

## Flaky database test: spin wheel "only a try again slot is left" (found 29 Nov)

`src/test/db/spin-wheel-limits.db.test.ts` spins up to 30 times hoping to win a prize with 1 in 10 odds. About 1 run in 24 it never wins and the test fails. It passed 3 times in a row when run again. Fix later by giving the test guest more spins or a fixed draw.

## Messages and pictures (30 Nov)

- Migrations 0043 (guest message choices) and 0044 (page banner picture) were applied to preview and production on 1 December 2026 with the Update database button, run from `claude/website-v4`, and checked afterwards.
- Email: guests can tick or untick email, but Patron does not send email campaigns yet and there is no email consent wording. The choices are kept for later.
- Live push campaigns reached nobody before, because nothing ever set a guest's push yes on their card. The new SMS and push switches on the guest's place page record that yes (with the words shown, in `consent_event`).
- QR sign words are kept per device. Move them to the database if owners want them on every device.
- The demo public page logs a "hydration" warning when the saved demo data differs from the sample (for example a new banner). The page still shows the right thing. It happened before too.
- The owner Getting started list remembers "Hide for now", "Close" and "I already put it up" on that device only. Move them to the database if owners use several devices.

## Patron's own console (operator section) (asked 3 Dec)

- Karma asked to be reminded once the go-live setup (hosting, push, payments, email, SMS) is done: the operator console (`/ops`) has had little work compared with the owner and guest sides. Plan it with Karma before building.

## Real guest numbers and emails (Karma's idea, 19 Dec)

Problem: guests can type a fake number or email to get the treat, and then the restaurant has nobody to message.

Proposal (not built yet):
- The welcome treat (a free drink or starter) is the reason to give a real number. When a guest joins, the treat is locked. We text a short code to the number. The till unlocks the treat only when the guest shows that code, so a fake number gets no treat.
- Email: once Resend is set up, we send a "tap to confirm" link. The guest list marks numbers and emails as checked or not, and offers only go to checked ones.
- Limits so the check is not abused: one code per number per restaurant, at most 3 tries, and a short wait between resends.
- Starter has no SMS, so the check text is the open question: either reTable pays for it (about R0.45 a guest) on every plan, or it comes out of the restaurant's SMS credit, or Starter uses email confirm only. Karma to decide.

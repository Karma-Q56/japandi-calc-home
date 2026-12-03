# Things to do later

Started 29 November 2026. What the founder wants, and what the website already says but the app
cannot do yet.

## Build before the website goes live

The public website describes these, so they must work before anyone can read it.

- [ ] Automatic messages: we miss you, birthdays and almost at your reward. **Remind the founder about this one.**
- [ ] 30 day free trial on Starter and Growth, with no free SMS until the first paid month.
- [ ] New plan names and prices in app billing. The app still shows Growth at R1,200 and a plan called Pro.
- [ ] SMS at R0.45 in the app. The app still charges 35 cents.
- [ ] Free SMS each month: 200 on Growth, 600 on Done for you.
- [ ] Email offers.
- [ ] Lock features by plan. Only the branch limit is enforced, and it allows 10 on the top plan where the website says 5.
- [ ] Show which offers brought guests back on real accounts (only the demo does).
- [ ] A way for Patron to work inside a restaurant's account (custom card design and Done for you).
- [ ] Collect birthdays when a real guest joins.
- [ ] Show the guest's level on the real card.
- [ ] Try a real SMS, a real phone alert and a real card payment.
- [ ] Comparison blog post: lawyer check, check the other companies' prices again, then mark it reviewed.

## Wanted, build later

- [ ] Suggested messages a restaurant can send. The demo suggests one on a new offer; real accounts get one starting line.
- [ ] Ask guests for a Google review.
- [ ] Links to the restaurant's social media on its page.
- [ ] Yearly plan with a discount. Needs a yearly choice at checkout and a database change for yearly renewal.
- [ ] Much more card customising.
- [ ] NFC tap tags that open the restaurant's page. Stamps still need a staff PIN. Maybe.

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

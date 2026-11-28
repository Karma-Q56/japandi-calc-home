# Walkthrough test findings (D29), 28 November 2026

Two rounds on the same day. Round 1 swept every screen. Round 2 ran the live stories that
round 1 left out.

## In plain words
The main jobs work in demo and live: sign up, publish, join, pair the till, stamp, use an
offer code, campaigns, spin wheel, birthday reward, bring a friend and billing pause.
The walk found real bugs. The worst ones are fixed (list below). Two things are still
missing on the live guest card: a code the till can scan, and the guest's tier. Read
"Not tested" before treating anything as proven.

## How it was run
| Mode | Screens | Button presses | Text and file boxes | Drop-down choices | Links followed |
|---|---|---|---|---|---|
| Demo (built app) | 88 | 584 | 174 | 372 | 44 |
| Live (throwaway local database) | 65 | 354 | 138 | 195 | 41 |

Each screen was opened narrow and wide. Boxes were filled with very long, strange and wrong
values. Live flows followed step by step: owner sign up and setup, menu, card rules and
design, staff, pairing code, publish, special, guest join, till pairing, wrong PIN, stamp,
second stamp too soon, offer code (wrong, right, twice), guest card after stamps, operator
sign in, operator feedback note and idea status.

## Fixed during this test
| Severity | Mode | Where | What went wrong |
|---|---|---|---|
| Blocker | Live | Operator, Feedback and Ideas | No note, status or picture could ever be saved or opened |
| Major | Demo | Loyalty | A very large or negative stamp number crashed the whole screen |
| Major | Live | Loyalty tabs, challenges, referrals, operator screens, till | A value out of range left the screen stuck with no message |
| Major | Live | Challenges | Pause and Save did not update the list until the page was reloaded |
| Major | Live | Specials | An ended special showed as Paused and still offered Restart |
| Major | Live | Specials | End had no "are you sure" step |
| Major | Demo | Demo status | Many links opened an error page |
| Minor | Demo | Branches | An empty form said only "Something went wrong" |
| Minor | Demo | Forgot password | Asked the server although the demo has no accounts |
| Minor | Both | Public page | Hours were written with dashes |
| Minor | Live | Find and till search | Very long text was not stopped in the box |

## Round 2: live stories
| Story | Result |
|---|---|
| Credit top up asked by owner, confirmed by operator | Works |
| Saved list, then a campaign to each of the 7 audiences | Counts and held credit correct after the list fix |
| Cancel a campaign | Works, credit released |
| Bring a friend, new guest joins from the link while signed out | Works, both get the bonus |
| Spin wheel: set up, test, guest spins, reward redeemed and undone at the till | Works |
| Birthday reward (bonus stamp) on a visit | Works |
| Tiers: owner publishes | Saves. The live guest card shows no tier |
| Billing: missed payment, 7 days, pause, operator marks paid, invoice | Works |
| Reset PIN, till sign out, unpair, owner, operator and till log out | Work |

## Fixed in round 2 (checked again afterwards)
| Severity | Mode | Where | What went wrong |
|---|---|---|---|
| Blocker | Live | Guests, Lists | No way to put a guest on a saved list, so lists stayed empty |
| Major | Live | Till | A bonus stamp made the till refuse the guest's real visit as too soon (database change 0042) |
| Major | Live | Guest card | The card failed to draw on the server when bring a friend was on |
| Minor | Both | Till | Unpair had no "are you sure" step |
| Minor | Both | Till, Look up | An empty search said nothing |
| Minor | Both | Operator home | Showed "Not built yet, demo data" instead of the restaurants list |
| Minor | Live | Guest card, Copy link | Nothing was said if the phone refused to copy |

## Still open
| Severity | Mode | Where | What happens |
|---|---|---|---|
| Major | Live | Guest card | No member code or QR code, although the till offers to scan the card. Staff can only search by phone number |
| Major | Live | Guest card | No tier is shown, although the owner is told guests will see it |
| Minor | Live | Guest card | Bonus stamps are listed under Recent visits and counted as visits |
| Cosmetic | Live | Loyalty tabs | Opening Spin from Tiers leaves the address on Tiers, so a reload goes back |
| Cosmetic | Live | Billing | Some dates show as numbers (2026-12-15) |
| Cosmetic | Live | Operator restaurant page | After the 7 days end it still says "in the 7 day grace period" beside "Campaigns are paused" |
| Minor | Both | Suggest a place | If the hidden anti-robot box is filled (a robot, or some autofill tools), the thank you page says "undefined asks" |
| Minor | Live | Home and QR, Copy link | If the browser refuses to copy, nothing is said |
| Minor | Live | Menu, "Write and publish a special" | Opens the Campaigns tab, one tap away from Specials |
| Minor | Demo | Menu | "Move up" on the first item can be pressed and does nothing |
| Minor | Live | Join | There is no birthday box on the live join form |
| Cosmetic | Demo | Branches | Sample addresses repeat the suburb |

## Not tested and why
| What | Why |
|---|---|
| Real SMS, email, Google sign in, push messages, PayFast | The outside accounts are not connected |
| Camera scanning at the till | The test machine has no camera |
| Printing the QR layout | The test browser has no printer |
| Campaigns actually going out | No SMS or push account is connected. Database tests cover the rules |
| Dish challenge, visit challenge and mystery reward as live guest stories | Not walked. Screens and buttons were swept in round 1 |
| Referral, spin and tier stories in demo mode | Round 2 was live only |
| PayFast payments | Not connected. The missed payment was set up directly in the test database |
| A repeatable GitHub job for this walk, and a row for every single control | Left out to save usage. The D29 brief still describes it if it is wanted |

## Noise that is not a product bug
Fonts from the internet could not load on the test machine. Custom switches are drawn over
their tick boxes, so the test tool could not click the hidden box (tapping the switch works).
The "Demo with sample data" pill seen in live was the developer server only: the built app
hides it.

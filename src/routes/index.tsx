import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Gift,
  MessageSquare,
  QrCode,
  Stamp,
  Users,
} from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import {
  Closing,
  Cta,
  FaqList,
  Phone,
  Points,
  PriceCards,
  SectionHead,
  Steps,
} from "@/components/patron/site/ui";
import { SendScreen, TillScreen } from "@/components/patron/site/screens";
import cafeHero from "@/assets/cafe-hero.jpg";
import dish from "@/assets/dish.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Patron: stamp cards for places you love" },
      {
        name: "description",
        content:
          "A stamp card on your phone for local cafes, bakeries and restaurants. No app and no paper. Restaurants use it to bring guests back.",
      },
      { property: "og:title", content: "Patron: stamp cards for places you love" },
      {
        property: "og:description",
        content: "Eat out and earn treats. Run a restaurant and bring guests back.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const steps = [
  {
    title: "Scan the code",
    text: "Point your phone at the sign on the counter. Make one free account. You are in.",
  },
  {
    title: "Get a stamp",
    text: "Pay as normal. The staff add a stamp. You see it on your phone right away.",
  },
  {
    title: "Fill your card",
    text: "Every visit gets you closer. You always know how many are left.",
  },
  {
    title: "Enjoy your treat",
    text: "Full card? Show it at the till and get your reward.",
  },
];

const guestPoints = [
  {
    icon: Stamp,
    title: "No paper",
    text: "Your cards live on your phone, so you cannot lose them.",
  },
  { icon: Gift, title: "Free treats", text: "Fill a card and get something free." },
  {
    icon: BellRing,
    title: "Quiet phone",
    text: "A place can only send you offers if you say yes.",
  },
];

const ownerTools = [
  {
    icon: Users,
    title: "Your guest list",
    text: "See who joined, who came back and who you have not seen.",
  },
  {
    icon: MessageSquare,
    title: "Offers",
    text: "By phone alert, email or SMS, to guests who said yes.",
  },
  {
    icon: BellRing,
    title: "Automatic messages",
    text: "We miss you, birthdays and almost at your reward. They send themselves.",
    from: "Growth",
  },
  {
    icon: CalendarDays,
    title: "Quiet days",
    text: "Choose your slow day and send a special for it.",
  },
  {
    icon: Gift,
    title: "Games",
    text: "A spin wheel, challenges and rewards for bringing a friend.",
    from: "Growth",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "Simple numbers",
    text: "Visits, new guests and rewards.",
  },
  { icon: QrCode, title: "One QR code", text: "Your menu, specials and sign up in one place." },
  { icon: Stamp, title: "A fast till", text: "Big buttons and a PIN for each staff member." },
];

const faqs = [
  [
    "Do I need an app?",
    "No. Your card opens in your phone's web browser. There is nothing to download.",
  ],
  ["Does it cost money to join?", "No. It is free for guests."],
  ["How do I get a stamp?", "Show your card at the till after you buy. The staff add the stamp."],
  [
    "I own a restaurant. What do I get?",
    "Your own stamp card, a list of your guests, simple numbers and offers by phone alert, email and SMS.",
  ],
] as const;

function HomePage() {
  return (
    <MarketingShell>
      <section className="q-hero">
        <img className="q-hero-photo" src={cafeHero} alt="" width={1920} height={1024} />
        <div className="mk-wrap q-hero-copy">
          <h1>A stamp card that brings guests back.</h1>
          <p className="mk-lede">
            Guests keep it on their phone. No app and no paper. You see who came back, and you
            invite the ones you miss.
          </p>
          <div className="mk-actions">
            <Cta href="/contact">Get it for my place</Cta>
            <Cta href="/find" tone="line">
              Find a place
            </Cta>
          </div>
          <p className="q-hero-note">30 days free on Starter and Growth.</p>
        </div>
      </section>

      <section className="mk-section" id="how-it-works">
        <div className="mk-wrap q-sidehead">
          <SectionHead
            kicker="How it works"
            title="Four easy steps."
            text="The same for every guest, every visit."
          />
          <Steps items={steps} />
        </div>
      </section>

      <section className="mk-section mk-band" id="places">
        <div className="mk-wrap q-split">
          <img
            className="q-photo q-after"
            src={dish}
            alt="A pan of eggs in tomato sauce with bread"
            width={896}
            height={1120}
            loading="lazy"
          />
          <div>
            <SectionHead
              kicker="For guests"
              title="For the spot around the corner."
              text="Cafes, bakeries, restaurants and takeaways. We are starting in Johannesburg."
            />
            <Points items={guestPoints} />
            <div className="mk-actions">
              <Cta href="/find">Search places</Cta>
              <Cta href="/suggest" tone="line">
                Ask for a place
              </Cta>
            </div>
            <a className="mk-link" href="/for-diners">
              How it helps guests <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="mk-section" id="for-owners">
        <div className="mk-wrap">
          <SectionHead
            kicker="For restaurants"
            title="Easy to run, even on a busy day."
            text="Your staff add stamps. You see your guests and invite them back."
          />
          <ul className="q-walk">
            <li>
              <div>
                <h3>A till your staff learn in minutes</h3>
                <p>Each person has a PIN. They find the guest and tap Add stamp.</p>
              </div>
              <div className="q-panel" aria-hidden="true">
                <Phone>
                  <TillScreen />
                </Phone>
              </div>
            </li>
            <li>
              <div>
                <h3>Invite back the guests you miss</h3>
                <p>Pick who to invite and write your offer. You see the cost before you send.</p>
              </div>
              <div className="q-panel" aria-hidden="true">
                <Phone>
                  <SendScreen />
                </Phone>
              </div>
            </li>
          </ul>
          <p className="mk-small">The names and numbers in the pictures are examples.</p>
          <Points items={ownerTools} wide />
          <div className="mk-actions">
            <Cta href="/for-business">See what owners get</Cta>
          </div>
        </div>
      </section>

      <section className="mk-section mk-band" id="prices">
        <div className="mk-wrap">
          <SectionHead
            kicker="Prices"
            title="Pick your plan."
            text="Pay month by month. No long contract."
          />
          <PriceCards short />
          <div className="mk-actions">
            <Cta href="/pricing" tone="line">
              See everything in each plan
            </Cta>
          </div>
        </div>
      </section>

      <section className="mk-section" id="questions">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead kicker="Questions" title="Quick answers." />
          <div>
            <FaqList items={faqs} />
            <a className="mk-link" href="/faq">
              All questions <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <Closing
        title="Come back soon."
        text="That is the whole idea. Start with a stamp card."
        actions={
          <>
            <Cta href="/contact">Get it for my place</Cta>
            <Cta href="/find" tone="line">
              Find a place
            </Cta>
          </>
        }
      />
    </MarketingShell>
  );
}

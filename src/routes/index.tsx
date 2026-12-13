import { createFileRoute } from "@tanstack/react-router";
import {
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
import { GiftArt, SignArt, StampToolArt } from "@/components/patron/site/art";
import { PlayCard } from "@/components/patron/site/PlayCard";
import {
  Closing,
  Cravings,
  Cta,
  FaqList,
  Phone,
  Points,
  PriceCards,
  SectionHead,
  Tickets,
} from "@/components/patron/site/ui";
import { SendScreen, TillScreen } from "@/components/patron/site/screens";
import cafeHero from "@/assets/cafe-hero.jpg";
import dish from "@/assets/dish.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "reTable: free treats from places you love" },
      {
        name: "description",
        content:
          "A stamp card on your phone for local cafes, bakeries and restaurants. No app and no paper. Restaurants use it to bring guests back.",
      },
      { property: "og:title", content: "reTable: free treats from places you love" },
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
    title: "Scan the sign",
    text: "Point your phone at the sign on the counter and make one free account.",
    Picture: SignArt,
  },
  {
    title: "Collect stamps",
    text: "Pay as normal. The staff add a stamp and you see it right away.",
    Picture: StampToolArt,
  },
  {
    title: "Enjoy your treat",
    text: "Full card? Show it at the till and get your reward.",
    Picture: GiftArt,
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
      <section className="w-hero">
        <div className="mk-wrap w-hero-grid">
          <div className="w-hero-copy">
            <h1>Free treats from places you love.</h1>
            <p className="mk-lede">
              Get a stamp each time you visit. Fill your card and something tasty is on the house.
              No app and no paper.
            </p>
            <div className="mk-actions">
              <Cta href="/find">Find a place</Cta>
              <Cta href="/for-business" tone="line">
                I own a place
              </Cta>
            </div>
            <p className="w-hero-note">Owners: Starter and Growth are free for 30 days.</p>
          </div>
          <div className="w-stage">
            <img
              className="w-stage-photo"
              src={cafeHero}
              alt="A coffee and a croissant on a cafe table beside a phone"
              width={1920}
              height={1024}
            />
            <PlayCard />
          </div>
        </div>
      </section>

      <section className="mk-section" id="cravings">
        <div className="mk-wrap">
          <SectionHead
            title="What are you in the mood for?"
            text="Cafes, bakeries, restaurants and takeaways. We are starting in Johannesburg."
          />
          <Cravings />
          <a className="mk-link" href="/suggest">
            Ask for a place you love
          </a>
        </div>
      </section>

      <section className="mk-section mk-band is-blush" id="how-it-works">
        <div className="mk-wrap">
          <SectionHead title="Scan, stamp, enjoy." text="The same every time you visit." />
          <ol className="w-steps">
            {steps.map(({ title, text, Picture }, index) => (
              <li key={title}>
                <span className="w-step-art">
                  <Picture />
                </span>
                <h3>
                  <span className="w-step-number">{index + 1}</span>
                  {title}
                </h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mk-section" id="treats">
        <div className="mk-wrap">
          <SectionHead
            title="Treats worth coming back for."
            text="These are examples. Every place picks its own."
          />
          <Tickets />
        </div>
      </section>

      <section className="mk-section mk-band" id="places">
        <div className="mk-wrap q-split">
          <img
            className="q-photo w-tilt q-after"
            src={dish}
            alt="A pan of eggs in tomato sauce with bread"
            width={896}
            height={1120}
            loading="lazy"
          />
          <div>
            <SectionHead
              title="For the spot around the corner."
              text="The coffee on your way to work. The bakery on Saturday. Your cards for all of them, on your phone."
            />
            <Points items={guestPoints} />
            <div className="mk-actions">
              <Cta href="/find">Search places</Cta>
              <Cta href="/for-diners" tone="line">
                How it helps guests
              </Cta>
            </div>
          </div>
        </div>
      </section>

      <section className="mk-section w-owners" id="for-owners">
        <div className="mk-wrap">
          <SectionHead
            title="Own a place? Give them a reason to come back."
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
            <Cta href="/contact" tone="line">
              Get it for my place
            </Cta>
          </div>
        </div>
      </section>

      <section className="mk-section" id="prices">
        <div className="mk-wrap">
          <SectionHead
            title="Simple monthly prices."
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

      <section className="mk-section mk-band is-mint" id="questions">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead title="Quick answers." />
          <div>
            <FaqList items={faqs} />
            <a className="mk-link" href="/faq">
              All questions
            </a>
          </div>
        </div>
      </section>

      <Closing
        title="Your next treat is close."
        text="Find a place near you and start your card."
        actions={
          <>
            <Cta href="/find">Find a place</Cta>
            <Cta href="/contact" tone="line">
              Get it for my place
            </Cta>
          </>
        }
      />
    </MarketingShell>
  );
}

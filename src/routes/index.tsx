import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import {
  CardArt,
  Closing,
  Cta,
  FaqList,
  Kicker,
  Marquee,
  Phone,
  PriceCards,
  SectionHead,
  Stamps,
} from "@/components/patron/site/ui";
import { Story, WordLight } from "@/components/patron/site/motion";
import { CardScreen, OfferScreen, RewardScreen, ScanScreen } from "@/components/patron/site/screens";
import { TryIt } from "@/components/patron/site/TryIt";
import { OwnerTools } from "@/components/patron/site/OwnerTools";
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

const views = {
  diner: {
    tab: "I eat out",
    title: ["Eat out.", "Get treats."],
    text: "Collect stamps at your favourite places. Your card lives on your phone. No app. No paper.",
    primary: { href: "/find", label: "Find a place" },
    second: { href: "/for-diners", label: "How it helps you" },
  },
  owner: {
    tab: "I run a place",
    title: ["Make them", "come back."],
    text: "Give guests a stamp card on their phone. See who has not visited. Send them a good reason to return.",
    primary: { href: "/contact", label: "Talk to us" },
    second: { href: "/pricing", label: "See prices" },
  },
} as const;

type View = keyof typeof views;

function Hero() {
  const [view, setView] = useState<View>("diner");
  const current = views[view];
  return (
    <section className="mk-hero mk-tone-pine mk-home-hero">
      <span className="mk-ring" aria-hidden="true" />
      <div className="mk-wrap mk-hero-grid">
        <div className="mk-hero-copy">
          <div className="mk-switch" role="group" aria-label="Who are you?">
            {(Object.keys(views) as View[]).map((key) => (
              <button
                key={key}
                type="button"
                className="mk-switch-option"
                aria-pressed={view === key}
                onClick={() => setView(key)}
              >
                {views[key].tab}
              </button>
            ))}
          </div>
          <h1 key={view}>
            <span>{current.title[0]}</span>{" "}
            <span className="mk-mark">{current.title[1]}</span>
          </h1>
          <p className="mk-lede">{current.text}</p>
          <div className="mk-actions">
            <Cta href={current.primary.href}>{current.primary.label}</Cta>
            <Cta href={current.second.href} tone="line">
              {current.second.label}
            </Cta>
          </div>
        </div>
        <div className="mk-hero-art" aria-hidden="true">
          <Phone>
            {view === "diner" ? (
              <CardScreen filled={6} note="2 more for a free coffee" />
            ) : (
              <OfferScreen />
            )}
          </Phone>
          <span className="mk-chip mk-chip-a">
            <Check size={18} /> Stamp added
          </span>
          <span className="mk-chip mk-chip-b">
            {view === "diner" ? "Free coffee soon" : "Thandi is back"}
          </span>
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    title: "Scan the code",
    text: "Point your phone at the sign on the counter. Make one free account. You are in.",
    screen: <ScanScreen />,
  },
  {
    title: "Get a stamp",
    text: "Pay as normal. The staff add a stamp. You see it on your phone right away.",
    screen: <CardScreen filled={3} note="Stamp added" />,
  },
  {
    title: "Fill your card",
    text: "Every visit gets you closer. You always know how many are left.",
    screen: <CardScreen filled={7} note="1 more to go" />,
  },
  {
    title: "Enjoy your treat",
    text: "Full card? Show it at the till and get your reward.",
    screen: <RewardScreen />,
  },
];

const faqs = [
  [
    "Do I need an app?",
    "No. Your card opens in your phone's web browser. There is nothing to download.",
  ],
  [
    "Does it cost money to join?",
    "No. It is free for guests.",
  ],
  [
    "How do I get a stamp?",
    "Show your card at the till after you buy. The staff add the stamp.",
  ],
  [
    "I own a restaurant. What do I get?",
    "Your own stamp card, a list of your guests, simple numbers and SMS offers for guests who said yes.",
  ],
] as const;

function HomePage() {
  return (
    <MarketingShell>
      <Hero />
      <Marquee words={["Stamps", "Free treats", "Spin to win", "No app", "No paper cards"]} />

      <section className="mk-section mk-statement-section">
        <div className="mk-wrap">
          <Kicker>The problem</Kicker>
          <WordLight text="Many people visit once and never return. Not because the food was bad. They just forget. Patron gives them a reason to come back." />
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-wrap">
          <SectionHead
            title="Two guests. Same first visit."
            text="The difference is what happens next."
          />
          <div className="mk-versus">
            <article className="mk-versus-card is-once">
              <h3>Sam visits once</h3>
              <Stamps filled={1} />
              <ul>
                <li>
                  <X aria-hidden="true" /> Pays and leaves
                </li>
                <li>
                  <X aria-hidden="true" /> You do not know his name
                </li>
                <li>
                  <X aria-hidden="true" /> You cannot invite him back
                </li>
              </ul>
            </article>
            <article className="mk-versus-card is-back">
              <h3>Thandi keeps coming</h3>
              <Stamps filled={7} />
              <ul>
                <li>
                  <Check aria-hidden="true" /> Joins in a minute
                </li>
                <li>
                  <Check aria-hidden="true" /> Wants her free coffee
                </li>
                <li>
                  <Check aria-hidden="true" /> Can get your offers, if she says yes
                </li>
              </ul>
            </article>
          </div>
          <p className="mk-small">Sam and Thandi are made up examples.</p>
        </div>
      </section>

      <section className="mk-section mk-tone-pine" id="how-it-works">
        <div className="mk-wrap">
          <SectionHead kicker="How it works" title="Four easy steps." />
          <Story steps={steps} />
        </div>
      </section>

      <TryIt />

      <section className="mk-section" id="for-owners">
        <div className="mk-wrap">
          <SectionHead
            kicker="For restaurants"
            title="Everything you need to bring people back."
            text="Easy to run, even on a busy day."
          />
          <OwnerTools />
          <div className="mk-actions">
            <Cta href="/for-business">See what owners get</Cta>
          </div>
        </div>
      </section>

      <section className="mk-section mk-tone-mint" id="places">
        <div className="mk-wrap">
          <SectionHead
            kicker="Local places"
            title="For the spot around the corner."
            text="Cafes, bakeries, restaurants and takeaways. We are starting in Johannesburg."
          />
          <div className="mk-places">
            <a className="mk-place" href="/find">
              <img className="mk-place-right" src={cafeHero} alt="Coffee and a croissant on a cafe table" width={1920} height={1024} loading="lazy" />
              <span>
                Find a place <ArrowRight size={18} aria-hidden="true" />
              </span>
            </a>
            <a className="mk-place" href="/suggest">
              <img src={dish} alt="A pan of eggs in tomato sauce with bread" width={896} height={1120} loading="lazy" />
              <span>
                Ask for a place <ArrowRight size={18} aria-hidden="true" />
              </span>
            </a>
            <a className="mk-place is-yours" href="/contact">
              <CardArt filled={0} note="Your reward goes here" />
              <span>
                Add your place <ArrowRight size={18} aria-hidden="true" />
              </span>
            </a>
          </div>
        </div>
      </section>

      <section className="mk-section" id="prices">
        <div className="mk-wrap">
          <SectionHead
            center
            kicker="Prices"
            title="Pick your plan."
            text="Pay month by month. No long contract."
          />
          <PriceCards short />
          <div className="mk-actions is-center">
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
              All questions <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <Closing
        title="Come back soon."
        text="That is the whole idea. Start with a stamp card."
        actions={
          <>
            <Cta href="/contact" tone="ink">
              Get it for my place
            </Cta>
            <Cta href="/find" tone="line">
              Find a place
            </Cta>
          </>
        }
      />
    </MarketingShell>
  );
}

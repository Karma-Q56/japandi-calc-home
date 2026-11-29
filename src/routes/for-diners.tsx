import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Gift, Sparkles, Stamp, Tag } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { VenueGrid } from "@/components/patron/Venues";
import { CardArt, Closing, Cta, FaqList, PageHero, SectionHead } from "@/components/patron/site/ui";
import { Story } from "@/components/patron/site/motion";
import { CardScreen, RewardScreen, ScanScreen } from "@/components/patron/site/screens";
import { TryIt } from "@/components/patron/site/TryIt";
import { getDataModeFn } from "@/server/live";

export const Route = createFileRoute("/for-diners")({
  loader: async () => {
    const { mode } = await getDataModeFn();
    return { live: mode === "live" };
  },
  head: () => ({
    meta: [
      { title: "For diners: your stamp card on your phone | Patron" },
      {
        name: "description",
        content:
          "Collect stamps at local places, get free treats and see offers. No app to download. Free to join.",
      },
    ],
  }),
  component: ForDiners,
});

const faqs = [
  ["Do I need an app?", "No. Your card opens in your phone's web browser."],
  ["Does it cost money?", "No. It is free for guests."],
  [
    "Will I get messages?",
    "Only if you say yes. You can switch each place on or off under Me, then Messages. Your card still works.",
  ],
  [
    "How do I get my reward?",
    "Fill your card. Then show it at the till. Some places also give you a spin on a prize wheel.",
  ],
] as const;

const steps = [
  {
    title: "Scan once",
    text: "Point your phone at the sign. Make one free account.",
    screen: <ScanScreen />,
  },
  {
    title: "Visit and collect",
    text: "The staff add a stamp after you pay.",
    screen: <CardScreen filled={5} note="3 more to go" />,
  },
  {
    title: "Get your treat",
    text: "Full card? Show it at the till.",
    screen: <RewardScreen />,
  },
];

const benefits = [
  { icon: Stamp, tone: "lime", title: "Stamps", text: "One card for each place you love." },
  { icon: Gift, tone: "sun", title: "Rewards", text: "Fill the card and get something free." },
  { icon: Sparkles, tone: "pink", title: "Spins", text: "Some places let you spin for a prize. You never pay to spin." },
  { icon: Tag, tone: "mint", title: "Member offers", text: "Special deals that only regulars can see." },
  { icon: BellRing, tone: "white", title: "Alerts", text: "Turn on alerts for new offers. They are off until you say so." },
] as const;

function ForDiners() {
  const { live } = Route.useLoaderData();
  return (
    <MarketingShell>
      <PageHero
        tone="tomato"
        kicker="For diners"
        title={
          <>
            Your free treat is <span className="mk-mark">a few visits away.</span>
          </>
        }
        text="Keep all your stamp cards on your phone. No app. No paper cards to lose."
        actions={
          <>
            <Cta href="/find" tone="lime">
              Find a place
            </Cta>
            <Cta href="#how-it-works" tone="line">
              How it works
            </Cta>
          </>
        }
        art={<CardArt filled={6} />}
      />

      <section className="mk-section">
        <div className="mk-wrap">
          <SectionHead kicker="What you get" title="More fun than a paper card." />
          <div className="mk-cards">
            {benefits.map((benefit) => (
              <article className={`mk-box mk-tone-${benefit.tone}`} key={benefit.title}>
                <benefit.icon aria-hidden="true" />
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mk-section mk-tone-pine" id="how-it-works">
        <div className="mk-wrap">
          <SectionHead kicker="How it works" title="Three easy steps." />
          <Story steps={steps} />
        </div>
      </section>

      <TryIt />

      <section className="mk-section" id="find-a-restaurant">
        <div className="mk-wrap">
          <SectionHead
            kicker="Find a place"
            title={live ? "Who is near you?" : "Try an example place."}
            text={
              live
                ? "Search by name or area, then open a place to see its card."
                : "These places are made up. Open one to see how a card, menu and offers look."
            }
          />
          {!live && <VenueGrid />}
          <div className="mk-actions">
            <Cta href="/find">Search all places</Cta>
            <Cta href="/suggest" tone="line">
              Ask for a place
            </Cta>
          </div>
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead kicker="Questions" title="Good to know." />
          <FaqList items={faqs} />
        </div>
      </section>

      <Closing
        title="Go get stamped."
        text="Find a place near you and start your card."
        actions={
          <Cta href="/find" tone="ink">
            Find a place
          </Cta>
        }
      />
    </MarketingShell>
  );
}

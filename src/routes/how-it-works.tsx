import { createFileRoute } from "@tanstack/react-router";
import { BellRing, ChartNoAxesColumnIncreasing, Gift, QrCode, ScanLine, Send } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Closing, Cta, PageHero, Phone, SectionHead } from "@/components/patron/site/ui";
import { Story } from "@/components/patron/site/motion";
import {
  CardScreen,
  RewardScreen,
  ScanScreen,
  SendScreen,
  SetupScreen,
  TillScreen,
} from "@/components/patron/site/screens";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How it works: from first visit to regular | Patron" },
      {
        name: "description",
        content:
          "Guests scan a code, collect stamps and earn rewards. Restaurants stamp at the till and send offers to guests who said yes.",
      },
    ],
  }),
  component: HowItWorks,
});

const dinerSteps = [
  {
    title: "Scan the code",
    text: "Find the sign on the counter or table. Make one free account.",
    screen: <ScanScreen />,
  },
  {
    title: "Collect stamps",
    text: "The staff add a stamp after you buy.",
    screen: <CardScreen filled={4} note="Stamp added" />,
  },
  {
    title: "Get your reward",
    text: "Fill the card, then show it at the till.",
    screen: <RewardScreen />,
  },
];

const ownerSteps = [
  {
    title: "Set up your place",
    text: "We add your menu, hours and reward. You get QR signs for tables and the till.",
    screen: <SetupScreen />,
  },
  {
    title: "Stamp at the till",
    text: "Staff enter their PIN and tap Add stamp. It stops double stamps, and mistakes can be undone.",
    screen: <TillScreen />,
  },
  {
    title: "Fill quiet days",
    text: "Choose who to invite. See the cost before you send. Only guests who said yes get it.",
    screen: <SendScreen />,
  },
];

const tools = [
  { icon: QrCode, tone: "lime", title: "A QR page", text: "Menu, hours, specials and sign up behind one code." },
  { icon: ScanLine, tone: "pink", title: "A fast till", text: "Big buttons and a PIN for each staff member." },
  { icon: Send, tone: "sun", title: "Offers", text: "Send by phone alert, email or SMS. You see the cost first." },
  { icon: BellRing, tone: "white", title: "Automatic messages", text: "We miss you, birthdays and almost at your reward. They send themselves." },
  { icon: Gift, tone: "lime", title: "Games", text: "A spin wheel, challenges and rewards for bringing a friend." },
  { icon: ChartNoAxesColumnIncreasing, tone: "mint", title: "Simple numbers", text: "New guests, returning guests and which offers brought them back." },
] as const;

function HowItWorks() {
  return (
    <MarketingShell>
      <PageHero
        tone="lime"
        kicker="How it works"
        title={
          <>
            Scan. Stamp. <span className="mk-mark">Come back.</span>
          </>
        }
        text="Guests get a card on their phone. You get a list of guests and a way to invite them back."
        actions={
          <>
            <Cta href="#guests" tone="ink">
              For guests
            </Cta>
            <Cta href="#restaurants" tone="line">
              For restaurants
            </Cta>
          </>
        }
        art={
          <Phone label="Example stamp card with six of eight stamps">
            <CardScreen filled={6} note="2 more to go" />
          </Phone>
        }
      />

      <section className="mk-section" id="guests">
        <div className="mk-wrap">
          <SectionHead kicker="For guests" title="Easy for people eating." />
          <Story steps={dinerSteps} />
        </div>
      </section>

      <section className="mk-section mk-tone-pine" id="restaurants">
        <div className="mk-wrap">
          <SectionHead kicker="For restaurants" title="Easy for people cooking." />
          <Story steps={ownerSteps} />
        </div>
      </section>

      <section className="mk-section">
        <div className="mk-wrap">
          <SectionHead
            title="What does the work."
            text="Automatic messages and games come with Growth and Done for you."
          />
          <div className="mk-cards">
            {tools.map((tool) => (
              <article className={`mk-box mk-tone-${tool.tone}`} key={tool.title}>
                <tool.icon aria-hidden="true" />
                <h3>{tool.title}</h3>
                <p>{tool.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Closing
        title="Want to see it?"
        text="We can show you at your own counter."
        actions={
          <>
            <Cta href="/contact" tone="ink">
              Talk to us
            </Cta>
            <Cta href="/pricing" tone="line">
              See prices
            </Cta>
          </>
        }
      />
    </MarketingShell>
  );
}

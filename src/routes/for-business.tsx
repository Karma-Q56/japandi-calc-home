import { createFileRoute } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { LeadForm } from "@/components/patron/LeadForm";
import { MenuSection, SeeItWorking } from "@/components/patron/MenuAndScreens";
import { QuietDay } from "@/components/patron/QuietDay";
import { Planner } from "@/components/patron/Planner";
import { Cta, Marquee, PageHero, Phone, PriceCards, SectionHead } from "@/components/patron/site/ui";
import { Story } from "@/components/patron/site/motion";
import { SendScreen, SetupScreen, TillScreen } from "@/components/patron/site/screens";
import { OwnerTools } from "@/components/patron/site/OwnerTools";
import { brand, commercial, whatsappLink } from "@/lib/patron";

export const Route = createFileRoute("/for-business")({
  head: () => ({
    meta: [
      { title: "For restaurants: bring guests back | Patron" },
      {
        name: "description",
        content:
          "Stamp cards on your guests' phones, your own guest list and SMS offers. For independent South African restaurants. We help you set it up.",
      },
    ],
  }),
  component: ForBusiness,
});

const visitMessage = "Hi Patron! I’d like to book a 15 minute visit for my restaurant.";

const steps = [
  {
    title: "We set it up",
    text: "We add your menu, hours and reward. Your card gets your colours. You get QR signs for the tables.",
    screen: <SetupScreen />,
  },
  {
    title: "Your staff stamp",
    text: "One tap at the till. Each staff member has a PIN. It takes a few seconds.",
    screen: <TillScreen />,
  },
  {
    title: "You invite guests back",
    text: "Pick who you miss. Write your offer. See the cost, then send it.",
    screen: <SendScreen />,
  },
];

function ForBusiness() {
  const wa = whatsappLink(visitMessage);
  return (
    <MarketingShell>
      <PageHero
        tone="pine"
        kicker={`For restaurants in ${brand.location}`}
        title={
          <>
            Fill more tables with <span className="mk-mark">people you know.</span>
          </>
        }
        text="A stamp card your guests keep on their phone. A guest list that is yours. Offers that bring them back."
        actions={
          <>
            <Cta href="#visit">Talk to us</Cta>
            <Cta href="#pricing" tone="line">
              See prices
            </Cta>
          </>
        }
        art={
          <Phone label="Example of an offer ready to send to 84 guests">
            <SendScreen />
          </Phone>
        }
      />

      <Marquee words={["No app for guests", "Your own list", "SMS offers", "Quiet days", "We help you"]} />

      <section className="mk-section" id="what-you-get">
        <div className="mk-wrap">
          <SectionHead
            kicker="What you get"
            title="Small tools. Big help."
            text="No long manual. If you can send a message, you can use this."
          />
          <OwnerTools />
        </div>
      </section>

      <section className="mk-section mk-tone-pine" id="how-it-works">
        <div className="mk-wrap">
          <SectionHead kicker="How it works" title="Up and running in three steps." />
          <Story steps={steps} />
        </div>
      </section>

      <MenuSection />
      <SeeItWorking />
      <QuietDay />
      <Planner />

      <section className="mk-section" id="pricing">
        <div className="mk-wrap">
          <SectionHead
            center
            kicker="Prices"
            title="Do it yourself, or let us help."
            text="Pay month by month. No long contract."
          />
          <PriceCards />
          <div className="mk-notes">
            <p>
              There is one setup fee of R1,000 to R2,000. It covers your page, QR signs, staff
              training and your first offer.
            </p>
            <p>
              SMS is paid for first, at about R{commercial.smsEstimate.toFixed(2)} a message. All
              prices are not final yet.
            </p>
          </div>
          <div className="mk-actions">
            <Cta href="/pricing" tone="line">
              Compare the plans
            </Cta>
          </div>
        </div>
      </section>

      <section className="mk-section mk-tone-sun" id="founding">
        <div className="mk-wrap">
          <SectionHead
            kicker="Founding places"
            title={`We want our first ${commercial.foundingSpots} restaurants.`}
            text={`You pay less to set up, and less each month for ${commercial.discountMonths} months. You tell us honestly what works. We only share your story if you are happy.`}
          />
          <div className="mk-actions">
            <Cta href="#visit" tone="ink">
              Join the first {commercial.foundingSpots}
            </Cta>
            <Cta href="/case-studies" tone="line">
              What we will measure
            </Cta>
          </div>
        </div>
      </section>

      <LeadForm />

      <a
        className="wa-float"
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Message us on WhatsApp"
      >
        <MessageCircle />
      </a>
    </MarketingShell>
  );
}

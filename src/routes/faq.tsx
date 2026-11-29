import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Closing, Cta, FaqList, PageHero, SectionHead } from "@/components/patron/site/ui";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "Questions and answers | Patron" },
      {
        name: "description",
        content:
          "Simple answers about stamp cards, rewards, spins, SMS offers and prices, for guests and restaurant owners.",
      },
    ],
  }),
  component: Faq,
});

const dinerFaqs: Array<[string, string]> = [
  [
    "Do I need to download an app?",
    "No. The card opens in your phone's web browser. Scan the code or use the link from the restaurant.",
  ],
  [
    "How do I join?",
    "Make one free Patron account with your name and phone number. Then join each place with a tap.",
  ],
  [
    "How do I get stamps?",
    "Show your card at the till after you buy. The staff add the stamp. You cannot stamp your own card.",
  ],
  [
    "How do rewards work?",
    "Each place picks how many stamps you need and what you get. When your card is full, show it to the staff.",
  ],
  [
    "Do I have to get SMS offers?",
    "No. You choose for each place. You can switch it off under Me, then Messages. Your card still works.",
  ],
  [
    "What are spins and challenges?",
    "Some places give you a spin on a prize wheel, or extra stamps for visiting more. You never pay to spin.",
  ],
];

const ownerFaqs: Array<[string, string]> = [
  [
    "Who can stamp a card?",
    "Only your staff, using your till and their own PIN. Other restaurants cannot see your guests.",
  ],
  [
    "What does SMS cost?",
    "You pay for SMS first. It is about R0.35 a message and it is not part of your monthly plan. You see the cost before you send.",
  ],
  [
    "Does everyone on my list get messages?",
    "No. Only guests who said yes. Each message shows your name and how to stop.",
  ],
  [
    "Can I use my own colours and logo?",
    "Yes. Your card and page use your colours, your logo and your reward.",
  ],
  [
    "What is a founding place?",
    "Our first three restaurants pay less to set up, and less each month for three months. They tell us what works. We only share their story if they are happy.",
  ],
];

function Faq() {
  return (
    <MarketingShell>
      <PageHero
        tone="pink"
        kicker="Questions"
        title={
          <>
            Ask away. <span className="mk-mark">We keep it simple.</span>
          </>
        }
        text="The things people ask us. If yours is not here, send us a message."
        actions={
          <>
            <Cta href="#guests" tone="ink">
              I eat out
            </Cta>
            <Cta href="#restaurants" tone="line">
              I run a place
            </Cta>
          </>
        }
      />

      <section className="mk-section" id="guests">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead title="For guests" />
          <FaqList items={dinerFaqs} />
        </div>
      </section>

      <section className="mk-section mk-tone-pine" id="restaurants">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead title="For restaurants" />
          <FaqList items={ownerFaqs} />
        </div>
      </section>

      <Closing
        title="Still unsure?"
        text="Book a short visit. We will show you at your counter."
        actions={
          <Cta href="/contact" tone="ink">
            Talk to us
          </Cta>
        }
      />
    </MarketingShell>
  );
}

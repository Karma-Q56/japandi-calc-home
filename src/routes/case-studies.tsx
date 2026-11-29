import { createFileRoute } from "@tanstack/react-router";
import { CalendarCheck, Repeat, TicketCheck } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Closing, Cta, PageHero, Points, SectionHead } from "@/components/patron/site/ui";
import { commercial } from "@/lib/patron";

export const Route = createFileRoute("/case-studies")({
  head: () => ({
    meta: [
      { title: "Restaurant stories | Patron" },
      {
        name: "description",
        content:
          "Real results from the first South African restaurants using Patron will appear here. See what we will measure.",
      },
    ],
  }),
  component: CaseStudies,
});

const measures = [
  { icon: Repeat, title: "Return visits", text: "How many guests come back, and how soon." },
  {
    icon: CalendarCheck,
    title: "Quiet days",
    text: "Did the special bring more people on that day?",
  },
  {
    icon: TicketCheck,
    title: "Offers used",
    text: "How many guests used an offer, and what it cost to send.",
  },
];

function CaseStudies() {
  return (
    <MarketingShell>
      <PageHero
        kicker="Stories"
        title="No made up stories here."
        text={`We are looking for our first ${commercial.foundingSpots} restaurants in Johannesburg. Their real results will show here after a few months.`}
        actions={
          <>
            <Cta href="/contact">Be one of the first</Cta>
            <Cta href="/pricing" tone="line">
              See prices
            </Cta>
          </>
        }
      />

      <section className="mk-section">
        <div className="mk-wrap q-sidehead">
          <SectionHead
            title="What we will show."
            text="Each story will have the owner's own words, the numbers and the dates. The owner checks it first."
          />
          <Points items={measures} />
        </div>
      </section>

      <Closing
        title="Your story next?"
        text="Come and help us shape Patron."
        actions={<Cta href="/contact">Talk to us</Cta>}
      />
    </MarketingShell>
  );
}

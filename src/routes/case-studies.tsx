import { createFileRoute } from "@tanstack/react-router";
import { CalendarCheck, Repeat, TicketCheck } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Closing, Cta, PageHero, SectionHead } from "@/components/patron/site/ui";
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
  { icon: Repeat, tone: "lime", title: "Return visits", text: "How many guests come back, and how soon." },
  { icon: CalendarCheck, tone: "sun", title: "Quiet days", text: "Did the special bring more people on that day?" },
  { icon: TicketCheck, tone: "pink", title: "Offers used", text: "How many guests used an offer, and what it cost to send." },
] as const;

function CaseStudies() {
  return (
    <MarketingShell>
      <PageHero
        tone="sun"
        kicker="Stories"
        title="No made up stories here."
        text={`We are looking for our first ${commercial.foundingSpots} restaurants in Johannesburg. Their real results will show here after a few months.`}
        actions={
          <>
            <Cta href="/contact" tone="ink">
              Be one of the first
            </Cta>
            <Cta href="/pricing" tone="line">
              See prices
            </Cta>
          </>
        }
      />

      <section className="mk-section">
        <div className="mk-wrap">
          <SectionHead
            title="What we will show."
            text="Each story will have the owner's own words, the numbers and the dates. The owner checks it first."
          />
          <div className="mk-cards">
            {measures.map((item) => (
              <article className={`mk-box mk-tone-${item.tone}`} key={item.title}>
                <item.icon aria-hidden="true" />
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Closing
        title="Your story next?"
        text="Come and help us shape Patron."
        actions={
          <Cta href="/contact" tone="ink">
            Talk to us
          </Cta>
        }
      />
    </MarketingShell>
  );
}

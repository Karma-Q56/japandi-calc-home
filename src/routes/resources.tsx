import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Calculator, CalendarHeart, Printer, Users } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { Planner } from "@/components/patron/Planner";
import { QuietDay } from "@/components/patron/QuietDay";
import { Closing, Cta, PageHero, Points, SectionHead } from "@/components/patron/site/ui";

// Free resources for restaurant owners (19 December 2026). reTable gives away know-how, not the
// service: guides and tools any restaurant can use, whether or not it is on reTable.

export const Route = createFileRoute("/resources")({
  head: () => ({
    meta: [
      { title: "Free resources for restaurant owners | reTable" },
      {
        name: "description",
        content:
          "Free tools and short guides for restaurant owners: what a returning guest is worth, messages for quiet days, how to bring regulars back and a printable counter sign.",
      },
    ],
  }),
  component: Resources,
});

const contents = [
  { href: "#worth", title: "What is a returning guest worth?", text: "Work it out for your own place in a minute.", icon: Calculator },
  { href: "#quiet-days", title: "Messages for quiet days", text: "Ready ideas for your slowest days.", icon: CalendarHeart },
  { href: "#regulars", title: "Bring regulars back", text: "Six things that work, on one page.", icon: BookOpen },
  { href: "#team", title: "Your team and the till", text: "Teach it in five minutes.", icon: Users },
  { href: "/resources/counter-sign", title: "Print a counter sign", text: "So guests know to ask for their card.", icon: Printer },
] as const;

const regulars = [
  {
    title: "Ask every guest, every time",
    text: "Most guests never join because nobody asks. One sentence at the till works: \"Do you have our stamp card yet?\"",
  },
  {
    title: "Make the first reward easy to reach",
    text: "Eight visits for a free coffee feels close. Twenty feels like never. Start small, then add a bigger treat later.",
  },
  {
    title: "Give something on the first visit",
    text: "A stamp to start, or a small treat when they join, shows the card works straight away.",
  },
  {
    title: "Notice who has not come back",
    text: "A guest you have not seen in a month is easier to win back now than in six months. A friendly note with a small reason to visit is enough.",
  },
  {
    title: "Fill the quiet days, not the busy ones",
    text: "An offer on a full Friday gives away food you would have sold anyway. Put it on your slowest day.",
  },
  {
    title: "Say thank you to your regulars",
    text: "Your top guests bring friends. A birthday treat or a surprise extra stamp keeps them telling people about you.",
  },
] as const;

const team = [
  { title: "Show where the sign is", text: "Every new staff member should know where the counter sign and QR code are, and point guests to them." },
  { title: "Give each person their own PIN", text: "So you can see who stamped what, and nobody shares a login." },
  { title: "One stamp per visit", text: "Stamp after the guest pays. If a stamp is wrong, undo it straight away on the till." },
  { title: "Check the reward before handing it over", text: "Scan the guest's card. The till shows if a reward is ready and marks it used." },
  { title: "Know what to say when someone asks", text: "\"It's free. Scan the code, make an account, and every visit gets you closer to a treat.\"" },
] as const;

function Resources() {
  return (
    <MarketingShell>
      <PageHero
        tone="mint"
        title="Free help for restaurant owners."
        text="Short guides and tools that work for any restaurant, on reTable or not. Take what helps."
        actions={
          <>
            <Cta href="#worth">Start with the numbers</Cta>
            <Cta href="/resources/counter-sign" tone="line">
              Print a counter sign
            </Cta>
          </>
        }
      />

      <section className="mk-section" aria-labelledby="resources-list">
        <div className="mk-wrap">
          <h2 id="resources-list" className="sr-only">
            What is here
          </h2>
          <ul className="mk-resource-list">
            {contents.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <a href={item.href}>
                    <span className="q-icon" aria-hidden="true">
                      <Icon aria-hidden />
                    </span>
                    <strong>{item.title}</strong>
                    <small>{item.text}</small>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <div id="worth">
        <Planner />
      </div>

      <div id="quiet-days">
        <QuietDay />
      </div>

      <section className="mk-section mk-band" id="regulars">
        <div className="mk-wrap">
          <SectionHead title="Bring regulars back." text="Six things that work in any restaurant, with or without reTable." />
          <Points items={regulars} wide />
        </div>
      </section>

      <section className="mk-section" id="team">
        <div className="mk-wrap">
          <SectionHead title="Your team and the till, in five minutes." text="Go through this with every new staff member." />
          <Points items={team} wide />
        </div>
      </section>

      <Closing
        title="Want it to run by itself?"
        text="reTable puts your stamp card, your guest list and your offers in one place, and we set it up with you."
        actions={
          <>
            <Cta href="/pricing">See plans</Cta>
            <Cta href="/contact" tone="line">
              Talk to us
            </Cta>
          </>
        }
      />
    </MarketingShell>
  );
}

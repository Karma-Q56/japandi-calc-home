import { createFileRoute } from "@tanstack/react-router";
import { Check, Mail, MessageSquare, Smartphone } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { QuietDay } from "@/components/patron/QuietDay";
import { Planner } from "@/components/patron/Planner";
import { Cta, FaqList, PageHero, PriceCards, SectionHead } from "@/components/patron/site/ui";
import {
  channels,
  compareRows,
  designChoices,
  designNote,
  freePlan,
  messageRules,
  moreBranches,
  priceQuestions,
  setupIncludes,
  type CompareCell,
} from "@/data/pricing";
import { commercial, plans, rand } from "@/lib/patron";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Prices: pick a plan for your place | reTable" },
      {
        name: "description",
        content:
          "Free for your first 50 guests. Starter R399, Growth R749 and Done for you R2,999 a month, with R300 once for setup.",
      },
    ],
  }),
  component: Pricing,
});

const channelIcons = [Smartphone, Mail, MessageSquare] as const;

function Cell({ value }: { value: CompareCell }) {
  if (value === true) {
    return (
      <>
        <Check aria-hidden="true" /> <span className="sr-only">Yes</span>
      </>
    );
  }
  if (value === false) return <span className="mk-no">No</span>;
  return <>{value}</>;
}

function Pricing() {
  return (
    <MarketingShell>
      <PageHero
        tone="mint"
        title="Pick how much help you want."
        text="Start free with your first 50 guests. Move up when you want your own card, phone alerts or SMS. No long contract, and your guests pay nothing."
        actions={
          <>
            <Cta href="#plans">See the plans</Cta>
            <Cta href="/contact" tone="line">
              Talk to us
            </Cta>
          </>
        }
      />

      <section className="mk-section" id="plans">
        <div className="mk-wrap">
          <PriceCards headingLevel="h2" />
          <article className="mk-free-plan" aria-labelledby="free-plan">
            <div>
              <h2 id="free-plan">
                {freePlan.name}: R0. <span>{freePlan.promise}</span>
              </h2>
              <p>{freePlan.description}</p>
              <ul className="mk-ticks">
                {freePlan.features.map((item) => (
                  <li key={item}>
                    <Check aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mk-small">{freePlan.note}</p>
            </div>
            <Cta href="/signup?as=owner&plan=Free" tone="line">
              {freePlan.cta}
            </Cta>
          </article>
        </div>
      </section>

      <section className="mk-section" id="compare">
        <div className="mk-wrap">
          <SectionHead title="Compare the plans." />
          <div className="mk-table-wrap" role="region" aria-label="Compare the plans" tabIndex={0}>
            <table className="mk-table">
              <thead>
                <tr>
                  <th scope="col">What you get</th>
                  <th scope="col">{freePlan.name}</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {compareRows.map(([label, ...values]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((value, index) => (
                      <td key={`${label}-${index}`}>
                        <Cell value={value} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mk-small">{moreBranches}</p>
        </div>
      </section>

      <section className="mk-section mk-band" id="setup">
        <div className="mk-wrap">
          <div className="mk-duo">
            <article>
              <h2>Setup: {rand(commercial.setup)} once.</h2>
              <ul className="mk-ticks">
                {setupIncludes.map((item) => (
                  <li key={item}>
                    <Check aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </article>
            <article>
              <h2>Changing your card design.</h2>
              <p>Your first custom design is free with setup. After that you have two choices:</p>
              <dl className="mk-choices">
                {designChoices.map(([title, text]) => (
                  <div key={title}>
                    <dt>{title}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
              <p>{designNote}</p>
            </article>
          </div>
        </div>
      </section>

      <section className="mk-section" id="messages">
        <div className="mk-wrap">
          <SectionHead title="How messages work." text="Three ways to reach your guests." />
          <div className="mk-cards">
            {channels.map((channel, index) => {
              const Icon = channelIcons[index]!;
              return (
                <article className="mk-box" key={channel.name}>
                  <Icon aria-hidden="true" />
                  <h3>
                    {channel.name}: {channel.price}
                  </h3>
                  <p>{channel.note}</p>
                </article>
              );
            })}
          </div>
          <ul className="mk-ticks mk-rules">
            {messageRules.map((rule) => (
              <li key={rule}>
                <Check aria-hidden="true" />
                {rule}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mk-section mk-band" id="founding">
        <div className="mk-wrap">
          <SectionHead
            title={`Our first ${commercial.foundingSpots} restaurants.`}
            text={`Setup for ${rand(commercial.foundingSetup)}. Then these prices for your first ${commercial.discountMonths} months.`}
          />
          <dl className="mk-founding">
            {plans.map((plan, index) => (
              <div key={plan.name}>
                <dt>{plan.name}</dt>
                <dd>
                  <strong>{rand(commercial.foundingMonthly[index]!)}</strong> a month
                </dd>
              </div>
            ))}
          </dl>
          <div className="mk-actions">
            <Cta href="/contact">Ask for a place</Cta>
          </div>
        </div>
      </section>

      <section className="mk-section" id="questions">
        <div className="mk-wrap mk-faq-grid">
          <SectionHead title="About paying." />
          <FaqList items={priceQuestions} />
        </div>
      </section>

      <section className="mk-section mk-band">
        <div className="mk-wrap">
          <SectionHead
            title="Not sure which plan?"
            text="Play with the numbers below, or ask us. We will give you a straight answer."
          />
          <div className="mk-actions">
            <Cta href="/contact">Ask us</Cta>
            <Cta href="/blog/loyalty-card-apps-compared" tone="line">
              Compare us with others
            </Cta>
          </div>
        </div>
      </section>

      <QuietDay />
      <Planner />
    </MarketingShell>
  );
}

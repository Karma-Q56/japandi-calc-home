import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { QuietDay } from "@/components/patron/QuietDay";
import { Planner } from "@/components/patron/Planner";
import { Cta, PageHero, PriceCards, SectionHead } from "@/components/patron/site/ui";
import { commercial, plans, rand } from "@/lib/patron";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Prices: pick a plan for your place | Patron" },
      {
        name: "description",
        content:
          "Monthly plans for independent restaurants: Starter, Growth and Pro, with one setup fee and SMS paid for first.",
      },
    ],
  }),
  component: Pricing,
});

const rows: Array<[string, true | string, true | string, true | string]> = [
  ["Stamp card, QR code and page", true, true, true],
  ["Guest list and numbers", true, true, true],
  ["SMS offers you send", true, true, true],
  ["Offers we send for you", "No", "4 a month", "Every week"],
  ["Birthday offers", "No", "No", true],
  ["Monthly report", "No", true, true],
  ["Help", "Email", "Email and WhatsApp", "First in line"],
  ["Staff training", true, true, true],
];

function Pricing() {
  return (
    <MarketingShell>
      <PageHero
        tone="mint"
        kicker="Prices. Not final yet."
        title={
          <>
            Simple plans. <span className="mk-mark">Pay by the month.</span>
          </>
        }
        text="Every plan has your page, your QR signs and staff training. No long contract."
        actions={
          <>
            <Cta href="#plans" tone="ink">
              See the plans
            </Cta>
            <Cta href="/contact" tone="line">
              Talk to us
            </Cta>
          </>
        }
      />

      <section className="mk-section" id="plans">
        <div className="mk-wrap">
          <PriceCards headingLevel="h2" />
          <div className="mk-table-wrap">
            <table className="mk-table">
              <thead>
                <tr>
                  <th scope="col">What you get</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, ...values]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((value, index) => (
                      <td key={`${label}-${index}`}>
                        {value === true ? (
                          <>
                            <Check aria-hidden="true" /> <span className="sr-only">Yes</span>
                          </>
                        ) : (
                          value
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mk-notes">
            <p>
              Setup is paid once: {rand(commercial.setupMin)} to {rand(commercial.setupMax)}. It
              covers your page, QR signs, staff training and your first offer.
            </p>
            <p>
              SMS is paid for first, at about R{commercial.smsEstimate.toFixed(2)} a message. You
              see the cost before you send.
            </p>
            <p>
              Our first {commercial.foundingSpots} restaurants pay less to set up, and less each
              month for {commercial.discountMonths} months.
            </p>
          </div>
        </div>
      </section>

      <section className="mk-section mk-tone-sun">
        <div className="mk-wrap">
          <SectionHead
            title="Not sure which plan?"
            text="Play with the numbers below, or ask us. We will give you a straight answer."
          />
          <div className="mk-actions">
            <Cta href="/contact" tone="ink">
              Ask us
            </Cta>
            <Cta href="/how-it-works" tone="line">
              How it works
            </Cta>
          </div>
        </div>
      </section>

      <QuietDay />
      <Planner />
    </MarketingShell>
  );
}

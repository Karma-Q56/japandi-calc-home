import { useState } from "react";
import { Check, Stamp } from "lucide-react";
import { commercial, plans, rand } from "@/lib/patron";
import { Confetti } from "./Confetti";

/** The three plans, printed as tickets. */
export function Tickets() {
  return (
    <section className="st-tickets" id="prices" aria-labelledby="prices-title">
      <div className="st-wrap">
        <h2 id="prices-title">Pick your ticket.</h2>
        <p className="st-sub">For shop owners. Pay month by month. No long contract.</p>
        <div className="st-ticketrow">
          {plans.map((plan) => (
            <div className="st-ticketshadow" key={plan.name}>
              <article className="st-ticket">
                <h3>{plan.name}</h3>
                <p className="st-ticketline">{plan.description}</p>
                <div className="st-price">
                  <b>
                    {rand(plan.min)} to {rand(plan.max)}
                  </b>
                  <small>a month. Price not final yet.</small>
                </div>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <a className="st-btn st-btn-night" href="/contact">
                  Ask about {plan.name}
                </a>
              </article>
            </div>
          ))}
        </div>
        <p className="st-extra">
          Setup is paid once: {rand(commercial.setupMin)} to {rand(commercial.setupMax)}. Texts cost
          about R{commercial.smsEstimate.toFixed(2)} each. Our first {commercial.foundingSpots}{" "}
          restaurants pay less.
        </p>
        <a className="st-btn st-btn-cream" href="/pricing">
          See everything in each plan
        </a>
      </div>
    </section>
  );
}

const questions = [
  [
    "Do I need an app?",
    "No. Your card opens in your phone's web browser. There is nothing to download.",
  ],
  ["Is it free for guests?", "Yes. It costs guests nothing to join."],
  ["How do I get a stamp?", "Show your card at the till after you buy. The staff add the stamp."],
  [
    "Will I get lots of messages?",
    "Only if you say yes. Reply STOP to stop messages from that place.",
  ],
  [
    "I own a shop. What do I get?",
    "Your own stamp card, a list of your guests, simple numbers and SMS offers for guests who said yes.",
  ],
] as const;

/** Questions, each behind a shop shutter that rolls up. */
export function Shutters() {
  return (
    <section className="st-faq" id="questions" aria-labelledby="questions-title">
      <div className="st-wrap">
        <h2 id="questions-title">Quick answers.</h2>
        <p className="st-sub">Open a shutter to see the answer.</p>
        <div className="st-shutters">
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
        <a className="st-btn st-btn-night" href="/faq">
          All questions
        </a>
      </div>
    </section>
  );
}

/** The last stop: stamp a postcard by hand. */
export function Finale() {
  const [stamps, setStamps] = useState(0);
  return (
    <section className="st-finale" aria-labelledby="finale-title">
      <div className="st-wrap">
        <h2 id="finale-title">Come back soon.</h2>
        <p className="st-sub">That is the whole idea.</p>
        <div className="st-postcard">
          <div className="st-postnote">
            <p>Dear guest,</p>
            <p>We saved you a seat.</p>
            <p>From your shop around the corner.</p>
          </div>
          <div className="st-postmark">
            <span className="st-stampbox" aria-hidden="true">
              <Stamp />
            </span>
            {stamps > 0 && (
              <span key={stamps} className="st-mark" aria-hidden="true">
                <Stamp />
                <b>See you soon</b>
              </span>
            )}
            <button
              type="button"
              className="st-btn st-btn-red"
              onClick={() => setStamps(stamps + 1)}
            >
              Stamp it
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {stamps > 0 ? "The postcard is stamped." : ""}
          </p>
        </div>
        {stamps > 0 && <Confetti key={stamps} />}
        <div className="st-actions">
          <a className="st-btn st-btn-night" href="/contact">
            Talk to us
          </a>
          <a className="st-btn st-btn-cream" href="/find">
            Find a place
          </a>
        </div>
      </div>
    </section>
  );
}

import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, Check, Gift, Stamp } from "lucide-react";
import { planLink, plans, rand } from "@/lib/patron";

/** Small label above a heading. */
export function Kicker({ children }: { children: ReactNode }) {
  return <p className="mk-kicker">{children}</p>;
}

export function SectionHead({
  kicker,
  title,
  text,
  center,
}: {
  kicker?: string;
  title: ReactNode;
  text?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={`mk-head${center ? " is-center" : ""}`}>
      {kicker && <Kicker>{kicker}</Kicker>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

/** A link that looks like a button. */
export function Cta({
  href,
  children,
  tone = "tomato",
}: {
  href: string;
  children: ReactNode;
  tone?: "tomato" | "lime" | "ink" | "line";
}) {
  return (
    <a className={`mk-btn mk-btn-${tone}`} href={href}>
      <span>{children}</span>
      <ArrowRight size={18} aria-hidden="true" />
    </a>
  );
}

export type Tone = "pine" | "lime" | "tomato" | "mint" | "pink" | "sun";

/** The first screen of every inner page. */
export function PageHero({
  tone,
  kicker,
  title,
  text,
  actions,
  art,
}: {
  tone: Tone;
  kicker: string;
  title: ReactNode;
  text: ReactNode;
  actions?: ReactNode;
  art?: ReactNode;
}) {
  return (
    <section className={`mk-hero mk-tone-${tone}${art ? "" : " is-plain"}`}>
      <span className="mk-ring" aria-hidden="true" />
      <div className="mk-wrap mk-hero-grid">
        <div className="mk-hero-copy">
          <Kicker>{kicker}</Kicker>
          <h1>{title}</h1>
          <p className="mk-lede">{text}</p>
          {actions && <div className="mk-actions">{actions}</div>}
        </div>
        {art && <div className="mk-hero-art">{art}</div>}
      </div>
    </section>
  );
}

export function Marquee({ words }: { words: string[] }) {
  return (
    <div className="mk-marquee" aria-hidden="true">
      <div className="mk-marquee-track">
        {[0, 1].map((copy) => (
          <span key={copy}>
            {words.map((word) => (
              <b key={word}>
                {word}
                <Stamp size={22} />
              </b>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Phone({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="mk-phone" role={label ? "img" : undefined} aria-label={label}>
      <span className="mk-phone-notch" aria-hidden="true" />
      <div className="mk-phone-screen">{children}</div>
    </div>
  );
}

export function Stamps({ filled, total = 8 }: { filled: number; total?: number }) {
  return (
    <div className="mk-stamps">
      {Array.from({ length: total }, (_, index) => {
        const last = index === total - 1;
        const on = index < filled;
        return (
          <span
            key={index}
            className={`mk-stamp${on ? " is-on" : ""}${last ? " is-prize" : ""}`}
            style={{ "--i": index } as CSSProperties}
          >
            {last ? <Gift aria-hidden="true" /> : on ? <Stamp aria-hidden="true" /> : index + 1}
          </span>
        );
      })}
    </div>
  );
}

/** The example guest card used in pictures of the product. */
export function CardArt({ filled = 5, note }: { filled?: number; note?: string }) {
  return (
    <div className="mk-card">
      <div className="mk-card-top">
        <strong>The Daily Grind</strong>
        <span>Example</span>
      </div>
      <Stamps filled={filled} />
      <p>{note ?? `${8 - filled} more for a free coffee`}</p>
    </div>
  );
}

export function FaqList({ items }: { items: ReadonlyArray<readonly [string, string]> }) {
  return (
    <div className="mk-faq">
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

/** The three plans. `short` shows only the main lines, for pages that are not about price. */
export function PriceCards({
  headingLevel = "h3",
  short = false,
}: {
  headingLevel?: "h2" | "h3";
  short?: boolean;
}) {
  const Heading = headingLevel;
  return (
    <div className="mk-prices">
      {plans.map((plan) => (
        <article className={`mk-price${plan.tag ? " is-pick" : ""}`} key={plan.name}>
          {plan.tag && <span className="mk-price-tag">{plan.tag}</span>}
          <Heading>{plan.name}</Heading>
          <p>
            <strong>{plan.promise}</strong> {plan.description}
          </p>
          <div className="mk-price-amount">
            {rand(plan.price)} <small>a month</small>
          </div>
          {plan.trial && <p className="mk-price-trial">{plan.trial}</p>}
          {plan.plus && <p className="mk-price-plus">{plan.plus}</p>}
          <ul>
            {(short ? plan.highlights : plan.features).map((feature) => (
              <li key={feature}>
                <Check aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
          <a className="mk-price-go" href={planLink(plan.name)}>
            {plan.cta}
          </a>
        </article>
      ))}
    </div>
  );
}

/** The big closing band. */
export function Closing({
  title,
  text,
  actions,
}: {
  title: ReactNode;
  text: string;
  actions: ReactNode;
}) {
  return (
    <section className="mk-closing">
      <span className="mk-ring" aria-hidden="true" />
      <div className="mk-wrap">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="mk-actions">{actions}</div>
      </div>
    </section>
  );
}

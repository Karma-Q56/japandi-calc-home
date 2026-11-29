import type { ComponentType, ReactNode } from "react";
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
}: {
  kicker?: string;
  title: ReactNode;
  text?: ReactNode;
}) {
  return (
    <div className="mk-head">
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
  tone = "solid",
}: {
  href: string;
  children: ReactNode;
  tone?: "solid" | "line";
}) {
  return (
    <a className={`mk-btn mk-btn-${tone}`} href={href}>
      <span>{children}</span>
      <ArrowRight size={20} aria-hidden="true" />
    </a>
  );
}

/** The first screen of every inner page. */
export function PageHero({
  kicker,
  title,
  text,
  actions,
  art,
}: {
  kicker: string;
  title: ReactNode;
  text: ReactNode;
  actions?: ReactNode;
  art?: ReactNode;
}) {
  return (
    <section className={`mk-hero${art ? "" : " is-plain"}`}>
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

/** Numbered rows, for steps that read well as plain text. */
export function Steps({ items }: { items: ReadonlyArray<{ title: string; text: string }> }) {
  return (
    <ol className="q-steps">
      {items.map((item, index) => (
        <li key={item.title}>
          <span className="q-number" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Numbered steps, each beside a picture of the product. The pictures swap sides. */
export function Walk({
  items,
}: {
  items: ReadonlyArray<{ title: string; text: string; screen: ReactNode }>;
}) {
  return (
    <ol className="q-walk">
      {items.map((item, index) => (
        <li key={item.title}>
          <div>
            <span className="q-number" aria-hidden="true">
              {index + 1}
            </span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </div>
          <div className="q-panel" aria-hidden="true">
            <Phone>{item.screen}</Phone>
          </div>
        </li>
      ))}
    </ol>
  );
}

export type Point = {
  title: string;
  text: string;
  /** The lowest plan that has it. Left out when every plan does. */
  from?: string;
  icon?: ComponentType<{ "aria-hidden"?: boolean }>;
};

/** A short list of things you get, one line each. `wide` puts them in two columns. */
export function Points({ items, wide = false }: { items: ReadonlyArray<Point>; wide?: boolean }) {
  return (
    <ul className={`q-points${wide ? " is-wide" : ""}`}>
      {items.map((item) => {
        const Icon = item.icon ?? Check;
        return (
          <li key={item.title}>
            <Icon aria-hidden />
            <h3>
              {item.title}
              {item.from && <span className="q-from"> {item.from}</span>}
            </h3>
            <p>{item.text}</p>
          </li>
        );
      })}
    </ul>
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
          <span key={index} className={`mk-stamp${on ? " is-on" : ""}${last ? " is-prize" : ""}`}>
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
          <div className="mk-price-head">
            <Heading>{plan.name}</Heading>
            {plan.tag && <span className="mk-price-tag">{plan.tag}</span>}
          </div>
          <p className="mk-price-promise">
            <strong>{plan.promise}</strong> {plan.description}
          </p>
          <div className="mk-price-amount">
            {rand(plan.price)} <small>a month</small>
          </div>
          <p className="mk-price-trial">{plan.trial}</p>
          <a className="mk-price-go" href={planLink(plan.name)}>
            {plan.cta}
          </a>
          <p className="mk-price-plus">{plan.plus ?? "You get:"}</p>
          <ul>
            {(short ? plan.highlights : plan.features).map((feature) => (
              <li key={feature}>
                <Check aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

/** The closing band at the bottom of a page. */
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
      <div className="mk-wrap">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <div className="mk-actions">{actions}</div>
      </div>
    </section>
  );
}

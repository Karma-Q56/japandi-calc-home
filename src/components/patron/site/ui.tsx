import type { ComponentType, ReactNode } from "react";
import { Check } from "lucide-react";
import { planLink, plans, rand } from "@/lib/patron";
import { freePlan } from "@/data/pricing";
import { BowlArt, BurgerArt, CakeArt, CoffeeArt, CroissantArt, GiftArt } from "./art";

export function SectionHead({ title, text }: { title: ReactNode; text?: ReactNode }) {
  return (
    <div className="mk-head">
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
    </a>
  );
}

/** Three food drawings in coloured circles, for pages without their own picture. */
export function ArtTrio() {
  return (
    <div className="mk-trio" aria-hidden="true">
      <span>
        <CoffeeArt />
      </span>
      <span>
        <CroissantArt />
      </span>
      <span>
        <CakeArt />
      </span>
    </div>
  );
}

/** The first screen of every inner page. */
export function PageHero({
  title,
  text,
  actions,
  art,
  tone = "sun",
}: {
  title: ReactNode;
  text: ReactNode;
  actions?: ReactNode;
  art?: ReactNode;
  tone?: "sun" | "blush" | "mint";
}) {
  return (
    <section className={`mk-hero is-${tone}${art ? " has-art" : ""}`}>
      <div className="mk-wrap mk-hero-grid">
        <div className="mk-hero-copy">
          <h1>{title}</h1>
          <p className="mk-lede">{text}</p>
          {actions && <div className="mk-actions">{actions}</div>}
        </div>
        <div className="mk-hero-art">{art ?? <ArtTrio />}</div>
      </div>
    </section>
  );
}

/** The kinds of places on reTable. Not links while the Find page is hidden (18 December 2026). */
const cravings = [
  { type: "cafe", label: "Coffee", Picture: CoffeeArt },
  { type: "bakery", label: "Fresh baking", Picture: CroissantArt },
  { type: "restaurant", label: "A proper meal", Picture: BowlArt },
  { type: "takeaway", label: "Takeaway", Picture: BurgerArt },
] as const;

export function Cravings() {
  return (
    <ul className="w-cravings">
      {cravings.map(({ type, label, Picture }) => (
        <li key={type}>
          <span className="w-craving-tile">
            <span className="w-plate">
              <Picture />
            </span>
            <span className="w-craving-name">{label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const treats = [
  { title: "A free coffee", when: "When your card is full", Picture: CoffeeArt },
  { title: "A slice of cake", when: "For your birthday", Picture: CakeArt },
  { title: "10% off lunch", when: "For bringing a friend", Picture: BurgerArt },
  { title: "R30 off your bill", when: "For finishing a challenge", Picture: BowlArt },
] as const;

/** Example treats, drawn as tickets. Each place picks its own. */
export function Tickets() {
  return (
    <ul className="w-tickets">
      {treats.map(({ title, when, Picture }) => (
        <li key={title}>
          <span className="w-ticket-art">
            <Picture />
          </span>
          <div>
            <h3>{title}</h3>
            <p>{when}</p>
          </div>
        </li>
      ))}
    </ul>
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
            <span className={`q-icon${item.icon ? "" : " is-check"}`} aria-hidden="true">
              <Icon aria-hidden />
            </span>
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

/** The top line of a phone screen: the time, signal, wifi and battery. */
function StatusBar() {
  return (
    <div className="mk-status" aria-hidden="true">
      <span className="mk-status-time">9:41</span>
      <span className="mk-status-icons">
        <svg viewBox="0 0 18 12" width="18" height="12">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12" width="16" height="12">
          <path d="M8 2.3c2.5 0 4.8 1 6.5 2.6l1.2-1.2A10.9 10.9 0 0 0 8 .6 10.9 10.9 0 0 0 .3 3.7l1.2 1.2A9.2 9.2 0 0 1 8 2.3z" />
          <path d="M8 5.7c1.6 0 3 .6 4.1 1.6l1.2-1.2A7.5 7.5 0 0 0 8 4a7.5 7.5 0 0 0-5.3 2.1l1.2 1.2c1.1-1 2.5-1.6 4.1-1.6z" />
          <path d="M8 9.1c.7 0 1.3.3 1.8.7L8 11.6 6.2 9.8c.5-.4 1.1-.7 1.8-.7z" />
        </svg>
        <svg viewBox="0 0 27 13" width="24" height="12">
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="12"
            rx="3.6"
            fill="none"
            stroke="currentColor"
            opacity="0.4"
          />
          <rect x="2.2" y="2.2" width="17" height="8.6" rx="2.2" />
          <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2z" opacity="0.45" />
        </svg>
      </span>
    </div>
  );
}

/** A phone drawn in code, with real looking frame, buttons and glass. */
export function Phone({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="mk-phone" role={label ? "img" : undefined} aria-label={label}>
      <span className="mk-phone-key is-action" aria-hidden="true" />
      <span className="mk-phone-key is-up" aria-hidden="true" />
      <span className="mk-phone-key is-down" aria-hidden="true" />
      <span className="mk-phone-key is-power" aria-hidden="true" />
      <div className="mk-phone-glass">
        <StatusBar />
        <span className="mk-phone-island" aria-hidden="true" />
        <div className="mk-phone-screen">{children}</div>
        <span className="mk-phone-home" aria-hidden="true" />
      </div>
    </div>
  );
}

/** The drawings that appear as ink on a stamp card, in order. */
const stampArt = [CoffeeArt, CroissantArt, BurgerArt, CakeArt, BowlArt, CoffeeArt, CroissantArt];

/**
 * The circles on a stamp card. Filled ones show a food drawing in ink, and the
 * last one is the treat. `fresh` marks a stamp that was just added.
 */
export function Stamps({
  filled,
  total = 8,
  fresh,
}: {
  filled: number;
  total?: number;
  fresh?: number | undefined;
}) {
  return (
    <div className="mk-stamps">
      {Array.from({ length: total }, (_, index) => {
        const last = index === total - 1;
        const on = index < filled;
        const Picture = stampArt[index % stampArt.length]!;
        const state = `${on ? " is-on" : ""}${last ? " is-prize" : ""}`;
        return (
          <span key={index} className={`mk-stamp${state}${index === fresh ? " is-new" : ""}`}>
            {last ? <GiftArt /> : on ? <Picture /> : index + 1}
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

/**
 * The four plans, Free first. Every card shows only its main lines; the compare table on the
 * pricing page has the rest.
 */
export function PriceCards({ headingLevel = "h3" }: { headingLevel?: "h2" | "h3"; short?: boolean }) {
  const Heading = headingLevel;
  const cards = [
    {
      name: freePlan.name,
      tag: undefined,
      promise: freePlan.promise,
      description: freePlan.description,
      price: freePlan.price,
      trial: freePlan.trial,
      cta: freePlan.cta,
      plus: "You get:",
      highlights: freePlan.highlights,
    },
    ...plans,
  ];
  return (
    <div className="mk-prices">
      {cards.map((plan) => (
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
          {plan.trial ? <p className="mk-price-trial">{plan.trial}</p> : null}
          <a className="mk-price-go" href={planLink(plan.name)}>
            {plan.cta}
          </a>
          <p className="mk-price-plus">{plan.plus ?? "You get:"}</p>
          <ul>
            {plan.highlights.map((feature) => (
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

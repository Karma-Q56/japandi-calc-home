import { useEffect, useState } from "react";
import { Bell, Gift, ScanLine } from "lucide-react";

const seenKey = (slug: string) => `patron.guest-welcome.${slug}`;

/**
 * A light welcome on a guest's card, the first time they open it: three short lines on how the card
 * works, then "Got it". It sits in the page (no pop-up) and can be opened again from a small link.
 */
export function GuestWelcome({
  slug,
  firstName,
  stampsRequired,
  reward,
  messagesHref,
}: {
  slug: string;
  firstName?: string | undefined;
  stampsRequired: number;
  /** What the full card gives, for example "a free coffee". */
  reward: string;
  messagesHref: string;
}) {
  const [state, setState] = useState<"loading" | "open" | "closed">("loading");
  useEffect(() => {
    try {
      setState(window.localStorage.getItem(seenKey(slug)) ? "closed" : "open");
    } catch {
      setState("open");
    }
  }, [slug]);

  const close = () => {
    setState("closed");
    try {
      window.localStorage.setItem(seenKey(slug), "1");
    } catch {
      // Private windows can refuse storage. The welcome then shows again next time.
    }
  };

  if (state === "loading") return null;
  if (state === "closed") {
    return (
      <p className="gw-recall">
        <button type="button" className="gw-recall-button" onClick={() => setState("open")}>
          How your card works
        </button>
      </p>
    );
  }
  return (
    <section className="gw-card" aria-labelledby="gw-title">
      <h2 id="gw-title">
        {firstName ? `Welcome, ${firstName}.` : "Welcome to your card."} Here is how it works.
      </h2>
      <ul>
        <li>
          <span className="gw-icon" aria-hidden="true">
            <ScanLine size={20} />
          </span>
          <span>
            <strong>Show this card at the till.</strong> Staff give you one stamp each visit. No app
            and no paper card.
          </span>
        </li>
        <li>
          <span className="gw-icon" aria-hidden="true">
            <Gift size={20} />
          </span>
          <span>
            <strong>
              {stampsRequired} stamps get you {reward}.
            </strong>{" "}
            When it is ready, it shows here. Show it to staff to use it.
          </span>
        </li>
        <li>
          <span className="gw-icon" aria-hidden="true">
            <Bell size={20} />
          </span>
          <span>
            <strong>You choose what they send you.</strong>{" "}
            <a href={messagesHref}>Choose your messages</a> any time. Your card works either way.
          </span>
        </li>
      </ul>
      <button type="button" className="builder-secondary gw-got-it" onClick={close}>
        Got it
      </button>
    </section>
  );
}

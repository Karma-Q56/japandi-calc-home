import { useState, type CSSProperties } from "react";
import { Mail } from "lucide-react";
import { commercial } from "@/lib/patron";

/** Made up guests. "days" means days since the last visit. */
const guests: Array<{ name: string; x: number; y: number; days?: number }> = [
  { name: "Thandi", x: 63, y: 27 },
  { name: "Sam", x: 25, y: 30, days: 24 },
  { name: "Aisha", x: 45, y: 56 },
  { name: "Lerato", x: 76, y: 63, days: 31 },
  { name: "Pieter", x: 53, y: 79 },
  { name: "Neo", x: 23, y: 65, days: 22 },
  { name: "Zanele", x: 43, y: 17 },
  { name: "Kabelo", x: 73, y: 45 },
];

const missed = guests.filter((guest) => guest.days);

const tools = [
  { name: "Stamp card", text: "Your own card with your own reward.", glow: "#ffd23f" },
  { name: "QR sign", text: "Guests scan it and join.", glow: "#3ee6b0" },
  { name: "Guest list", text: "See who comes back.", glow: "#ff7ac6" },
  { name: "SMS offers", text: "Only to guests who said yes.", glow: "#8fd6ff" },
  { name: "Spin wheel", text: "A bit of fun for your guests.", glow: "#ff9a66" },
  { name: "Menu and specials", text: "Show what is good today.", glow: "#c8ff5a" },
];

/** Night falls and we step behind the counter: what a shop owner gets. */
export function Counter() {
  const [round, setRound] = useState(0);
  const sent = round > 0;
  const total = `R${(missed.length * commercial.smsEstimate).toFixed(2)}`;
  return (
    <section className="st-counter" id="counter" aria-labelledby="counter-title">
      <div className="st-wrap">
        <p className="st-open">Open late for shop owners</p>
        <h2 id="counter-title">Now step behind the counter.</h2>
        <p className="st-sub">See who has not come back. Send them a good reason to visit.</p>

        <div className="st-counter-grid">
          <div className={`st-radar${sent ? " is-sent" : ""}`} aria-hidden="true">
            <span className="st-sweep" />
            <span className="st-you">Your shop</span>
            {guests.map((guest) => (
              <span
                key={guest.name}
                className={`st-guest${guest.days ? " is-away" : ""}`}
                style={{ "--x": `${guest.x}%`, "--y": `${guest.y}%` } as CSSProperties}
              >
                <i />
                <b>{guest.name}</b>
              </span>
            ))}
            {sent &&
              missed.map((guest, index) => (
                <span
                  key={`${round}-${guest.name}`}
                  className="st-mail"
                  style={
                    {
                      "--x": `${guest.x}%`,
                      "--y": `${guest.y}%`,
                      animationDelay: `${index * 160}ms`,
                    } as CSSProperties
                  }
                >
                  <Mail />
                </span>
              ))}
          </div>

          <div className="st-offer">
            <p className="st-tag">Example</p>
            <h3>{missed.length} guests have not come in 3 weeks.</h3>
            <ul>
              {missed.map((guest) => (
                <li key={guest.name}>
                  <b>{guest.name}</b>
                  <span>{guest.days} days ago</span>
                </li>
              ))}
            </ul>
            <p className="st-text">We miss you! Coffee is on us this Friday. Reply STOP to stop.</p>
            <p className="st-cost">
              {missed.length} texts, about {total}. You see the cost before you send.
            </p>
            <button type="button" className="st-btn st-btn-sun" onClick={() => setRound(round + 1)}>
              Send them an offer
            </button>
            <p className="st-done" aria-live="polite">
              {sent
                ? "Done. This was only a show, nothing was sent."
                : "Try it. Nothing is really sent."}
            </p>
          </div>
        </div>

        <ul className="st-signs">
          {tools.map((tool) => (
            <li key={tool.name} style={{ "--glow": tool.glow } as CSSProperties}>
              <h3>{tool.name}</h3>
              <p>{tool.text}</p>
            </li>
          ))}
        </ul>
        <div className="st-actions">
          <a className="st-btn st-btn-sun" href="/for-business">
            See what owners get
          </a>
          <a className="st-btn st-btn-cream" href="/contact">
            Talk to us
          </a>
        </div>
      </div>
    </section>
  );
}

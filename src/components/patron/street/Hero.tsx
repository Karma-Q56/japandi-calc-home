import { Gift, Stamp } from "lucide-react";
import { Balloon, Cloud, Skyline, Walker } from "./art";

/** The first screen: a sunny morning at the start of the street. */
export function StreetHero() {
  return (
    <section className="st-hero">
      <div className="st-hero-sky" aria-hidden="true">
        <span className="st-rays" />
        <span className="st-hero-sun" />
        <Cloud className="c1" />
        <Cloud className="c2" />
        <Cloud className="c3" />
        <Balloon />
      </div>

      <div className="st-wrap st-hero-grid">
        <div className="st-hero-copy">
          <p className="st-hello">Welcome to Patron Street</p>
          <h1>
            <span>Walk the street.</span> <span>Fill your card.</span>
          </h1>
          <p className="st-lede">
            Patron is a stamp card on your phone for local shops. No app. No paper.
          </p>
          <div className="st-actions">
            <a className="st-btn st-btn-night" href="#street">
              Start walking
            </a>
            <a className="st-btn st-btn-cream" href="/for-business">
              I own a shop
            </a>
          </div>
        </div>
        <div className="st-hero-card" aria-hidden="true">
          <div className="st-bigcard">
            <p>
              <b>Morning Cup</b>
              <span>Example</span>
            </p>
            <div className="st-bigdots">
              {Array.from({ length: 8 }, (_, index) => (
                <i key={index} className={index < 6 ? "is-on" : undefined}>
                  {index === 7 ? <Gift /> : index < 6 ? <Stamp /> : index + 1}
                </i>
              ))}
            </div>
            <p>2 more for a free coffee</p>
          </div>
          <span className="st-plus">+1 stamp</span>
        </div>
      </div>

      <div className="st-hero-ground" aria-hidden="true">
        <Skyline seed={11} className="is-back-row" />
        <Skyline seed={29} className="is-front-row" />
        <span className="st-ground" />
        <Walker />
      </div>
    </section>
  );
}

const words = ["Stamps", "Free treats", "Spin to win", "No app", "No paper cards"];

function Run({ className }: { className: string }) {
  return (
    <div className={`st-tape ${className}`}>
      <div className="st-tape-run">
        {[0, 1].map((copy) => (
          <span key={copy}>
            {words.map((word) => (
              <b key={word}>
                {word}
                <Stamp />
              </b>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Two crossed bands between the morning and the street. */
export function Tapes() {
  return (
    <div className="st-tapes" aria-hidden="true">
      <Run className="is-red" />
      <Run className="is-yellow" />
    </div>
  );
}

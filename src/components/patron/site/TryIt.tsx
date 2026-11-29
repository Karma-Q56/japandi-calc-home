import { useState } from "react";
import { Gift, RotateCcw, Stamp } from "lucide-react";
import { Kicker, Stamps } from "./ui";

const PRIZES = ["Free coffee", "Free cookie", "10% off", "Extra stamp", "Free topping", "R20 off"];
const SLICE = 360 / PRIZES.length;
const TOTAL = 8;
const START = 5;

/** A play version of the guest card and spin wheel. Nothing is saved. */
export function TryIt() {
  const [filled, setFilled] = useState(START);
  const [turn, setTurn] = useState(0);
  const [prize, setPrize] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const full = filled >= TOTAL;

  const spin = () => {
    const next = Math.floor(Math.random() * PRIZES.length);
    // Land the middle of the chosen slice under the pointer, after four full turns.
    const current = turn % 360;
    const target = 360 - (next * SLICE + SLICE / 2);
    setTurn(turn + 1440 + ((target - current + 360) % 360));
    setPrize(next);
    setShown(false);
    const calm =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => setShown(true), calm ? 0 : 2600);
  };

  const reset = () => {
    setFilled(START);
    setPrize(null);
    setShown(false);
  };

  return (
    <section className="mk-section mk-band" id="try-it">
      <div className="mk-wrap">
        <div className="mk-head">
          <Kicker>Try it now</Kicker>
          <h2>Press the button. Fill the card.</h2>
          <p>This is a play card. Nothing is saved.</p>
        </div>
        <div className="mk-try-grid">
          <div className="mk-try-panel">
            <div className="mk-card-top">
              <strong>The Daily Grind</strong>
              <span>Example</span>
            </div>
            <Stamps filled={filled} />
            <p className="mk-try-status" aria-live="polite">
              {full
                ? "Your card is full. You get a free coffee."
                : `${TOTAL - filled} more for a free coffee.`}
            </p>
            <div className="mk-actions">
              <button
                type="button"
                className="mk-btn mk-btn-solid"
                onClick={() => setFilled((value) => Math.min(TOTAL, value + 1))}
                disabled={full}
              >
                <Stamp size={18} aria-hidden="true" /> <span>Add a stamp</span>
              </button>
              {full && (
                <button type="button" className="mk-btn mk-btn-line" onClick={reset}>
                  <RotateCcw size={18} aria-hidden="true" /> <span>Start again</span>
                </button>
              )}
            </div>
          </div>
          <div className="mk-try-panel">
            <div className="mk-wheel-box">
              <span className="mk-wheel-pointer" aria-hidden="true" />
              <div
                className="mk-wheel"
                style={{ transform: `rotate(${turn}deg)` }}
                aria-hidden="true"
              >
                {PRIZES.map((name, index) => (
                  <span key={name} style={{ transform: `rotate(${index * SLICE + SLICE / 2}deg)` }}>
                    <b>{name}</b>
                  </span>
                ))}
              </div>
              <span className="mk-wheel-hub" aria-hidden="true">
                <Gift />
              </span>
            </div>
            <p className="mk-try-status" aria-live="polite">
              {shown && prize !== null
                ? `You won: ${PRIZES[prize]}.`
                : "Some places also give you a spin."}
            </p>
            <button type="button" className="mk-btn mk-btn-line" onClick={spin}>
              <span>Spin the wheel</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

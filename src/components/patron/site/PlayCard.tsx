import { useState } from "react";
import { Stamps } from "./ui";

const TOTAL = 8;
const START = 5;

/** A stamp card visitors can try. Nothing is saved. */
export function PlayCard() {
  const [filled, setFilled] = useState(START);
  const full = filled >= TOTAL;

  return (
    <div className={`mk-card mk-playcard${full ? " is-full" : ""}`}>
      <div className="mk-card-top">
        <strong>The Daily Grind</strong>
        <span>Example</span>
      </div>
      <Stamps filled={filled} fresh={filled > START ? filled - 1 : undefined} />
      <p aria-live="polite">
        {full ? "Card full. Your coffee is free!" : `${TOTAL - filled} more for a free coffee`}
      </p>
      <div className="mk-playcard-actions">
        {full ? (
          <button type="button" className="mk-btn mk-btn-line" onClick={() => setFilled(START)}>
            <span>Start again</span>
          </button>
        ) : (
          <button
            type="button"
            className="mk-btn mk-btn-solid"
            onClick={() => setFilled((value) => Math.min(TOTAL, value + 1))}
          >
            <span>Add a stamp</span>
          </button>
        )}
      </div>
    </div>
  );
}

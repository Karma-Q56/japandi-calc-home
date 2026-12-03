import { useState } from "react";
import { SpinWheelSvg } from "@/components/patron/SpinWheelSvg";
import type { SpinSegment } from "@/data/types";
import { PlayCard } from "./PlayCard";

const PRIZES = ["Free coffee", "Free cookie", "10% off", "Extra stamp", "Free topping", "R20 off"];
const SEGMENTS: SpinSegment[] = PRIZES.map((label, index) => ({
  id: `try-${index}`,
  label,
  weight: 1,
  valueCents: 0,
}));

/** A play version of the guest card and spin wheel. Nothing is saved. */
export function TryIt() {
  const [spinId, setSpinId] = useState(0);
  const [prize, setPrize] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const spin = () => {
    setPrize(Math.floor(Math.random() * PRIZES.length));
    setShown(false);
    setSpinning(true);
    setSpinId((count) => count + 1);
  };

  return (
    <section className="mk-section mk-band" id="try-it">
      <div className="mk-wrap">
        <div className="mk-head">
          <h2>Press the button. Fill the card.</h2>
          <p>This is a play card. Nothing is saved.</p>
        </div>
        <div className="mk-try-grid">
          <div className="mk-try-play">
            <PlayCard />
          </div>
          <div className="mk-try-panel">
            <SpinWheelSvg
              segments={SEGMENTS}
              winnerId={prize === null ? null : SEGMENTS[prize]!.id}
              spinId={spinId}
              onSettled={() => {
                setShown(true);
                setSpinning(false);
              }}
            />
            <p className="mk-try-status" aria-live="polite">
              {shown && prize !== null
                ? `You won: ${PRIZES[prize]}.`
                : "Some places also give you a spin."}
            </p>
            <button type="button" className="mk-btn mk-btn-line" onClick={spin} disabled={spinning}>
              <span>Spin the wheel</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

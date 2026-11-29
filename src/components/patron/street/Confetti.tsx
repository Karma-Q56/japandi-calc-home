import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { motionAllowed } from "./effects";

const colours = ["#ff6b4a", "#ffd23f", "#3ee6b0", "#ff7ac6", "#fff6e8", "#7a5cff"];

/** A burst of paper pieces. Give it a new key to burst again. */
export function Confetti() {
  const [show, setShow] = useState(false);
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, index) => ({
        x: ((index * 53) % 100) - 50,
        y: ((index * 37) % 60) + 20,
        spin: ((index * 97) % 720) - 360,
        delay: (index % 12) * 25,
        colour: colours[index % colours.length]!,
      })),
    [],
  );
  useEffect(() => {
    if (!motionAllowed()) return;
    setShow(true);
    const timer = window.setTimeout(() => setShow(false), 2600);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return null;
  return (
    <span className="st-confetti" aria-hidden="true">
      {pieces.map((piece, index) => (
        <i
          key={index}
          style={
            {
              "--cx": `${piece.x}vmin`,
              "--cy": `${-piece.y}vmin`,
              "--spin": `${piece.spin}deg`,
              animationDelay: `${piece.delay}ms`,
              background: piece.colour,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

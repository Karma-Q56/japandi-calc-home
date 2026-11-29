import { useMemo, type CSSProperties } from "react";
import { Gift, Stamp } from "lucide-react";

/** Drawings for the street on the home page. Everything here is decoration. */

/** The same numbers on the server and in the browser, so the street never jumps. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

export function Skyline({ seed, className }: { seed: number; className: string }) {
  const blocks = useMemo(() => {
    const random = seeded(seed);
    const list: Array<{ x: number; w: number; h: number; roof: number; lights: number[][] }> = [];
    let x = -20;
    while (x < 5400) {
      const w = Math.round(64 + random() * 110);
      const h = Math.round(80 + random() * 150);
      const roof = Math.floor(random() * 4);
      const lights: number[][] = [];
      for (let row = 260 - h + 18; row < 236; row += 28) {
        for (let col = x + 12; col < x + w - 16; col += 24) {
          if (random() > 0.62) lights.push([col, row]);
        }
      }
      list.push({ x, w, h, roof, lights });
      x += w + Math.round(random() * 10);
    }
    return list;
  }, [seed]);

  return (
    <svg
      className={`st-skyline ${className}`}
      width="5400"
      height="260"
      viewBox="0 0 5400 260"
      aria-hidden="true"
    >
      {blocks.map((block) => {
        const top = 260 - block.h;
        const middle = block.x + block.w / 2;
        return (
          <g key={block.x}>
            <rect x={block.x} y={top} width={block.w} height={block.h} rx="3" />
            {block.roof === 1 && (
              <polygon
                points={`${block.x},${top + 1} ${middle},${top - 30} ${block.x + block.w},${top + 1}`}
              />
            )}
            {block.roof === 2 && <circle cx={middle} cy={top + 2} r={Math.min(30, block.w / 3)} />}
            {block.roof === 3 && <rect x={middle - 3} y={top - 36} width="6" height="38" />}
            {block.lights.map(([cx, cy]) => (
              <rect
                key={`${cx}-${cy}`}
                className="st-lit"
                x={cx}
                y={cy}
                width="8"
                height="11"
                rx="1.5"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function Cloud({ className }: { className: string }) {
  return (
    <svg className={`st-cloud ${className}`} viewBox="0 0 160 70" aria-hidden="true">
      <path d="M30 62c-16 0-27-9-27-21 0-11 10-20 23-20 3 0 6 0 8 1C40 9 53 2 69 2c20 0 36 12 39 28 3-2 8-3 12-3 20 0 37 8 37 19s-12 16-27 16z" />
    </svg>
  );
}

export function Balloon() {
  return (
    <div className="st-balloon" aria-hidden="true">
      <svg viewBox="0 0 120 170">
        <path
          className="b1"
          d="M60 4C27 4 6 28 6 58c0 32 31 55 44 70h20c13-15 44-38 44-70C114 28 93 4 60 4z"
        />
        <path
          className="b2"
          d="M60 4C42 4 30 28 30 58c0 32 16 55 24 70h12c8-15 24-38 24-70C90 28 78 4 60 4z"
        />
        <path
          className="b3"
          d="M60 4c-6 0-10 24-10 54 0 32 6 55 8 70h4c2-15 8-38 8-70 0-30-4-54-10-54z"
        />
        <path className="rope" d="M50 128l5 22M70 128l-5 22" />
        <rect className="basket" x="47" y="148" width="26" height="18" rx="4" />
      </svg>
      <span>patron.</span>
    </div>
  );
}

/** The guest who walks down the street, with a dog. */
export function Walker() {
  return (
    <div className="st-walker" aria-hidden="true">
      <svg className="st-dog" viewBox="0 0 70 50">
        <path className="tail" d="M12 24C4 20 3 12 6 8" />
        <rect className="paw paw-a" x="16" y="30" width="6" height="18" rx="3" />
        <rect className="paw paw-b" x="24" y="30" width="6" height="18" rx="3" />
        <rect className="paw paw-b" x="40" y="30" width="6" height="18" rx="3" />
        <rect className="paw paw-a" x="48" y="30" width="6" height="18" rx="3" />
        <rect className="coat" x="10" y="19" width="46" height="19" rx="9.5" />
        <circle className="coat" cx="54" cy="17" r="12" />
        <ellipse className="ear" cx="48" cy="13" rx="5" ry="10" transform="rotate(24 48 13)" />
        <circle className="ink" cx="58" cy="14" r="1.8" />
        <circle className="ink" cx="66" cy="19" r="2.6" />
        <rect className="collar" x="44" y="25" width="14" height="4" rx="2" />
      </svg>
      <svg className="st-person" viewBox="0 0 70 112">
        <g className="leg leg-back">
          <rect className="trousers-far" x="30" y="66" width="10" height="38" rx="5" />
          <rect className="shoe" x="29" y="99" width="18" height="9" rx="4.5" />
        </g>
        <g className="arm arm-back">
          <rect className="jacket-far" x="30" y="40" width="8" height="30" rx="4" />
        </g>
        <rect className="pack" x="12" y="40" width="16" height="26" rx="7" />
        <rect className="jacket" x="22" y="36" width="27" height="37" rx="12" />
        <circle className="skin" cx="37" cy="21" r="14" />
        <path
          className="hair"
          d="M22 22C20 6 36 1 46 7c5 3 7 7 6 11-8 1-15-1-19-5-1 6-5 10-11 9z"
        />
        <circle className="ink" cx="44" cy="21" r="1.9" />
        <path className="smile" d="M41 28q4 3 7 0" />
        <g className="leg leg-front">
          <rect className="trousers" x="30" y="66" width="10" height="38" rx="5" />
          <rect className="shoe" x="29" y="99" width="18" height="9" rx="4.5" />
        </g>
        <g className="arm arm-front">
          <rect className="jacket-arm" x="31" y="40" width="9" height="27" rx="4.5" />
          <circle className="skin" cx="35.5" cy="68" r="4.5" />
          <rect className="phone" x="35" y="60" width="10" height="16" rx="2.5" />
        </g>
      </svg>
    </div>
  );
}

export function Lamp() {
  return (
    <span className="st-lamp" aria-hidden="true">
      <i />
    </span>
  );
}

export function Tree() {
  return (
    <svg className="st-tree" viewBox="0 0 60 120" aria-hidden="true">
      <rect className="trunk" x="26" y="62" width="8" height="58" rx="3" />
      <circle className="leaf-a" cx="30" cy="40" r="28" />
      <circle className="leaf-b" cx="20" cy="52" r="17" />
      <circle className="leaf-b" cx="43" cy="30" r="14" />
    </svg>
  );
}

/* ---------- What you see in each shop window ---------- */

function Dots({ filled }: { filled: number }) {
  return (
    <span className="sc-dots">
      {Array.from({ length: 8 }, (_, index) => (
        <i
          key={index}
          className={index < filled ? "is-on" : undefined}
          style={{ "--i": index } as CSSProperties}
        >
          {index === 7 ? <Gift /> : index < filled ? <Stamp /> : null}
        </i>
      ))}
    </span>
  );
}

/** A fixed pattern that looks like a code to scan. It does not link anywhere. */
const codeRows = [
  "111010111",
  "101001101",
  "111011111",
  "000110000",
  "110101011",
  "010011010",
  "111001101",
  "101010010",
  "111011011",
];

function ScanScene() {
  return (
    <div className="sc sc-scan">
      <span className="sc-sign">
        <svg viewBox="0 0 9 9">
          {codeRows.flatMap((row, y) =>
            [...row].map((cell, x) =>
              cell === "1" ? (
                <rect key={`${x}-${y}`} x={x} y={y} width="1.04" height="1.04" />
              ) : null,
            ),
          )}
        </svg>
        <b>Scan me</b>
      </span>
      <span className="sc-phone">
        <span className="sc-beam" />
        <span className="sc-corner" />
      </span>
    </div>
  );
}

function NoPaperScene() {
  return (
    <div className="sc sc-paper">
      <span className="sc-old">
        <b>Stamp card</b>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="sc-phone is-card">
        <b>My card</b>
        <Dots filled={3} />
      </span>
    </div>
  );
}

function PinScene() {
  return (
    <div className="sc sc-pin">
      <span className="sc-pad">
        <span className="sc-code">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="sc-keys">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((key) => (
            <i key={key}>{key}</i>
          ))}
        </span>
      </span>
      <span className="sc-thunk">
        <Stamp />
        <b>Stamp added</b>
      </span>
    </div>
  );
}

function RewardScene() {
  return (
    <div className="sc sc-reward">
      <span className="sc-gift">
        <Gift />
      </span>
      <span className="sc-slip">
        <b>Free noodles</b>
        <Dots filled={8} />
      </span>
    </div>
  );
}

function WheelScene() {
  return (
    <div className="sc sc-wheel">
      <span className="sc-pointer" />
      <span className="sc-disc" />
      <span className="sc-hub">Spin</span>
    </div>
  );
}

function ChallengeScene() {
  return (
    <div className="sc sc-goal">
      <b>Come 3 times this week</b>
      <span className="sc-stars">
        <i className="is-on">1</i>
        <i className="is-on">2</i>
        <i>3</i>
      </span>
      <span className="sc-bar">
        <i />
      </span>
      <small>Prize: 2 extra stamps</small>
    </div>
  );
}

function SmsScene() {
  return (
    <div className="sc sc-sms">
      <small>Grill House</small>
      <span className="sc-msg">Free chips with any burger on Friday.</span>
      <span className="sc-msg is-small">Reply STOP to stop.</span>
      <span className="sc-msg is-me">See you Friday!</span>
    </div>
  );
}

function PlacesScene() {
  return (
    <div className="sc sc-places">
      <b>My places</b>
      {["Morning Cup", "Corner Bakery", "Moon Diner"].map((name, index) => (
        <span key={name} style={{ "--i": index } as CSSProperties}>
          {name}
          <i>Joined</i>
        </span>
      ))}
    </div>
  );
}

const scenes = {
  scan: ScanScene,
  paper: NoPaperScene,
  pin: PinScene,
  reward: RewardScene,
  wheel: WheelScene,
  goal: ChallengeScene,
  sms: SmsScene,
  places: PlacesScene,
};

export type SceneName = keyof typeof scenes;

export function Scene({ name }: { name: SceneName }) {
  const Picture = scenes[name];
  return <Picture />;
}

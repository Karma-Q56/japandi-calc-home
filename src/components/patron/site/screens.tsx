import { Check, MessageSquare, Palette, QrCode, Stamp } from "lucide-react";
import { commercial } from "@/lib/patron";
import { GiftArt } from "./art";
import { Stamps } from "./ui";

/** Small pictures of the product, drawn in code. All names and numbers are examples. */

const QR_SIZE = 13;
const isEye = (x: number, y: number) =>
  (x < 4 && y < 4) || (x > QR_SIZE - 5 && y < 4) || (x < 4 && y > QR_SIZE - 5);

/** A drawn pattern that looks like a QR code. It does not scan. */
export function QrArt() {
  return (
    <svg className="mk-qr" viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} aria-hidden="true">
      {Array.from({ length: QR_SIZE * QR_SIZE }, (_, index) => {
        const x = index % QR_SIZE;
        const y = Math.floor(index / QR_SIZE);
        // A fixed scatter, so the picture is the same on every load.
        if (isEye(x, y) || ((x * 37 + y * 91 + x * y * 53 + 7) % 101) % 9 > 4) return null;
        return <rect key={index} x={x} y={y} width="0.92" height="0.92" rx="0.12" />;
      })}
      {[
        [0, 0],
        [QR_SIZE - 3.6, 0],
        [0, QR_SIZE - 3.6],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect
            x={x! + 0.35}
            y={y! + 0.35}
            width="2.9"
            height="2.9"
            rx="0.35"
            fill="none"
            strokeWidth="0.7"
            stroke="currentColor"
          />
          <rect x={x! + 1.2} y={y! + 1.2} width="1.2" height="1.2" rx="0.15" />
        </g>
      ))}
    </svg>
  );
}

export function ScanScreen() {
  return (
    <div className="mk-screen mk-screen-scan">
      <span className="mk-screen-title">Scan to join</span>
      <div className="mk-scan-box">
        <QrArt />
      </div>
      <p>On the counter or your table</p>
    </div>
  );
}

export function CardScreen({ filled, note }: { filled: number; note: string }) {
  return (
    <div className="mk-screen">
      <span className="mk-screen-title">The Daily Grind</span>
      <p>Your stamp card</p>
      <Stamps filled={filled} />
      <span className="mk-screen-pill">
        <Check size={16} aria-hidden="true" /> {note}
      </span>
    </div>
  );
}

export function RewardScreen() {
  return (
    <div className="mk-screen mk-screen-reward">
      <span className="mk-reward-badge">
        <GiftArt />
      </span>
      <span className="mk-screen-title">Free coffee</span>
      <p>Show this at the till</p>
      <span className="mk-screen-code">DG 4821</span>
    </div>
  );
}

export function OfferScreen() {
  return (
    <div className="mk-screen">
      <span className="mk-screen-title">
        <MessageSquare size={20} aria-hidden="true" /> Message
      </span>
      <div className="mk-bubble">
        Hi Thandi. We miss you. Come on Tuesday and get a free coffee with breakfast.
        <small>The Daily Grind. Reply STOP to stop.</small>
      </div>
    </div>
  );
}

export function SetupScreen() {
  return (
    <div className="mk-screen">
      <span className="mk-screen-title">
        <Palette size={20} aria-hidden="true" /> Your card
      </span>
      <p>Pick your colours</p>
      <div className="mk-swatches">
        <i /> <i /> <i /> <i />
      </div>
      <Stamps filled={0} />
      <span className="mk-screen-pill">
        <QrCode size={16} aria-hidden="true" /> QR signs ready
      </span>
    </div>
  );
}

export function TillScreen() {
  return (
    <div className="mk-screen">
      <span className="mk-screen-title">Till</span>
      <p>Thandi M. has 4 of 8</p>
      <span className="mk-till-button">
        <Stamp aria-hidden="true" /> Add stamp
      </span>
      <span className="mk-screen-pill">
        <Check size={16} aria-hidden="true" /> Now 5 of 8
      </span>
    </div>
  );
}

export function SendScreen() {
  return (
    <div className="mk-screen">
      <span className="mk-screen-title">New offer</span>
      <p>Not seen for 30 days</p>
      <span className="mk-big-number">84 guests</span>
      <div className="mk-bubble">A free coffee with breakfast this Tuesday.</div>
      <span className="mk-screen-pill">SMS cost: R{(84 * commercial.smsPrice).toFixed(2)}</span>
    </div>
  );
}

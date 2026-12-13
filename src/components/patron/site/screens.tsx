import { Check, ChevronLeft, QrCode, Stamp } from "lucide-react";
import cafePhoto from "@/assets/cafe-hero.jpg";
import { commercial } from "@/lib/patron";
import { CoffeeArt, GiftArt } from "./art";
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

/** The little round logo of the example cafe. */
function CafeMark() {
  return (
    <span className="mk-app-logo">
      <CoffeeArt />
    </span>
  );
}

/** The top bar of the example guest app. */
function AppBar({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mk-appbar">
      <CafeMark />
      <span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}

/** The phone camera pointed at the sign on the counter. */
export function ScanScreen() {
  return (
    <div className="mk-screen mk-screen-scan">
      <img className="mk-scan-photo" src={cafePhoto} alt="" />
      <span className="mk-scan-banner">
        <QrCode size={18} aria-hidden="true" />
        <span>
          <b>Open The Daily Grind card</b>
          <small>retable.co.za</small>
        </span>
      </span>
      <div className="mk-scan-sign">
        <span className="mk-scan-corners">
          <QrArt />
        </span>
        <b>Scan to join</b>
      </div>
      <span className="mk-scan-zoom">1x</span>
      <span className="mk-scan-shutter" />
    </div>
  );
}

export function CardScreen({ filled, note }: { filled: number; note: string }) {
  return (
    <div className="mk-screen mk-screen-app">
      <AppBar title="The Daily Grind" sub="Parkhurst" />
      <div className="mk-app-card">
        <span className="mk-app-card-top">
          <b>Your stamp card</b>
          <small>{filled} of 8</small>
        </span>
        <Stamps filled={filled} />
      </div>
      <span className="mk-screen-pill">
        <Check size={16} aria-hidden="true" /> {note}
      </span>
      <div className="mk-app-row is-reward">
        <GiftArt />
        <span>
          <b>Free coffee</b>
          <small>When your card is full</small>
        </span>
      </div>
    </div>
  );
}

export function RewardScreen() {
  return (
    <div className="mk-screen mk-screen-app">
      <AppBar title="The Daily Grind" sub="Your reward" />
      <div className="mk-app-card mk-reward">
        <span className="mk-reward-badge">
          <GiftArt />
        </span>
        <span className="mk-screen-title">Free coffee</span>
        <p>Show this at the till</p>
        <span className="mk-screen-code">DG 4821</span>
      </div>
      <p className="mk-app-fine">Use it within 30 days</p>
    </div>
  );
}

/** A text message on the guest's phone. */
export function OfferScreen() {
  return (
    <div className="mk-screen mk-screen-sms">
      <div className="mk-sms-head">
        <ChevronLeft size={22} aria-hidden="true" />
        <span className="mk-sms-avatar">DG</span>
        <small>DailyGrind</small>
      </div>
      <div className="mk-sms-thread">
        <small className="mk-sms-time">Today 09:12</small>
        <div className="mk-bubble">
          Hi Thandi. We miss you. Come on Tuesday and get a free coffee with breakfast.
          <small>The Daily Grind. Reply STOP to stop.</small>
        </div>
      </div>
      <div className="mk-sms-input">Text Message</div>
    </div>
  );
}

export function SetupScreen() {
  return (
    <div className="mk-screen mk-screen-app">
      <div className="mk-app-head">
        <b>Your card</b>
        <small>Pick your colours</small>
      </div>
      <div className="mk-swatches">
        <i /> <i /> <i /> <i />
      </div>
      <div className="mk-app-card">
        <span className="mk-app-card-top">
          <b>The Daily Grind</b>
        </span>
        <Stamps filled={0} />
      </div>
      <span className="mk-screen-pill">
        <QrCode size={16} aria-hidden="true" /> QR signs ready
      </span>
    </div>
  );
}

export function TillScreen() {
  return (
    <div className="mk-screen mk-screen-app">
      <div className="mk-app-head">
        <b>Till</b>
        <small>Front counter</small>
      </div>
      <div className="mk-app-card mk-guest">
        <span className="mk-guest-face">TM</span>
        <span>
          <b>Thandi M.</b>
          <small>Has 4 of 8 stamps</small>
        </span>
      </div>
      <span className="mk-till-button">
        <Stamp aria-hidden="true" /> Add stamp
      </span>
      <span className="mk-screen-pill">
        <Check size={16} aria-hidden="true" /> Now 5 of 8
      </span>
      <span className="mk-app-label">Today</span>
      <ul className="mk-app-list">
        <li>
          <span>Lerato P.</span>
          <span>Stamp 08:52</span>
        </li>
        <li>
          <span>Sam N.</span>
          <span>Free coffee 08:31</span>
        </li>
      </ul>
    </div>
  );
}

export function SendScreen() {
  return (
    <div className="mk-screen mk-screen-app">
      <div className="mk-app-head">
        <b>New offer</b>
        <small>Not seen for 30 days</small>
      </div>
      <div className="mk-app-card mk-send">
        <span className="mk-big-number">84 guests</span>
        <div className="mk-bubble">A free coffee with breakfast this Tuesday.</div>
      </div>
      <div className="mk-app-row">
        <span>SMS cost</span>
        <b>R{(84 * commercial.smsPrice).toFixed(2)}</b>
      </div>
      <span className="mk-till-button">Send offer</span>
    </div>
  );
}

import { CalendarDays, MessageSquare, QrCode, Stamp, TrendingUp, Users } from "lucide-react";
import { QrArt } from "./screens";

/** What a restaurant gets, each with a small picture. All data is example data. */
export function OwnerTools() {
  return (
    <>
      <div className="mk-bento">
        <article className="mk-tile mk-tile-wide mk-tone-pine">
          <Users aria-hidden="true" />
          <h3>Your guest list</h3>
          <p>See who joined, who came back and who you have not seen.</p>
          <ul className="mk-guests">
            {[
              ["TM", "Thandi M.", "Today"],
              ["SP", "Sipho P.", "Yesterday"],
              ["JN", "James N.", "30 days ago"],
            ].map(([initials, name, seen]) => (
              <li key={name}>
                <i>{initials}</i>
                <span>{name}</span>
                <em>{seen}</em>
              </li>
            ))}
          </ul>
        </article>
        <article className="mk-tile mk-tone-lime">
          <MessageSquare aria-hidden="true" />
          <h3>SMS offers</h3>
          <p>Only for guests who said yes. You see the cost before you send.</p>
          <div className="mk-bubble">Free coffee with breakfast this Tuesday.</div>
        </article>
        <article className="mk-tile mk-tone-sun">
          <CalendarDays aria-hidden="true" />
          <h3>Fill quiet days</h3>
          <p>Choose your slow day and send a special for it.</p>
          <div className="mk-week">
            {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
              <i key={`${day}-${index}`} className={index === 1 ? "is-on" : undefined}>
                {day}
              </i>
            ))}
          </div>
        </article>
        <article className="mk-tile mk-tone-pink">
          <Stamp aria-hidden="true" />
          <h3>A fast till</h3>
          <p>Big buttons and a PIN for each staff member. Mistakes can be undone.</p>
          <span className="mk-till-button">Add stamp</span>
        </article>
        <article className="mk-tile mk-tone-white">
          <QrCode aria-hidden="true" />
          <h3>One QR code</h3>
          <p>Your menu, specials and sign up in one place.</p>
          <QrArt />
        </article>
        <article className="mk-tile mk-tile-full mk-tone-tomato">
          <TrendingUp aria-hidden="true" />
          <h3>Simple numbers</h3>
          <p>See which offers brought people in.</p>
          <div className="mk-bars" aria-hidden="true">
            {[34, 46, 40, 58, 52, 74, 92].map((height, index) => (
              <i key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </article>
      </div>
      <p className="mk-small">The names and numbers above are examples.</p>
    </>
  );
}

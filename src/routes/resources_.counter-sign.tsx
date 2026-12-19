import { createFileRoute } from "@tanstack/react-router";
import { APP_NAME } from "@/config/app";

// A printable A4 counter sign any restaurant can use (19 December 2026). On reTable, owners print
// the sign with their own QR code from the QR page in their dashboard; this one has a space for it.

export const Route = createFileRoute("/resources_/counter-sign")({
  head: () => ({
    meta: [
      { title: "Printable counter sign | reTable" },
      { name: "description", content: "A free A4 counter sign that tells guests to ask for their stamp card." },
    ],
  }),
  component: CounterSign,
});

function CounterSign() {
  return (
    <main className="print-sign-page">
      <div className="print-sign-tools">
        <a href="/resources">Back to resources</a>
        <button type="button" className="builder-primary" onClick={() => window.print()}>
          Print this sign
        </button>
        <p>
          On {APP_NAME}, print the sign with your own QR code from the QR page in your dashboard. This one has a space to
          stick yours.
        </p>
      </div>
      <article className="print-sign" aria-label="Counter sign">
        <p className="print-sign-kicker">Every visit counts</p>
        <h1>Ask for our stamp card.</h1>
        <p className="print-sign-lede">Collect a stamp each time you visit. Your treat is on us.</p>
        <div className="print-sign-qr" aria-label="Space for your QR code">
          <span>Stick your QR code here</span>
        </div>
        <ol>
          <li>Scan the code with your phone camera</li>
          <li>Make a free account</li>
          <li>Show your card at the till</li>
        </ol>
      </article>
    </main>
  );
}

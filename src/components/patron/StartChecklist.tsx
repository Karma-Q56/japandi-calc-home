import { useEffect, useState } from "react";
import { Check, PartyPopper } from "lucide-react";
import { qrPrinted, markQrPrinted, startSteps, type StartFacts } from "@/lib/start-steps";

type View = "open" | "hidden" | "celebrated";

const viewKey = (key: string) => `patron.start-view.${key}`;

function readView(key: string): View {
  try {
    const value = window.localStorage.getItem(viewKey(key));
    return value === "hidden" || value === "celebrated" ? value : "open";
  } catch {
    return "open";
  }
}

function saveView(key: string, view: View) {
  try {
    window.localStorage.setItem(viewKey(key), view);
  } catch {
    // Private windows can refuse storage. The choice then lasts until the page reloads.
  }
}

/**
 * Getting started, on the owner's home screen. A short list that ticks itself from real data and
 * leads to one goal: the first guest stamped at the till. One step is already done, the next step
 * is shown big with one button, and the list can be hidden and brought back. No pop-ups, no tour.
 */
export function StartChecklist({
  restaurantKey,
  slug,
  facts,
  publishHref,
}: {
  /** Keeps the hide choice per restaurant on this device. */
  restaurantKey: string;
  slug: string;
  /** Everything except printedQr, which this device remembers. */
  facts: Omit<StartFacts, "printedQr">;
  publishHref: string;
}) {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("open");
  const [printed, setPrinted] = useState(false);
  useEffect(() => {
    setView(readView(restaurantKey));
    setPrinted(qrPrinted(slug));
    setReady(true);
  }, [restaurantKey, slug]);

  if (!ready) return null;
  const steps = startSteps({ ...facts, printedQr: printed || facts.hasStamp }, publishHref);
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  const change = (nextView: View) => {
    setView(nextView);
    saveView(restaurantKey, nextView);
  };

  if (!next) {
    if (view === "celebrated") return null;
    return (
      <section className="start-card is-done" aria-labelledby="start-title">
        <span className="start-done-icon" aria-hidden="true">
          <PartyPopper size={26} />
        </span>
        <div>
          <h2 id="start-title">You are all set</h2>
          <p>
            Your first guest is stamped. From here, your home screen shows how guests come back.
          </p>
        </div>
        <button type="button" className="builder-secondary" onClick={() => change("celebrated")}>
          Close
        </button>
      </section>
    );
  }

  if (view === "hidden") {
    return (
      <section className="start-bar" aria-label="Getting started">
        <span>
          <strong>Getting started:</strong> {doneCount} of {steps.length} done. Next:{" "}
          {next.title.toLowerCase()}.
        </span>
        <button type="button" className="row-action" onClick={() => change("open")}>
          Show steps
        </button>
      </section>
    );
  }

  return (
    <section className="start-card" aria-labelledby="start-title">
      <header className="start-head">
        <div>
          <h2 id="start-title">Get your first guest stamped</h2>
          <p>
            {doneCount} of {steps.length} done. Most owners finish in about 20 minutes.
          </p>
        </div>
        <button type="button" className="row-action" onClick={() => change("hidden")}>
          Hide for now
        </button>
      </header>
      <div
        className="start-progress"
        role="progressbar"
        aria-label="Steps done"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={doneCount}
      >
        <span style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>

      <div className="start-next">
        <small>Next step</small>
        <h3>{next.title}</h3>
        <p>{next.why}</p>
        <div className="start-next-actions">
          <a className="builder-primary" href={next.href}>
            {next.action}
          </a>
          {next.id === "qr" && (
            <button
              type="button"
              className="builder-secondary"
              onClick={() => {
                markQrPrinted(slug);
                setPrinted(true);
              }}
            >
              I already put it up
            </button>
          )}
        </div>
      </div>

      <ol className="start-list">
        {steps.map((step, index) => (
          <li key={step.id} className={step.done ? "is-done" : step === next ? "is-next" : ""}>
            <span className="start-mark" aria-hidden="true">
              {step.done ? <Check size={16} strokeWidth={3} /> : index + 1}
            </span>
            {step.done || step === next ? (
              <span className="start-step-title">
                {step.title}
                <span className="sr-only">{step.done ? " (done)" : " (next)"}</span>
              </span>
            ) : (
              <a className="start-step-title" href={step.href}>
                {step.title}
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

import { useState } from "react";
import { safely } from "@/lib/server-call";
import { endSupportFn } from "@/server/live-ops-console-fns";

// Shown at the top of every owner screen while reTable's team is working inside the account,
// so it is always clear whose dashboard this is and how to get back.

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", timeStyle: "short" }).format(new Date(iso));

export function SupportBar(props: { restaurantName: string; endsAt: string; restaurantId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    const result = await safely(endSupportFn());
    if (result.ok) {
      window.location.assign(props.restaurantId ? `/ops/restaurants/${props.restaurantId}` : "/ops");
      return;
    }
    setMessage(result.message ?? "That did not work. Try again.");
    setBusy(false);
  }

  return (
    <div className="builder-panel ops-support-bar" role="status" data-testid="support-bar">
      <p>
        <strong>You are working in {props.restaurantName} as reTable's team</strong> until {time(props.endsAt)}.
        Campaigns you make wait for the owner's OK, and guests' numbers stay hidden.
      </p>
      <button type="button" className="builder-primary" disabled={busy} onClick={() => void leave()}>
        Back to reTable's console
      </button>
      {message ? <p role="alert">{message}</p> : null}
    </div>
  );
}

// Shown on the owner screens when a Free restaurant nears or passes its guest limit. Guests can
// still join and collect stamps; this only asks the owner to move up a plan.

export function GuestCapNote(props: { plan: string; guests: number; limit: number }) {
  const { plan, guests, limit } = props;
  if (guests < limit - 10) return null;
  const over = guests >= limit;
  return (
    <div className="builder-panel guest-cap-note" role="status" data-testid="guest-cap-note">
      <p>
        <strong>
          {over ? `You have ${guests} guests. ${plan} covers ${limit}.` : `${guests} of ${limit} guests on ${plan}.`}
        </strong>{" "}
        {over
          ? "New guests can still join, but move up to Starter to keep growing, design your own card and send phone alerts."
          : "When you pass the limit, move up to Starter for no limit on guests."}
      </p>
      <a className="builder-primary" href="/app/billing">
        See plans
      </a>
    </div>
  );
}

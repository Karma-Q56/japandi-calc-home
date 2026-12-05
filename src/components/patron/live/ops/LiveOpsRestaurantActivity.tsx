import { useState } from "react";
import { Badge } from "@/components/patron/kit";
import { DataTable, EmptyState, FormField, StatCard, StatGrid } from "@/components/patron/dash";
import { campaignBadge } from "@/components/patron/campaign-badge";
import { formatRandFromCents, planLabel } from "@/lib/live-ops-restaurants";
import { activityLabel, actorLabel, changeAgainst } from "@/lib/ops-health";
import { safely } from "@/lib/server-call";
import { startSupportFn } from "@/server/live-ops-console-fns";
import type { RestaurantActivity, RestaurantHealthRow } from "@/server/live-ops-console";

// What one restaurant has been doing, why it may need help, and the way in to work inside its
// account. No guest names or numbers. Data from operator_restaurant_activity (0050).

const TIMELINE_SHOWN = 15;

const day = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium" }).format(new Date(iso)) : "Never";
const dayTime = (iso: string) =>
  new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** The last day of a 7 day week that starts on the given date. */
const weekEnd = (start: string) => new Date(Date.parse(`${start}T12:00:00Z`) + 6 * 86_400_000).toISOString();

/** The one detail worth showing beside a log entry, in plain words. */
function activityDetail(meta: Record<string, string | number | boolean>): string | null {
  if (typeof meta["reason"] === "string" && meta["reason"]) return `Reason: ${meta["reason"]}`;
  if (typeof meta["to"] === "string" && typeof meta["from"] === "string") {
    return `${planLabel(meta["from"])} to ${planLabel(meta["to"])}`;
  }
  if (typeof meta["name"] === "string") return meta["name"];
  return null;
}

export function LiveOpsRestaurantActivity(props: {
  restaurantId: string;
  restaurantName: string;
  health: RestaurantHealthRow | null;
  activity: RestaurantActivity | { ok: false; message: string };
}) {
  const { health, activity } = props;
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [allActivity, setAllActivity] = useState(false);

  async function startSupport() {
    setBusy(true);
    setMessage(null);
    const result = await safely(startSupportFn({ data: { restaurantId: props.restaurantId, reason } }));
    if (result.ok) {
      // A full load, so the owner screens pick up the new access straight away.
      window.location.assign("/app");
      return;
    }
    setMessage(result.message ?? "Nothing changed. Try again.");
    setBusy(false);
  }

  const peak = activity.ok ? Math.max(1, ...activity.weeklyVisits.map((week) => week.visits)) : 1;

  return (
    <>
      <nav className="ops-jump" aria-label="On this page">
        <a href="#ops-health">How it is doing</a>
        <a href="#ops-support">Work in it</a>
        <a href="#ops-weeks">Visits</a>
        <a href="#ops-campaigns">Offers</a>
        <a href="#ops-timeline">What they did</a>
        <a href="#ops-people">People</a>
        <a href="#ops-money">Credit and billing</a>
      </nav>

      <section className="builder-panel" aria-labelledby="ops-health">
        <h2 id="ops-health">How it is doing</h2>
        {health && health.flags.length > 0 ? (
          <ul className="ops-health-list">
            {health.flags.map((flag) => (
              <li key={flag.key}>
                <Badge tone={flag.weight === 2 ? "danger" : "warning"}>{flag.label}</Badge> <small>{flag.hint}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="demo-data-note">Nothing to worry about. Visits, guests, payments and sign ins look normal.</p>
        )}
        {health ? (
          <StatGrid>
            <StatCard
              value={health.visits30}
              label="visits in 30 days"
              hint={`${changeAgainst(health.visits30, health.visitsPrev30)} on the 30 days before`}
              tone={health.visits30 < health.visitsPrev30 ? "bad" : health.visits30 > health.visitsPrev30 ? "good" : undefined}
            />
            <StatCard value={health.guests} label="guests" hint={`${health.newGuests30} new in 30 days`} />
            <StatCard value={day(health.lastVisitAt)} label="last visit" />
            <StatCard value={day(health.ownerLastSignIn)} label="owner last signed in" />
          </StatGrid>
        ) : null}
      </section>

      <section className="builder-panel" aria-labelledby="ops-support">
        <h2 id="ops-support">Work in this restaurant</h2>
        <p className="demo-data-note">
          Open {props.restaurantName}'s own dashboard as their manager for up to 4 hours, for example to design a
          custom card or set up offers for a Done for you plan. The owner can see that you were in and why.
          Campaigns you make wait for the owner's OK before they send, and guests' numbers stay hidden.
        </p>
        <FormField label="Why are you going in?" hint="At least 3 characters. The owner sees this in their activity.">
          <input value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
        </FormField>
        <div className="page-actions">
          <button
            type="button"
            className="builder-primary"
            disabled={busy || reason.trim().length < 3}
            onClick={() => void startSupport()}
          >
            Work in this restaurant
          </button>
        </div>
        {message ? <p role="alert">{message}</p> : null}
      </section>

      {!activity.ok ? (
        <p role="alert">{activity.message}</p>
      ) : (
        <>
          <section className="builder-panel" aria-labelledby="ops-weeks">
            <h2 id="ops-weeks">Visits each week</h2>
            <p className="demo-data-note">Real visits in each of the last 12 weeks. Each bar is the week ending on the date under it.</p>
            <ol className="ops-weeks" aria-label="Real visits in each of the last 12 weeks, oldest first">
              {activity.weeklyVisits.map((week) => (
                <li key={week.weekStart}>
                  <span className="ops-week-bar" style={{ blockSize: `${Math.round((week.visits / peak) * 100)}%` }} />
                  <strong>{week.visits}</strong>
                  <small>{day(weekEnd(week.weekStart)).replace(/ \d{4}$/, "")}</small>
                </li>
              ))}
            </ol>
          </section>

          <section className="builder-panel" aria-labelledby="ops-setup">
            <h2 id="ops-setup">What they have set up</h2>
            <StatGrid>
              <StatCard value={activity.menuItems} label="menu items" />
              <StatCard value={activity.specialsActive} label="specials on" />
              <StatCard value={activity.staff} label="staff at the till" />
              <StatCard value={activity.rewardsRedeemed30} label="rewards used in 30 days" />
            </StatGrid>
            <h3>Automatic messages</h3>
            {activity.autoMessages.length === 0 ? (
              <p className="demo-data-note">No automatic messages yet.</p>
            ) : (
              <ul className="ops-health-list">
                {activity.autoMessages.map((auto) => (
                  <li key={`${auto.name}-${auto.kind}`}>
                    <Badge tone={auto.enabled ? "success" : "neutral"}>{auto.enabled ? "On" : "Off"}</Badge> {auto.name}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="builder-panel" aria-labelledby="ops-campaigns">
            <h2 id="ops-campaigns">Offers sent</h2>
            {activity.campaigns.length === 0 ? (
              <EmptyState title="No offers yet" hint="They have not sent a campaign or an automatic message." />
            ) : (
              <DataTable
                caption="This restaurant's latest campaigns and automatic messages with what happened"
                rows={activity.campaigns}
                columns={[
                  {
                    key: "name",
                    header: "Offer",
                    cell: (row) => (
                      <>
                        <strong>{row.name}</strong>
                        <small>{row.automatic ? "Automatic" : "Campaign"}, {dayTime(row.when)}</small>
                      </>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    cell: (row) => {
                      const badge = campaignBadge(row.status);
                      return badge.label;
                    },
                  },
                  { key: "reached", header: "Got it", cell: (row) => row.reached },
                  { key: "came", header: "Came back in 7 days", cell: (row) => row.cameBack },
                  { key: "cost", header: "Cost", cell: (row) => formatRandFromCents(row.costCents) },
                ]}
              />
            )}
          </section>

          <section className="builder-panel" aria-labelledby="ops-signins">
            <h2 id="ops-signins">Sign ins</h2>
            {activity.signIns.length === 0 ? (
              <p className="demo-data-note">No owner or manager has an account yet.</p>
            ) : (
              <DataTable
                caption="When the owner and managers last signed in"
                rows={activity.signIns.slice(0, 6)}
                columns={[
                  { key: "email", header: "Email", cell: (row) => row.email },
                  { key: "role", header: "Role", cell: (row) => (row.role === "owner" ? "Owner" : "Manager") },
                  { key: "last", header: "Last signed in", cell: (row) => day(row.lastSignIn) },
                ]}
              />
            )}
          </section>

          <section className="builder-panel" aria-labelledby="ops-timeline">
            <h2 id="ops-timeline">What they have been doing</h2>
            {activity.activity.length === 0 ? (
              <p className="demo-data-note">Nothing has happened in this account yet.</p>
            ) : (
              <ol className="ops-timeline">
                {(allActivity ? activity.activity : activity.activity.slice(0, TIMELINE_SHOWN)).map((entry, index) => {
                  const detail = activityDetail(entry.meta);
                  return (
                    <li key={`${entry.at}-${index}`}>
                      <time dateTime={entry.at}>{dayTime(entry.at)}</time>
                      <span>
                        <strong>{activityLabel(entry.action)}</strong>
                        <small>
                          {actorLabel(entry.actorType)}
                          {detail ? `. ${detail}` : ""}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {!allActivity && activity.activity.length > TIMELINE_SHOWN ? (
              <div className="page-actions">
                <button type="button" className="builder-secondary" onClick={() => setAllActivity(true)}>
                  Show all {activity.activity.length}
                </button>
              </div>
            ) : null}
          </section>
        </>
      )}
    </>
  );
}

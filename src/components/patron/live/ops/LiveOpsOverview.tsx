import { Badge } from "@/components/patron/kit";
import { EmptyState, PageHeader, StatCard, StatGrid } from "@/components/patron/dash";
import { formatRandFromCents, planLabel } from "@/lib/live-ops-restaurants";
import { changeAgainst, consoleTodos, LOW_BULKSMS_CREDITS } from "@/lib/ops-health";
import type { PlatformOverview } from "@/server/live-ops-console";

// reTable's console home page: how the whole platform is doing, and what needs a look today.
// Every number comes from operator_platform_overview and operator_restaurant_health (0050).

const PLANS = ["free", "starter", "managed", "partner", "custom"] as const;

export function LiveOpsOverview({ overview }: { overview: PlatformOverview }) {
  const todos = consoleTodos(overview);
  const live = overview.restaurantsByStatus["active"] ?? 0;
  const draft = overview.restaurantsByStatus["draft"] ?? 0;
  const paused = overview.restaurantsByStatus["paused"] ?? 0;
  const failRate = overview.attempted7 > 0 ? Math.round((overview.failed7 / overview.attempted7) * 100) : 0;

  return (
    <main className="demo-hub page-width">
      <PageHeader
        eyebrow="reTable's console"
        title="Overview"
        intro="How every restaurant on reTable is doing. Numbers cover the last 30 days and are compared with the 30 days before, unless it says otherwise."
      />

      <section className="builder-panel" aria-labelledby="ops-today">
        <h2 id="ops-today">Waiting for you</h2>
        {todos.length === 0 ? (
          <p className="demo-data-note">Nothing is waiting. Payments, top ups, approvals and texts are all up to date.</p>
        ) : (
          <ul className="ops-todo-list">
            {todos.map((todo) => (
              <li key={todo.key}>
                <a href={todo.href}>
                  {todo.urgent ? <Badge tone="danger">Urgent</Badge> : <Badge tone="warning">To do</Badge>} {todo.text}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="builder-panel" aria-labelledby="ops-help">
        <h2 id="ops-help">Restaurants that may need help</h2>
        {overview.attention.length === 0 ? (
          <EmptyState title="Every restaurant looks healthy" hint="Visits, guests, payments and sign ins are all in a normal range." />
        ) : (
          <>
            <ul className="ops-health-list">
              {overview.attention.map((row) => (
                <li key={row.id}>
                  <a href={`/ops/restaurants/${row.id}`}>
                    <strong>{row.name}</strong> <small>{planLabel(row.plan)}</small>
                  </a>
                  <span className="ops-flags">
                    {row.flags.map((flag) => (
                      <Badge key={flag.key} tone={flag.weight === 2 ? "danger" : "warning"}>
                        {flag.label}
                      </Badge>
                    ))}
                  </span>
                  <small>{row.flags[0]?.hint}</small>
                </li>
              ))}
            </ul>
            <p className="demo-data-note">
              {overview.needingAttention} of {live + draft + paused} open restaurants have something to look at ({overview.urgent} urgent).{" "}
              <a href="/ops/restaurants?show=help">See them all</a>
            </p>
          </>
        )}
      </section>

      <h2>Restaurants</h2>
      <StatGrid>
        <StatCard value={live} label="live" hint={`${overview.newRestaurants30} joined in the last 30 days`} />
        <StatCard value={draft} label="still setting up" />
        <StatCard value={paused} label="paused" />
        {PLANS.map((plan) => (
          <StatCard
            key={plan}
            value={overview.activeByPlan[plan] ?? 0}
            label={`live on ${planLabel(plan)}`}
            hint={`${overview.payingByPlan[plan] ?? 0} paying`}
          />
        ))}
      </StatGrid>

      <h2>Money</h2>
      <StatGrid>
        <StatCard
          value={formatRandFromCents(overview.planIncomeCents)}
          label="plan income each month"
          hint="Paying live restaurants at today's plan prices. Custom plans are not counted."
        />
        <StatCard
          value={formatRandFromCents(overview.received30Cents)}
          label="received in 30 days"
          hint={`${changeAgainst(overview.received30Cents, overview.receivedPrev30Cents)} on the 30 days before. Plans and top ups.`}
        />
        <StatCard
          value={formatRandFromCents(overview.smsCharged30Cents)}
          label="charged for texts"
          hint={`${overview.smsParts30} text parts sent`}
        />
        <StatCard
          value={overview.pastDue}
          label="overdue payments"
          tone={overview.pastDue > 0 ? "bad" : undefined}
        />
      </StatGrid>

      <h2>Guests and visits</h2>
      <StatGrid>
        <StatCard value={overview.guests} label="guests with a card" />
        <StatCard
          value={overview.newGuests30}
          label="new guests"
          hint={`${changeAgainst(overview.newGuests30, overview.newGuestsPrev30)} on the 30 days before`}
          tone={overview.newGuests30 < overview.newGuestsPrev30 ? "bad" : overview.newGuests30 > overview.newGuestsPrev30 ? "good" : undefined}
        />
        <StatCard
          value={overview.visits30}
          label="visits"
          hint={`${changeAgainst(overview.visits30, overview.visitsPrev30)} on the 30 days before. Real visits only, not bonus stamps.`}
          tone={overview.visits30 < overview.visitsPrev30 ? "bad" : overview.visits30 > overview.visitsPrev30 ? "good" : undefined}
        />
        <StatCard value={overview.rewardsRedeemed30} label="rewards used" />
      </StatGrid>

      <h2>Messages</h2>
      <StatGrid>
        <StatCard value={overview.campaignsSent30} label="campaigns sent" />
        <StatCard value={overview.autoRunning} label="automatic messages switched on" />
        <StatCard value={overview.messages30.smsSent} label="texts sent" />
        <StatCard value={overview.messages30.pushSent} label="app notifications sent" />
        <StatCard
          value={`${failRate}%`}
          label="failed in the last 7 days"
          hint={`${overview.failed7} of ${overview.attempted7} messages`}
          tone={failRate > 10 ? "bad" : undefined}
        />
        <StatCard
          value={overview.bulkSmsCredits === null ? "Not known" : overview.bulkSmsCredits}
          label="BulkSMS credits left"
          hint={overview.bulkSmsCredits === null ? "BulkSMS did not answer. Check the SMS outbox page." : "reTable's own account. Top it up in the BulkSMS portal."}
          tone={overview.bulkSmsCredits !== null && overview.bulkSmsCredits < LOW_BULKSMS_CREDITS ? "bad" : undefined}
        />
      </StatGrid>
    </main>
  );
}

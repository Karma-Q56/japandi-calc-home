import { SectionTabs } from "@/components/patron/kit/SectionTabs";
import { composerHref, type AudienceType } from "@/lib/live-campaigns";
import { useNavigate } from "@tanstack/react-router";
import { DataTable, EmptyState, Helper, PageHeader, StatCard, StatGrid } from "@/components/patron/dash";
import { TrendChart } from "@/components/patron/TrendChart";
import { INSIGHT_RANGES, type InsightRange } from "@/lib/live-insights";
import type { InsightsResult } from "@/server/live-insights";
import { CAME_BACK_DAYS, cameBackLine } from "@/lib/offer-results";
import { formatRand } from "@/lib/money";

export type InsightsTab = "guests" | "performance" | "offers";
type Tab = InsightsTab;

const RANGE_LABEL: Record<InsightRange, string> = { 7: "Last 7 days", 30: "Last 30 days", 90: "Last 90 days" };

/** Live Insights page. Shows real counts for the signed-in restaurant only. */
export function LiveInsights({
  restaurantName,
  result,
  range,
  tab,
  onRange,
  onTab,
  csvHref,
}: {
  restaurantName: string;
  result: InsightsResult | null;
  range: InsightRange;
  tab: Tab;
  onRange: (range: InsightRange) => void;
  onTab: (tab: Tab) => void;
  csvHref: string;
}) {
  const navigate = useNavigate();

  if (!result) {
    return (
      <main className="demo-hub page-width">
        <PageHeader
          eyebrow="Live mode"
          title="This login is not linked to a restaurant."
          intro="Ask reTable to link your owner account to a restaurant, then sign in again."
        />
      </main>
    );
  }

  if (!result.ok) {
    return (
      <main className="demo-hub page-width">
        <PageHeader eyebrow={restaurantName} title="We could not load your insights." intro={result.message} />
      </main>
    );
  }

  const { guests, performance, offers } = result;
  const campaignHref = (segment: AudienceType) => composerHref({ segment });

  return (
    <main className="demo-hub page-width">
      <PageHeader
        eyebrow={restaurantName}
        title="Insights."
        intro="Real numbers from your visits and guests. Counts and dates only, no guest details in this view or the download."
        actions={
          <a className="pk-button pk-button--secondary" href={csvHref} download>
            Download CSV
          </a>
        }
      />
      <div className="pk-filter-row" role="group" aria-label="Date range">
        {INSIGHT_RANGES.map((value) => (
          <button
            key={value}
            type="button"
            className={`pk-filter${range === value ? " is-active" : ""}`}
            aria-pressed={range === value}
            onClick={() => onRange(value)}
          >
            {RANGE_LABEL[value]}
          </button>
        ))}
      </div>
      <SectionTabs
        tabs={[
          { id: "guests", label: "Guests" },
          { id: "performance", label: "Performance" },
          { id: "offers", label: "Offers" },
        ]}
        active={tab}
        onSelect={onTab}
        label="Insights sections"
        className="section-tabs--inline"
      />

      {tab === "offers" ? (
        <section aria-label="Offers">
          <p>
            <Helper>
              For each campaign and automatic message sent in this range: how many guests got it, how many came back for
              a real visit within {CAME_BACK_DAYS} days, and how many used its code at the till. Coming back shows timing,
              not proof the message made them come.
            </Helper>
          </p>
          <h2 className="insights-subhead">What brought guests back</h2>
          {offers.campaigns.length === 0 ? (
            <EmptyState title="No campaigns sent in this range." hint="Results show here after your first campaign goes out." />
          ) : (
            <DataTable
              caption="What brought guests back"
              columns={[
                {
                  key: "name",
                  header: "Offer",
                  cell: (row) => (
                    <span>
                      {row.campaignId ? <a href={`/app/campaigns/${row.campaignId}`}>{row.name}</a> : row.name}
                      {row.automatic && (
                        <small className="gx-note" style={{ display: "block" }}>
                          Automatic, sent on {row.sends} {row.sends === 1 ? "day" : "days"}
                        </small>
                      )}
                      {row.stillCounting && (
                        <small className="gx-note" style={{ display: "block" }}>
                          Still counting: sent less than {CAME_BACK_DAYS} days ago
                        </small>
                      )}
                    </span>
                  ),
                },
                { key: "reached", header: "Got it", cell: (row) => row.reached },
                { key: "back", header: `Came back in ${CAME_BACK_DAYS} days`, cell: (row) => cameBackLine(row) },
                { key: "code", header: "Used the code", cell: (row) => row.codeUsed },
                { key: "cost", header: "Cost", cell: (row) => (row.costCents === 0 ? "Free" : formatRand(row.costCents)) },
                {
                  key: "per",
                  header: "Cost per guest back",
                  cell: (row) => (row.costPerReturnCents === null ? "None" : formatRand(row.costPerReturnCents)),
                },
              ]}
              rows={offers.campaigns}
            />
          )}
          <h2 className="insights-subhead">Specials used at the till</h2>
          {offers.specials.length === 0 ? (
            <EmptyState title="No specials used at the till in this range." />
          ) : (
            <DataTable
              caption="Specials used at the till"
              columns={[
                { key: "title", header: "Special", cell: (row) => row.title },
                { key: "uses", header: "Times used", cell: (row) => row.uses },
                { key: "guests", header: "Guests", cell: (row) => row.guests },
              ]}
              rows={offers.specials}
            />
          )}
        </section>
      ) : tab === "guests" ? (
        <section aria-label="Guests">
          <StatGrid>
            <StatCard value={guests.newGuests} label="New guests" hint={guests.newGuestsChange} />
            <StatCard value={guests.returningGuests} label="Guests who came back" />
            <StatCard value={guests.lapsedGuests} label={`Not seen in ${guests.lapsedDays} days`} />
          </StatGrid>
          {guests.dailyNew.length > 0 ? (
            <TrendChart
              label="New guests per day"
              points={guests.dailyNew.map((row) => ({ label: row.day, value: row.count }))}
            />
          ) : (
            <EmptyState title="No new guests in this range." hint="Try a longer range." />
          )}
          <p>
            <Helper>Send a message to guests who have not come back lately.</Helper>{" "}
            <button type="button" className="pk-button" onClick={() => navigate({ to: campaignHref("lapsed30") })}>
              Message lapsed guests
            </button>
          </p>
        </section>
      ) : (
        <section aria-label="Performance">
          <StatGrid>
            <StatCard value={performance.visits} label="Visits" hint={performance.visitsChange} />
            <StatCard value={performance.uniqueGuests} label="Guests who visited" />
            <StatCard value={performance.rewardsEarned} label="Rewards earned" />
          </StatGrid>
          {performance.dailyVisits.length > 0 ? (
            <TrendChart
              label="Visits per day"
              points={performance.dailyVisits.map((row) => ({ label: row.day, value: row.count }))}
            />
          ) : (
            <EmptyState title="No visits in this range." hint="Visits show here once guests stamp their cards." />
          )}
          {performance.tillOrdersEnabled ? (
            performance.topItems.length > 0 ? (
              <DataTable
                caption="Top items"
                columns={[
                  { key: "name", header: "Item", cell: (item) => item.name },
                  { key: "quantity", header: "Sold", cell: (item) => item.quantity },
                ]}
                rows={performance.topItems}
              />
            ) : (
              <EmptyState title="No item sales in this range." />
            )
          ) : (
            <Helper>Item sales appear here when orders at the till are on.</Helper>
          )}
        </section>
      )}
    </main>
  );
}

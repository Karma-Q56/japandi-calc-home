import { useState } from "react";
import { Badge, FilterPills } from "@/components/patron/kit";
import { DataTable, EmptyState, FormField, PageHeader } from "@/components/patron/dash";
import { formatRandFromCents, isLowCredit, planLabel, statusLabel } from "@/lib/live-ops-restaurants";
import { changeAgainst } from "@/lib/ops-health";
import type { RestaurantHealthRow } from "@/server/live-ops-console";

// Every restaurant with its plan, how it is doing, and why it may need help. Restaurants that
// need help most come first. Numbers come from operator_restaurant_health (0050).

type Show = "all" | "help" | "starter" | "managed" | "partner" | "custom";

const dateLabel = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium" }).format(new Date(iso)) : "Never";

export function LiveOpsRestaurants(props: {
  initial: { ok: true; rows: RestaurantHealthRow[] } | { ok: false; message: string };
  show?: "help" | undefined;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("open");
  const [show, setShow] = useState<Show>(props.show ?? "all");
  const rows = props.initial.ok ? props.initial.rows : [];

  const term = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (status === "open" && row.status === "closed") return false;
    if (status !== "open" && status !== "all" && row.status !== status) return false;
    if (show === "help" && row.flags.length === 0) return false;
    if (show !== "all" && show !== "help" && row.plan !== show) return false;
    if (!term) return true;
    return [row.name, row.slug, row.ownerEmail ?? ""].some((value) => value.toLowerCase().includes(term));
  });

  const open = rows.filter((row) => row.status !== "closed");
  const countPlan = (plan: string) => open.filter((row) => row.plan === plan).length;

  return (
    <main className="demo-hub page-width">
      <PageHeader
        eyebrow="reTable's console"
        title="Restaurants"
        intro="Every restaurant on reTable with its plan and how it is doing. The ones that may need help are at the top."
        actions={
          <a className="builder-primary" href="/ops/restaurants/new">
            Add a restaurant
          </a>
        }
      />
      {!props.initial.ok ? <p role="alert">{props.initial.message}</p> : null}
      <FilterPills<Show>
        label="Show"
        value={show}
        onChange={setShow}
        options={[
          { value: "all", label: "All", count: open.length },
          { value: "help", label: "May need help", count: open.filter((row) => row.flags.length > 0).length },
          { value: "starter", label: "Starter", count: countPlan("starter") },
          { value: "managed", label: "Growth", count: countPlan("managed") },
          { value: "partner", label: "Done for you", count: countPlan("partner") },
          { value: "custom", label: "Custom", count: countPlan("custom") },
        ]}
      />
      <div className="ops-filter-fields">
        <FormField label="Search by name, web address or owner email">
          <input value={search} onChange={(event) => setSearch(event.target.value)} />
        </FormField>
        <FormField label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="open">Not closed</option>
            <option value="active">{statusLabel("active")}</option>
            <option value="draft">{statusLabel("draft")}</option>
            <option value="paused">{statusLabel("paused")}</option>
            <option value="closed">{statusLabel("closed")}</option>
            <option value="all">All, closed too</option>
          </select>
        </FormField>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          title={show === "help" ? "No restaurant needs help right now" : "No restaurants match"}
          hint={show === "help" ? "Visits, guests, payments and sign ins all look normal." : "Try a different search, plan or status."}
        />
      ) : (
        <DataTable
          caption="Restaurants with plan, visits, guests, credit and what may need help"
          rows={filtered}
          columns={[
            {
              key: "restaurant",
              header: "Restaurant",
              cell: (row) => (
                <a href={`/ops/restaurants/${row.id}`}>
                  <strong>{row.name}</strong>
                  <small>
                    {statusLabel(row.status)}, {planLabel(row.plan)}
                  </small>
                </a>
              ),
            },
            {
              key: "help",
              header: "May need help",
              cell: (row) =>
                row.flags.length === 0 ? (
                  <small>Looks fine</small>
                ) : (
                  <span className="ops-flags">
                    {row.flags.map((flag) => (
                      <Badge key={flag.key} tone={flag.weight === 2 ? "danger" : "warning"}>
                        {flag.label}
                      </Badge>
                    ))}
                  </span>
                ),
            },
            {
              key: "visits",
              header: "Visits, 30 days",
              cell: (row) => (
                <>
                  {row.visits30}
                  <small> {changeAgainst(row.visits30, row.visitsPrev30)}</small>
                </>
              ),
            },
            { key: "lastVisit", header: "Last visit", cell: (row) => dateLabel(row.lastVisitAt) },
            {
              key: "guests",
              header: "Guests",
              cell: (row) => (
                <>
                  {row.guests}
                  {row.newGuests30 > 0 ? <small> +{row.newGuests30} new</small> : null}
                </>
              ),
            },
            {
              key: "marketing",
              header: "Offers, 30 days",
              cell: (row) => (
                <>
                  {row.campaigns30} sent
                  <small> {row.autoRunning} automatic on</small>
                </>
              ),
            },
            {
              key: "credit",
              header: "SMS credit",
              cell: (row) => (
                <>
                  {formatRandFromCents(row.creditCents)}
                  {isLowCredit(row.creditCents) ? <small> Low</small> : null}
                </>
              ),
            },
          ]}
        />
      )}
    </main>
  );
}

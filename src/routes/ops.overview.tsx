import { createFileRoute, redirect } from "@tanstack/react-router";
import { EmptyState } from "@/components/patron/dash";
import { LiveOpsOverview } from "@/components/patron/live/ops/LiveOpsOverview";
import { getDataModeFn } from "@/server/live";
import { platformOverviewFn } from "@/server/live-ops-console-fns";

// The live console's home page. The demo has no live numbers, so it goes to the restaurants list.
export const Route = createFileRoute("/ops/overview")({
  beforeLoad: async () => {
    const { mode } = await getDataModeFn();
    if (mode !== "live") throw redirect({ to: "/ops/restaurants" });
  },
  loader: async () => platformOverviewFn(),
  component: OverviewPage,
});

function OverviewPage() {
  const overview = Route.useLoaderData();
  if (!overview.ok) {
    return (
      <main className="demo-hub page-width">
        <EmptyState title="The overview did not load" hint={overview.message} />
      </main>
    );
  }
  return <LiveOpsOverview overview={overview} />;
}

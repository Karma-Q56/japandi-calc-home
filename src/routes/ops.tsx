import { markOutletComponent } from "@/lib/nested";
import {
  createFileRoute,
  redirect,
  Link,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { demoRepo } from "@/data/repo";
import { requireRole } from "@/data/session";
import { canOpenArea } from "@/lib/auth-rules";
import { getDataModeFn, getViewerFn } from "@/server/live";
import { APP_NAME } from "@/config/app";
import { signOut } from "@/lib/sign-out";
import { consoleCountsFn } from "@/server/live-ops-console-fns";

type CountKey = "needsHelp" | "pendingTopups" | "awaitingApproval";
type NavLink = { to: string; label: string; count?: CountKey; liveOnly?: boolean };

// Grouped so the console reads in the order the work comes: see how things are, look after
// restaurants, then the jobs that land in Patron's inbox.
const GROUPS: { label: string; links: NavLink[] }[] = [
  {
    label: "Restaurants",
    links: [
      { to: "/ops/overview", label: "Overview", liveOnly: true },
      { to: "/ops/restaurants", label: "Restaurants", count: "needsHelp" },
    ],
  },
  {
    label: "Inbox",
    links: [
      { to: "/ops/leads", label: "Enquiries" },
      { to: "/ops/campaigns", label: "Approvals", count: "awaitingApproval" },
      { to: "/ops/credit", label: "Credit", count: "pendingTopups" },
      { to: "/ops/feedback", label: "Feedback" },
    ],
  },
  { label: "Messages", links: [{ to: "/ops/outbox", label: "SMS outbox" }] },
];

const COUNT_TITLES: Record<CountKey, string> = {
  needsHelp: "restaurants that may need help",
  pendingTopups: "top ups to check",
  awaitingApproval: "campaigns waiting for approval",
};

function OpsShell() {
  const { mode, counts } = Route.useLoaderData();
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <div className="opsx">
      <header className="opsx-bar">
        <Link to={mode === "live" ? "/ops/overview" : "/ops/restaurants"} className="opsx-brand">
          {APP_NAME.toLowerCase()}
          <span>.</span> <small>operator</small>
        </Link>
        <nav aria-label="Operator sections">
          {GROUPS.map((group) => (
            <span className="opsx-group" role="group" aria-label={group.label} key={group.label}>
              {group.links
                .filter((link) => mode === "live" || !link.liveOnly)
                .map((link) => {
                  const count = link.count && counts?.ok ? counts[link.count] : 0;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      className={path.startsWith(link.to) ? "is-active" : undefined}
                    >
                      {link.label}
                      {count > 0 && link.count ? (
                        <span className="opsx-count" title={`${count} ${COUNT_TITLES[link.count]}`}>
                          {count}
                          <span className="sr-only"> {COUNT_TITLES[link.count]}</span>
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
            </span>
          ))}
        </nav>
        <button
          type="button"
          className="opsx-logout"
          data-testid="operator-logout"
          onClick={() => void signOut(mode)}
        >
          Log out
        </button>
      </header>
      <Outlet />
    </div>
  );
}

const OpsPage = markOutletComponent(OpsShell);
export const Route = createFileRoute("/ops")({
  beforeLoad: async ({ location }) => {
    const { mode } = await getDataModeFn();
    // The live console opens on the overview. The demo has no live numbers, so it opens the list.
    if (location.pathname.replace(/\/$/, "") === "/ops") {
      throw redirect({ to: mode === "live" ? "/ops/overview" : "/ops/restaurants" });
    }
    if (mode === "live") {
      const viewer = await getViewerFn();
      if (!viewer || !canOpenArea(viewer.role, "ops")) {
        throw redirect({ to: "/login" });
      }
      return;
    }
    if (!requireRole("operator")(demoRepo.read().session)) throw redirect({ to: "/login" });
  },
  loader: async () => {
    const { mode } = await getDataModeFn();
    if (mode !== "live") return { mode, counts: null };
    return { mode, counts: await consoleCountsFn() };
  },
  // The menu counts can be a minute old, so moving between pages stays quick.
  staleTime: 60_000,
  component: OpsPage,
});

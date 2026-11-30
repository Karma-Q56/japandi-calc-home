import { useRouterState } from "@tanstack/react-router";

/**
 * A thin bar across the top while the next page loads, so a click is answered straight away even
 * when the server is slow. Hidden from screen readers; the new page announces itself.
 */
export function PageChangeBar() {
  const loading = useRouterState({ select: (state) => state.status === "pending" });
  return <div className={`page-change-bar${loading ? " is-loading" : ""}`} aria-hidden="true" />;
}
